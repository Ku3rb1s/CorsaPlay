// Testprogramm ohne Spiel: spielt die cohtml-Seite nach.
//  bridge_test <AssettoCorsaEVO.exe> [port]
// 1. IAT: findet den Import OnCreateWebSocket in der echten Spiel-exe (als Bild geladen, nicht ausgefuehrt)
// 2. Bruecke: ein Listener mit derselben vtable wie cohtml::ISocketListener, gegen den Node-Server (app/server.js)
#include <windows.h>

#include <algorithm>
#include <atomic>
#include <chrono>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <string>
#include <thread>

#include "config.h"
#include "iat.h"
#include "log.h"
#include "resource_hook.h"
#include "rtti.h"
#include "ws_bridge.h"

using namespace std::chrono;
using cohtml_abi::OpCode;

namespace {
int g_failures = 0;

void Check(bool ok, const char* what)
{
    printf("  [%s] %s\n", ok ? " OK " : "FAIL", what);
    if (!ok) ++g_failures;
}

// Seite der View, wie cohtml sie hat: merkt sich, was ankommt
class FakeListener final : public cohtml_abi::ISocketListener {
public:
    void Slot0_Destructor(unsigned) override {}
    void OnMessage(const char* bytes, unsigned length, OpCode op) override
    {
        if (GetCurrentThreadId() != m_pageThread) ++wrongThread;
        if (op == OpCode::Binary) {
            binaryBytes += length;
            ++binary;
        } else {
            ++text;
            last.assign(bytes, length);
            if (last.find("\"t\":\"pong\"") != std::string::npos) ++pongs;
            const auto at = last.find("\"seq\":");
            if (at != std::string::npos) {
                const long seq = atol(last.c_str() + at + 6);
                if (lastSeq && seq != lastSeq + 1) gaps += seq - lastSeq - 1;
                lastSeq = seq;
            }
        }
    }
    void OnMessageDeprecated(const char*, unsigned) override { ++wrongSlot; }
    void OnClose(unsigned code, const char*, unsigned) override
    {
        closeCode = code;
        ++closes;
    }
    void OnError(const char* m, unsigned l) override
    {
        ++errors;
        lastError.assign(m, l);
    }
    void OnOpen() override { ++opens; }

