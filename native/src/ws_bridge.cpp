#include "ws_bridge.h"

#include "config.h"
#include "iat.h"
#include "log.h"
#include "ws_client.h"

#include <windows.h>

#include <algorithm>
#include <atomic>
#include <deque>
#include <memory>
#include <mutex>
#include <string>
#include <thread>
#include <vector>

namespace corsaplay {
namespace {
using cohtml_abi::IClientSideSocket;
using cohtml_abi::ISocketListener;
using cohtml_abi::OpCode;

cohtml_abi::OnCreateWebSocketFn g_original = nullptr;
std::atomic<long> g_created{0}, g_refused{0}, g_open{0}, g_in{0}, g_out{0};
std::atomic<long> g_nextId{1};

// Was der Lese-Thread an die Seite weitergibt
struct Inbound {
    enum Kind { Message, Closed, Error } kind;
    int op = OpCode::Text;
    unsigned code = 1000;
    std::string data;
};

// Gemeinsamer Zustand von Socket-Objekt (gehoert cohtml, bis Terminate) und Lese-Thread
struct Shared {
    long id = 0;
    std::string url;
    WsConn conn;
    std::recursive_mutex mutex;  // schuetzt inbox, listener, closeNotified (rekursiv: cohtml darf aus OnMessage heraus senden)
    std::deque<Inbound> inbox;
    ISocketListener* listener = nullptr;  // nullptr nach Terminate
    bool closeNotified = false;
    bool direct = false;

    // Im Thread der Seite (pump) oder sofort (direct): eingegangene Nachrichten an cohtml geben
    void Deliver(Inbound& in)
    {
        if (!listener) return;
        switch (in.kind) {
        case Inbound::Message:
            ++g_in;
            listener->OnMessage(in.data.data(), static_cast<unsigned>(in.data.size()), static_cast<OpCode>(in.op));
            break;
        case Inbound::Error:
            if (closeNotified) break;  // schon geschlossen (z. B. Seite hat Close gerufen)
            listener->OnError(in.data.data(), static_cast<unsigned>(in.data.size()));
            [[fallthrough]];
        case Inbound::Closed:
            if (!closeNotified) {
                closeNotified = true;
                listener->OnClose(in.code, in.data.data(), static_cast<unsigned>(in.data.size()));
            }
            break;
        }
    }

    void Push(Inbound in)
    {
        std::lock_guard lock(mutex);
        if (direct) Deliver(in);
        else inbox.push_back(std::move(in));
    }

    void Pump()
    {
        std::deque<Inbound> batch;
        std::lock_guard lock(mutex);
        batch.swap(inbox);
        for (auto& in : batch) Deliver(in);
    }
};

void ReadLoop(std::shared_ptr<Shared> s, bool openAsync)
{
    if (openAsync) {
        std::lock_guard lock(s->mutex);
        if (s->listener) s->listener->OnOpen();
    }
    for (;;) {
        int op = 0;
        std::string payload, error;
        if (!s->conn.Read(op, payload, error)) {
            Log("[ws %ld] Lesen beendet: %s", s->id, error.c_str());
            s->Push({Inbound::Error, 0, 1006, error});
            break;
        }
        if (op == WsConn::Close) {
            unsigned code = 1005;
            std::string reason;
            if (payload.size() >= 2) {
                code = (static_cast<unsigned char>(payload[0]) << 8) | static_cast<unsigned char>(payload[1]);
                reason = payload.substr(2);
            }
            Log("[ws %ld] Server schliesst (%u)", s->id, code);
            s->conn.SendClose(code, nullptr, 0);
            s->Push({Inbound::Closed, 0, code, reason});
            break;
        }
        s->Push({Inbound::Message, op, 0, std::move(payload)});
    }
    s->conn.Shutdown();
    --g_open;
}

class BridgeSocket final : public IClientSideSocket {
public:
    explicit BridgeSocket(std::shared_ptr<Shared> s) : m_s(std::move(s)) {}
    ~BridgeSocket() override
    {
        Detach();
        Log("[ws %ld] Socket-Objekt freigegeben", m_s->id);
    }

    void Send(const char* bytes, unsigned length, OpCode op) override
    {
        // Ein leeres Text-"" ist der Takt des Client-Skripts: nichts senden, nur abholen
        if (length > 0) {
            ++g_out;
            if (!m_s->conn.Send(op == OpCode::Binary ? WsConn::Binary : WsConn::Text, bytes, length))
                Log("[ws %ld] Senden fehlgeschlagen (%u Bytes)", m_s->id, length);
        }
        m_s->Pump();
    }
    void SendDeprecated(const char* bytes, unsigned length) override { Send(bytes, length, OpCode::Text); }
    unsigned GetBufferedAmount() override { return 0; }  // wir senden synchron
    const char* GetProtocol() override { return m_s->conn.Protocol().empty() ? nullptr : m_s->conn.Protocol().c_str(); }

    void Close(unsigned code, const char* reason, unsigned length) override
    {
        Log("[ws %ld] Seite schliesst (%u)", m_s->id, code);
        m_s->conn.SendClose(code ? code : 1000, reason, length);
        m_s->conn.Shutdown();
        m_s->Pump();
        std::lock_guard lock(m_s->mutex);
        if (m_s->listener && !m_s->closeNotified) {
            m_s->closeNotified = true;
            m_s->listener->OnClose(code ? code : 1000, reason ? reason : "", reason ? length : 0);
        }
    }

