#include "ws_client.h"

#include <ws2tcpip.h>

#include <algorithm>
#include <cstring>
#include <random>

namespace corsaplay {
namespace {
std::once_flag g_wsaOnce;

void EnsureWsa()
{
    std::call_once(g_wsaOnce, [] {
        WSADATA data;
        WSAStartup(MAKEWORD(2, 2), &data);
    });
}

std::string Base64(const unsigned char* data, size_t len)
{
    static const char* abc = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    std::string out;
    for (size_t i = 0; i < len; i += 3) {
        unsigned v = data[i] << 16;
        if (i + 1 < len) v |= data[i + 1] << 8;
        if (i + 2 < len) v |= data[i + 2];
        out += abc[(v >> 18) & 63];
        out += abc[(v >> 12) & 63];
        out += i + 1 < len ? abc[(v >> 6) & 63] : '=';
        out += i + 2 < len ? abc[v & 63] : '=';
    }
    return out;
}

std::mt19937& Rng()
{
    thread_local std::mt19937 rng{std::random_device{}()};
    return rng;
}

std::string HeaderValue(const std::string& headers, const char* name)
{
    // Gross-/Kleinschreibung egal
    std::string lower = headers, key = std::string("\r\n") + name + ":";
    for (auto& c : lower) c = static_cast<char>(tolower(static_cast<unsigned char>(c)));
    for (auto& c : key) c = static_cast<char>(tolower(static_cast<unsigned char>(c)));
    const auto at = lower.find(key);
    if (at == std::string::npos) return {};
    auto start = at + key.size();
    const auto end = headers.find("\r\n", start);
    std::string v = headers.substr(start, end - start);
    v.erase(0, v.find_first_not_of(" \t"));
    v.erase(v.find_last_not_of(" \t") + 1);
    return v;
}
}

WsUrl ParseWsUrl(const char* url)
{
    WsUrl r;
    if (!url) return r;
    std::string s = url;
    if (s.rfind("ws://", 0) != 0) return r;  // wss:// (TLS) kann die Bruecke nicht
    s = s.substr(5);
    const auto slash = s.find('/');
    std::string authority = s.substr(0, slash);
    r.path = slash == std::string::npos ? "/" : s.substr(slash);
    if (!authority.empty() && authority[0] == '[') {  // [::1]:port
        const auto close = authority.find(']');
        if (close == std::string::npos) return r;
        r.host = authority.substr(1, close - 1);
        if (close + 1 < authority.size() && authority[close + 1] == ':') r.port = atoi(authority.c_str() + close + 2);
    } else {
        const auto colon = authority.rfind(':');
        r.host = authority.substr(0, colon);
        if (colon != std::string::npos) r.port = atoi(authority.c_str() + colon + 1);
    }
    r.ok = !r.host.empty() && r.port > 0 && r.port < 65536;
    return r;
}

WsConn::~WsConn() { Shutdown(); }

bool WsConn::Connect(const WsUrl& url, const std::vector<std::string>& protocols, int timeoutMs, std::string& error)
{
    EnsureWsa();
    addrinfo hints{}, *res = nullptr;
    hints.ai_family = AF_UNSPEC;
    hints.ai_socktype = SOCK_STREAM;
    hints.ai_protocol = IPPROTO_TCP;
    const std::string port = std::to_string(url.port);
    if (getaddrinfo(url.host.c_str(), port.c_str(), &hints, &res) != 0 || !res) {
        error = "Host nicht aufloesbar";
        return false;
    }
    for (addrinfo* ai = res; ai && m_socket == INVALID_SOCKET; ai = ai->ai_next) {
        SOCKET s = socket(ai->ai_family, ai->ai_socktype, ai->ai_protocol);
        if (s == INVALID_SOCKET) continue;
        u_long nonBlocking = 1;
        ioctlsocket(s, FIONBIO, &nonBlocking);
        connect(s, ai->ai_addr, static_cast<int>(ai->ai_addrlen));
        fd_set w, e;
        FD_ZERO(&w);
        FD_ZERO(&e);
        FD_SET(s, &w);
        FD_SET(s, &e);
        timeval tv{timeoutMs / 1000, (timeoutMs % 1000) * 1000};
        if (select(0, nullptr, &w, &e, &tv) == 1 && FD_ISSET(s, &w)) {
            nonBlocking = 0;
            ioctlsocket(s, FIONBIO, &nonBlocking);
            m_socket = s;
        } else {
            closesocket(s);
        }
    }
    freeaddrinfo(res);
    if (m_socket == INVALID_SOCKET) {
        error = "keine Verbindung (laeuft die App?)";
        return false;
    }
    BOOL noDelay = TRUE;
    setsockopt(m_socket, IPPROTO_TCP, TCP_NODELAY, reinterpret_cast<const char*>(&noDelay), sizeof noDelay);
    DWORD rcvTimeout = static_cast<DWORD>(timeoutMs);
    setsockopt(m_socket, SOL_SOCKET, SO_RCVTIMEO, reinterpret_cast<const char*>(&rcvTimeout), sizeof rcvTimeout);

    unsigned char nonce[16];
    for (auto& b : nonce) b = static_cast<unsigned char>(Rng()() & 0xff);
    std::string req = "GET " + url.path + " HTTP/1.1\r\nHost: " + url.host + ":" + port +
                      "\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: " +
                      Base64(nonce, sizeof nonce) + "\r\nOrigin: coui://corsaplay\r\nUser-Agent: CorsaPlay native\r\n";
    if (!protocols.empty()) {
        req += "Sec-WebSocket-Protocol: ";
        for (size_t i = 0; i < protocols.size(); ++i) req += (i ? ", " : "") + protocols[i];
        req += "\r\n";
    }
    req += "\r\n";
    if (!SendAll(req.data(), req.size())) {
        error = "Handshake nicht gesendet";
        return false;
    }
    std::string head;
    char buf[1024];
    while (head.find("\r\n\r\n") == std::string::npos) {
        const int n = recv(m_socket, buf, sizeof buf, 0);
        if (n <= 0 || head.size() > 16384) {
            error = "keine Antwort auf den Handshake";
            return false;
        }
        head.append(buf, n);
    }
    const auto end = head.find("\r\n\r\n") + 4;
    m_pending = head.substr(end);
    head.resize(end);
    if (head.compare(0, 12, "HTTP/1.1 101") != 0) {
        error = "Server lehnt ab: " + head.substr(0, head.find("\r\n"));
        return false;
    }
    m_protocol = HeaderValue(head, "Sec-WebSocket-Protocol");
    // ab jetzt blockierend ohne Timeout lesen
    DWORD none = 0;
    setsockopt(m_socket, SOL_SOCKET, SO_RCVTIMEO, reinterpret_cast<const char*>(&none), sizeof none);
    return true;
}

bool WsConn::SendAll(const char* data, size_t len)
{
    while (len) {
        const int n = send(m_socket, data, static_cast<int>(std::min<size_t>(len, 1 << 20)), 0);
        if (n <= 0) return false;
        data += n;
        len -= n;
    }
    return true;
}

bool WsConn::Send(int op, const char* data, size_t len)
{
    if (m_shut || m_socket == INVALID_SOCKET) return false;
    std::string frame;
    frame.reserve(len + 14);
    frame += static_cast<char>(0x80 | (op & 0x0f));
    if (len < 126) {
        frame += static_cast<char>(0x80 | len);
    } else if (len < 65536) {
        frame += static_cast<char>(0x80 | 126);
        frame += static_cast<char>((len >> 8) & 0xff);
        frame += static_cast<char>(len & 0xff);
    } else {
        frame += static_cast<char>(0x80 | 127);
        for (int i = 7; i >= 0; --i) frame += static_cast<char>((static_cast<unsigned long long>(len) >> (i * 8)) & 0xff);
    }
    unsigned char mask[4];
    const unsigned r = Rng()();
    memcpy(mask, &r, 4);
    frame.append(reinterpret_cast<char*>(mask), 4);
    const size_t at = frame.size();
    frame.append(data, len);
    for (size_t i = 0; i < len; ++i) frame[at + i] ^= mask[i & 3];
    std::lock_guard lock(m_sendMutex);
    return SendAll(frame.data(), frame.size());
}

bool WsConn::SendClose(unsigned code, const char* reason, size_t len)
{
    std::string body;
    body += static_cast<char>((code >> 8) & 0xff);
    body += static_cast<char>(code & 0xff);
    if (reason) body.append(reason, std::min<size_t>(len, 123));
    return Send(Close, body.data(), body.size());
}

bool WsConn::RecvExact(char* out, size_t len)
{
    while (len && !m_pending.empty()) {
        const size_t n = std::min(len, m_pending.size());
        memcpy(out, m_pending.data(), n);
        m_pending.erase(0, n);
        out += n;
        len -= n;
    }
    while (len) {
        const int n = recv(m_socket, out, static_cast<int>(std::min<size_t>(len, 1 << 20)), 0);
        if (n <= 0) return false;
        out += n;
        len -= n;
    }
    return true;
}

bool WsConn::Read(int& op, std::string& payload, std::string& error)
{
    payload.clear();
    int messageOp = -1;
    for (;;) {
        unsigned char h[2];
        if (!RecvExact(reinterpret_cast<char*>(h), 2)) {
            error = m_shut ? "geschlossen" : "Verbindung abgebrochen";
            return false;
        }
        const bool fin = h[0] & 0x80;
        const int frameOp = h[0] & 0x0f;
        const bool masked = h[1] & 0x80;
        unsigned long long len = h[1] & 0x7f;
        if (len == 126) {
            unsigned char e[2];
            if (!RecvExact(reinterpret_cast<char*>(e), 2)) return false;
            len = (e[0] << 8) | e[1];
        } else if (len == 127) {
            unsigned char e[8];
            if (!RecvExact(reinterpret_cast<char*>(e), 8)) return false;
            len = 0;
            for (int i = 0; i < 8; ++i) len = (len << 8) | e[i];
        }
        if (len > (256ull << 20)) {
            error = "Nachricht zu gross";
            return false;
        }
        unsigned char mask[4] = {};
        if (masked && !RecvExact(reinterpret_cast<char*>(mask), 4)) return false;
        std::string data(static_cast<size_t>(len), '\0');
        if (len && !RecvExact(data.data(), static_cast<size_t>(len))) return false;
        if (masked)
            for (size_t i = 0; i < data.size(); ++i) data[i] ^= mask[i & 3];

        if (frameOp == Ping) {
            Send(Pong, data.data(), data.size());
            continue;
        }
        if (frameOp == Pong) continue;
        if (frameOp == Close) {
            op = Close;
            payload = data;
            return true;
        }
        if (frameOp == Text || frameOp == Binary) messageOp = frameOp;
        payload += data;
        if (fin && messageOp >= 0) {
            op = messageOp;
            return true;
        }
    }
}

void WsConn::Shutdown()
{
    if (m_shut.exchange(true)) return;
    if (m_socket != INVALID_SOCKET) {
        shutdown(m_socket, SD_BOTH);
        closesocket(m_socket);
        // m_socket bleibt gesetzt: ein Lese-Thread bekommt beim naechsten recv einen Fehler
    }
}
}