    DWORD m_pageThread = GetCurrentThreadId();
    long lastSeq = 0, gaps = 0;
    std::atomic<int> wrongThread{0}, opens{0}, text{0}, binary{0}, closes{0}, errors{0}, pongs{0}, wrongSlot{0};
    std::atomic<long long> binaryBytes{0};
    unsigned closeCode = 0;
    std::string last, lastError;
};

void TestIat(const wchar_t* exe)
{
    printf("IAT in %ls\n", exe);
    HMODULE image = LoadLibraryExW(exe, nullptr, DONT_RESOLVE_DLL_REFERENCES);
    Check(image != nullptr, "Spiel-exe als Bild geladen");
    if (!image) return;
    void** slot = corsaplay::FindIatSlot(image, cohtml_abi::kCohtmlDll, cohtml_abi::kOnCreateWebSocket);
    Check(slot != nullptr, "Import IViewListener::OnCreateWebSocket gefunden");
    Check(corsaplay::FindIatSlot(image, cohtml_abi::kCohtmlDll, "?gibt-es-nicht@@") == nullptr, "unbekanntes Symbol: nicht gefunden");

    // Ressourcen-Handler ueber RTTI (wie im Spiel), ohne etwas aufzurufen
    void** vt = corsaplay::FindVtableByRtti(image, ".?AVUiResourceHandler@@", 0);
    Check(vt != nullptr, "UiResourceHandler-vtable ueber RTTI gefunden");
    if (vt) {
        printf("    vtable +%llX\n", (unsigned long long)((uint8_t*)vt - (uint8_t*)image));
        Check(corsaplay::IsCodePointer(image, vt[0]) && corsaplay::IsCodePointer(image, vt[1]) && corsaplay::IsCodePointer(image, vt[2]),
              "Plaetze 0-2 zeigen in den Code der exe");
    }
    Check(corsaplay::FindVtableByRtti(image, ".?AVGibtEsNicht@@", 0) == nullptr, "unbekannte Klasse: nicht gefunden");
    FreeLibrary(image);
}

// Nachgebauter Ressourcen-Handler/Request mit der Belegung aus der Gameface-Doku
struct FakeRequest {
    virtual ~FakeRequest() = default;
    virtual unsigned GetId() const { return 42; }
    virtual const char* GetURL() const { return url; }
    const char* url = "coui://uiresources/display_2.html";
};
// Antwort mit der Belegung wie im Spiel (Gameface 1.61): Finish an Platz 8 (Doku 3.3.1 hat noch SetStreamReader davor)
struct FakeResponse {
    virtual ~FakeResponse() = default;
    virtual void* GetSpace(unsigned long long size) { data.resize((size_t)size); ++spaces; return data.data(); }
    virtual void ReceiveUserImage(const void*) { ++other; }
    virtual void ReceiveOptimizedData(const void*) { ++other; }
    virtual void SignalProgress() {}
    virtual void SetStatus(unsigned short s) { status = s; }
    virtual void SetResponseURL(const char*) {}
    virtual void SetHeader(const char*, const char*) {}
    virtual void Finish(int st) { finished = st; ++finishes; }
    std::string data; int spaces = 0, other = 0, finishes = 0, finished = -1; unsigned short status = 0;
};
struct FakeHandler {
    virtual ~FakeHandler() = default;
    virtual void OnResourceRequest(const FakeRequest* r, void* response)
    {
        last = r->GetURL(); lastResponse = response; ++calls;
        if (!serve) return;
        // wie ein Lader: Status, Platz holen (zweimal, der zweite groesser), fuellen, fertig - ueber die vtable
        auto* resp = static_cast<FakeResponse*>(response);
        resp->SetStatus(200);
        char* p = static_cast<char*>(resp->GetSpace(4));
        memcpy(p, "var ", 4);
        p = static_cast<char*>(resp->GetSpace(serve_body.size()));
        memcpy(p, serve_body.data(), serve_body.size());
        resp->Finish(0);
    }
    bool serve = false; std::string serve_body;
    virtual void OnAbortResourceRequest(unsigned) {}
    std::string last; void* lastResponse = nullptr; int calls = 0;
};

void TestResourceHook()
{
    printf("Ressourcen-Hook (nachgebaut)\n");
    FakeHandler h;
    // eigene Kopie der vtable, damit nur dieses Objekt betroffen ist
    void** orig = *reinterpret_cast<void***>(&h);
    static void* copy[3];
    memcpy(copy, orig, sizeof copy);
    *reinterpret_cast<void***>(&h) = copy;
    void* prev = corsaplay::HookResourceVtable(copy);
    Check(prev == orig[1], "Platz 1 umgebogen, Original gemerkt");
    FakeRequest a, b;
    b.url = "coui://uiresources/js/app.js";
    int resp = 0;
    FakeHandler* volatile ph = &h;  // ueber die vtable rufen wie cohtml (sonst ruft der Compiler direkt)
    ph->OnResourceRequest(&a, &resp);
    ph->OnResourceRequest(&a, &resp);
    ph->OnResourceRequest(&b, &resp);
    Check(h.calls == 3 && h.last == b.url && h.lastResponse == &resp, "Anfragen unveraendert ans Original weitergereicht");
    const auto st = corsaplay::GetResourceStats();
    Check(st.requests == 3 && st.unique == 2 && st.unreadable == 0, "3 Anfragen, 2 verschiedene URLs mitgeschrieben");

    // JS unter /displays/: nicht abgefangen (kommt im Spiel als Bytecode)
    h.serve = true;
    h.serve_body = "var displays = 1;";
    FakeRequest c;
    c.url = "coui://content/cars/common_assets/displays/js/displays.js";
    FakeResponse r1;
    ph->OnResourceRequest(&c, &r1);
    Check(h.lastResponse == &r1 && r1.data == h.serve_body, "displays.js: echte Antwort direkt, unveraendert");

    // Display-HTML: gepuffert, Block nach <head> eingesetzt, als Puffer mit Finish(ok) weitergegeben
    h.serve_body = "<!DOCTYPE html><html><HEAD lang=\"de\"><script src=\"js/cohtml.js\"></script></HEAD><body>2</body></html>";
    FakeRequest d;
    d.url = "coui://content/cars/x/displays/display_2.html";
    FakeResponse r2;
    ph->OnResourceRequest(&d, &r2);
    const size_t at = r2.data.find("<script>/*CORSAPLAY*/");
    Check(h.lastResponse != &r2 && r2.other == 0, "Spiel bekam den Stellvertreter");
    Check(r2.finishes == 1 && r2.finished == 0 && r2.status == 200, "echte Antwort: Status, Puffer, einmal Finish(ok)");
    Check(at == std::string("<!DOCTYPE html><html><HEAD lang=\"de\">").size(), "Block direkt nach <head ...>");
    Check(r2.data.find("corsaplay-display.js") != std::string::npos && r2.data.find("<body>2</body></html>") != std::string::npos,
          "Skript-Tag drin, Rest der Seite vollstaendig");
    const std::wstring dumped = corsaplay::DataDir() + L"\\dump\\content_cars_x_displays_display_2.html";
    Check(GetFileAttributesW(dumped.c_str()) != INVALID_FILE_ATTRIBUTES, "Original-Seite in dump\\ abgelegt");
    const auto st2 = corsaplay::GetResourceStats();
    Check(st2.wrapped == 1 && st2.injected == 1 && st2.passthrough == 0, "1 abgefangen, 1 mit Skript, keiner durchgereicht");
}

void Pump(cohtml_abi::IClientSideSocket* s, int ms)
{
    const auto end = steady_clock::now() + milliseconds(ms);
    while (steady_clock::now() < end) {
        s->Send("", 0, OpCode::Text);  // Takt wie das Client-Skript (requestAnimationFrame)
        std::this_thread::sleep_for(milliseconds(8));
    }
}

void TestBridge(int port)
{
    const std::string url = "ws://127.0.0.1:" + std::to_string(port) + "/corsaplay";
    printf("Bruecke gegen %s\n", url.c_str());

    {
        FakeListener l;
        auto* s = corsaplay::HookOnCreateWebSocket(nullptr, &l, "ws://example.com/x", nullptr, 0);
        Check(s == nullptr, "fremder Host: nicht uebernommen (nullptr wie im Spiel)");
        s = corsaplay::HookOnCreateWebSocket(nullptr, &l, "ws://127.0.0.1:1/x", nullptr, 0);
        Check(s == nullptr && l.opens == 0, "kein Server: nullptr, kein OnOpen");
    }

    FakeListener l;
    const char* protos[] = {"corsaplay.v1"};
    auto* s = corsaplay::HookOnCreateWebSocket(nullptr, &l, url.c_str(), protos, 1);
    Check(s != nullptr, "verbunden, Socket-Objekt geliefert");
    if (!s) {
        printf("  (laeuft 'node app/server.js'?)\n");
        return;
    }
    Check(l.opens == 1, "OnOpen synchron in OnCreateWebSocket");
    Check(s->GetProtocol() && std::string(s->GetProtocol()) == "corsaplay.v1", "Sub-Protokoll ausgehandelt");

    // Messung: Rundlauf Seite -> App -> Seite
    const auto t0 = steady_clock::now();
    const std::string ping = "{\"t\":\"pingback\",\"ts\":1}";
    s->Send(ping.data(), static_cast<unsigned>(ping.size()), OpCode::Text);
    while (l.pongs == 0 && steady_clock::now() - t0 < seconds(2)) {
        s->Send("", 0, OpCode::Text);
        std::this_thread::sleep_for(microseconds(200));
    }
    const double rtt = duration<double, std::milli>(steady_clock::now() - t0).count();
    Check(l.pongs == 1, "Antwort auf pingback");
    printf("         Rundlauf %.2f ms (inkl. Takt-Abfrage)\n", rtt);

    l.text = 0;
    Pump(s, 1000);
    printf("         %d Zustands-Nachrichten in 1 s\n", l.text.load());
    Check(l.text >= 30, "Zustand kommt laufend (Server-Takt ~60 Hz)");
    Check(l.gaps == 0, "keine Nachricht verloren (Sequenz lueckenlos)");
    Check(l.wrongSlot == 0, "nie die veraltete OnMessage/2");

    // 2 MB binaer hin und zurueck (der Server spiegelt Binaeres)
    std::string blob(2 << 20, '\0');
    for (size_t i = 0; i < blob.size(); ++i) blob[i] = static_cast<char>(i * 131);
    const auto b0 = steady_clock::now();
    s->Send(blob.data(), static_cast<unsigned>(blob.size()), OpCode::Binary);
    while (l.binary == 0 && steady_clock::now() - b0 < seconds(3)) {
        s->Send("", 0, OpCode::Text);
        std::this_thread::sleep_for(milliseconds(1));
    }
    Check(l.binary == 1 && l.binaryBytes == static_cast<long long>(blob.size()), "2 MB binaer gespiegelt");
    printf("         2 MB Rundlauf %.1f ms\n", duration<double, std::milli>(steady_clock::now() - b0).count());

    Check(l.wrongThread == 0, "OnMessage immer im Thread der Seite (deliver=pump)");
    s->Close(1000, "bye", 3);
    Check(l.closes == 1 && l.closeCode == 1000, "Close der Seite -> OnClose(1000)");
    Pump(s, 100);
    Check(l.closes == 1 && l.errors == 0, "kein weiteres OnClose/OnError nach dem Schliessen");
    s->Terminate(1000, nullptr, 0);  // loescht das Objekt

    // Server schliesst von sich aus
    FakeListener l2;
    auto* s2 = corsaplay::HookOnCreateWebSocket(nullptr, &l2, (url + "?close=1").c_str(), nullptr, 0);
    Check(s2 != nullptr, "zweite Verbindung");
    if (s2) {
        Pump(s2, 500);
        Check(l2.closes == 1 && l2.closeCode == 4000, "Server schliesst (4000) -> OnClose im Thread der Seite");
        s2->Terminate(1000, nullptr, 0);
    }

    // Seite geht weg ohne Close (Seitenwechsel im Spiel): Terminate(1001) schickt einen Close-Frame
    FakeListener l3;
    auto* s3 = corsaplay::HookOnCreateWebSocket(nullptr, &l3, (url + "?probe=terminate").c_str(), nullptr, 0);
    Check(s3 != nullptr, "dritte Verbindung");
    if (s3) {
        Pump(s3, 100);
        s3->Terminate(1001, nullptr, 0);
        printf("         (Server-Ausgabe muss fuer probe=terminate \"geschlossen 1001\" zeigen)\n");
    }
}
}

int wmain(int argc, wchar_t** argv)
{
    corsaplay::LogInit();
    corsaplay::LoadConfig();
    if (argc > 1) TestIat(argv[1]);
    TestResourceHook();
    TestBridge(argc > 2 ? _wtoi(argv[2]) : 47811);
    const auto st = corsaplay::GetBridgeStats();
    printf("\nStatistik: verbunden %ld, abgelehnt %ld, offen %ld, rein %ld, raus %ld\n", st.created, st.refused, st.open,
           st.messagesIn, st.messagesOut);
    printf(g_failures ? "\n%d Fehler\n" : "\nAlles gruen\n", g_failures);
    return g_failures ? 1 : 0;
}