    // Laut Gameface ruft die Seite dieses Objekt danach nie wieder auf: aufraeumen und uns selbst loeschen
    void Terminate(unsigned code, const char*, unsigned) override
    {
        Log("[ws %ld] Terminate (%u)", m_s->id, code);
        // Seite geht weg (z. B. Seitenwechsel, 1001): dem Server sauber Bescheid geben statt die Leitung zu kappen.
        // Nach Close der Seite ist die Verbindung schon zu, dann tut SendClose nichts.
        const unsigned closeCode = code >= 1000 && code < 5000 && code != 1005 && code != 1006 ? code : 1001;
        m_s->conn.SendClose(closeCode, nullptr, 0);
        delete this;
    }

private:
    void Detach()
    {
        {
            std::lock_guard lock(m_s->mutex);
            m_s->listener = nullptr;
            m_s->inbox.clear();
        }
        m_s->conn.Shutdown();  // Lese-Thread endet; er haelt Shared selbst am Leben
    }

    std::shared_ptr<Shared> m_s;
};

bool HostAllowed(const std::string& host)
{
    for (const auto& h : GetConfig().hosts)
        if (_stricmp(h.c_str(), host.c_str()) == 0) return true;
    return false;
}
}

IClientSideSocket* HookOnCreateWebSocket(void* viewListener, ISocketListener* listener, const char* url,
                                         const char** protocols, unsigned protocolsCount)
{
    const WsUrl parsed = ParseWsUrl(url);
    if (!listener || !parsed.ok || !HostAllowed(parsed.host)) {
        ++g_refused;
        Log("[ws] nicht uebernommen: %s", url ? url : "(null)");
        return g_original ? g_original(viewListener, listener, url, protocols, protocolsCount) : nullptr;
    }

    auto s = std::make_shared<Shared>();
    s->id = g_nextId++;
    s->url = url;
    s->direct = GetConfig().deliver == "direct";
    std::vector<std::string> protos;
    for (unsigned i = 0; protocols && i < protocolsCount; ++i)
        if (protocols[i]) protos.emplace_back(protocols[i]);

    std::string error;
    const DWORD t0 = GetTickCount();
    // Laeuft der Server nicht (beendet, Neustart), wuerde jeder Versuch den Ansichts-Thread des Spiels bis zum Timeout
    // aufhalten (Ruckeln, solange die Seiten neu versuchen). Darum: nach einem Fehlschlag 3 s lang sofort ablehnen, und
    // fuer den eigenen Rechner hoechstens 400 ms warten (eine lokale Verbindung braucht unter 1 ms).
    static std::atomic<DWORD> s_failUntil{0};
    const bool local = strstr(url, "127.0.0.1") || strstr(url, "localhost");
    const int timeoutMs = local ? std::min(GetConfig().connectTimeoutMs, 400) : GetConfig().connectTimeoutMs;
    const bool skip = static_cast<LONG>(s_failUntil.load() - t0) > 0;
    if (skip || !s->conn.Connect(parsed, protos, timeoutMs, error)) {
        ++g_refused;
        if (!skip) { s_failUntil = GetTickCount() + 3000; Log("[ws %ld] %s: %s", s->id, url, error.c_str()); }
        // wie ohne Bruecke: nullptr, die Seite bekommt error/close
        return g_original ? g_original(viewListener, listener, url, protocols, protocolsCount) : nullptr;
    }
    ++g_created;
    ++g_open;
    Log("[ws %ld] verbunden mit %s in %lu ms (protocol '%s', deliver=%s)", s->id, url, GetTickCount() - t0,
        s->conn.Protocol().c_str(), s->direct ? "direct" : "pump");

    s->listener = listener;
    auto* socket = new BridgeSocket(s);
    const bool openAsync = GetConfig().open == "async";
    std::thread(ReadLoop, s, openAsync).detach();
    if (!openAsync) listener->OnOpen();
    return socket;
}

bool InstallWebSocketHook()
{
    HMODULE game = GetModuleHandleW(nullptr);
    void** slot = FindIatSlot(game, cohtml_abi::kCohtmlDll, cohtml_abi::kOnCreateWebSocket);
    if (!slot) {
        Log("[hook] Import OnCreateWebSocket nicht gefunden: die Bruecke bleibt aus");
        return false;
    }
    HMODULE cohtml = GetModuleHandleA(cohtml_abi::kCohtmlDll);
    void* exported = cohtml ? reinterpret_cast<void*>(GetProcAddress(cohtml, cohtml_abi::kOnCreateWebSocket)) : nullptr;
    if (*slot != exported)
        Log("[hook] Hinweis: IAT-Eintrag %p ist nicht der cohtml-Export %p (schon umgebogen?)", *slot, exported);
    g_original = reinterpret_cast<cohtml_abi::OnCreateWebSocketFn>(
        PatchIat(game, cohtml_abi::kCohtmlDll, cohtml_abi::kOnCreateWebSocket, reinterpret_cast<void*>(&HookOnCreateWebSocket)));
    Log("[hook] OnCreateWebSocket umgebogen (vorher %p)", reinterpret_cast<void*>(g_original));
    return g_original != nullptr;
}

BridgeStats GetBridgeStats() { return {g_created, g_refused, g_open, g_in, g_out}; }
}
