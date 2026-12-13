#pragma once
#include <winsock2.h>

#include <atomic>
#include <mutex>
#include <string>
#include <vector>

// Schlanker WebSocket-Client (RFC 6455) ueber Winsock, nur fuer lokale Verbindungen:
// Handshake, maskierte Client-Frames, Fragmente, Ping/Pong, Close. Kein TLS.
namespace corsaplay {
struct WsUrl {
    std::string host, path = "/";
    int port = 80;
    bool ok = false;
};
WsUrl ParseWsUrl(const char* url);

class WsConn {
public:
    enum Op : int { Continuation = 0, Text = 1, Binary = 2, Close = 8, Ping = 9, Pong = 10 };

    ~WsConn();
    // Verbindet und macht den Handshake (blockierend, mit Timeout). protocol: ausgehandeltes Sub-Protokoll
    bool Connect(const WsUrl& url, const std::vector<std::string>& protocols, int timeoutMs, std::string& error);
    // Thread-sicher
    bool Send(int op, const char* data, size_t len);
    bool SendClose(unsigned code, const char* reason, size_t len);
    // Blockiert bis zur naechsten ganzen Nachricht (Text/Binary/Close). Ping beantwortet sie selbst.
    // false: Verbindung weg (error sagt warum)
    bool Read(int& op, std::string& payload, std::string& error);
    void Shutdown();
    const std::string& Protocol() const { return m_protocol; }

private:
    bool RecvExact(char* out, size_t len);
    bool SendAll(const char* data, size_t len);

    SOCKET m_socket = INVALID_SOCKET;
    std::mutex m_sendMutex;
    std::string m_protocol;
    std::string m_pending;  // nach dem Handshake schon gelesene Bytes
    std::atomic<bool> m_shut{false};
};
}
