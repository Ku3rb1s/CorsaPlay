#include "resource_hook.h"

#include <atomic>
#include <cctype>
#include <cstdint>
#include <cstring>
#include <fstream>
#include <mutex>
#include <string>
#include <unordered_map>
#include <vector>

#include "config.h"
#include "log.h"
#include "rtti.h"

// Belegungen (Handler/Request nach der Gameface-Doku 3.3.1, im Spiel bestaetigt am 13.12.2026):
//   IAsyncResourceHandler:  0 ~dtor, 1 OnResourceRequest(request, response), 2 OnAbortResourceRequest(id)
//   IAsyncResourceRequest:  0 ~dtor, 1 GetId, 2 GetURL, 3 GetMethod ...
//   IAsyncResourceResponse: im Spiel (Gameface 1.61) NICHT wie in der Doku 3.3.1 (dort Finish an Platz 9). Aus dem Code von
//                           UiResourceHandler::OnResourceRequest gelesen: Finish(Status) an Platz 8 (0 ok, 1 fehler);
//                           GetSpace an Platz 1 ist im Spiel bestaetigt (die Display-Seiten kamen darueber).
//                           Die Plaetze dazwischen sind unbestaetigt und werden nur durchgereicht.
//
// Abfangen einer Antwort: das Spiel bekommt statt der echten Antwort einen Stellvertreter. Jeder vtable-Platz wird
// unveraendert an denselben Platz der echten Antwort weitergereicht, nur GetSpace (1) und Finish (8) puffern die Daten,
// damit wir sie mitschreiben und verlaengern koennen. Kommt ein anderer Liefer-Platz (2, 3, 4) oder passen die Werte
// nicht (riesige Groesse, Status > 1), gibt der Stellvertreter das Gepufferte weiter und reicht ab da alles durch.
namespace corsaplay {
namespace {
using OnResourceRequestFn = void (*)(void* self, void* request, void* response);
using GetUrlFn = const char* (*)(void* request);
using GetIdFn = unsigned (*)(void* request);
using SlotFn = uintptr_t (*)(void* self, uintptr_t a, uintptr_t b, uintptr_t c);

constexpr int kSlots = 16;
constexpr int kGetSpace = 1, kFinish = 8;

std::atomic<OnResourceRequestFn> g_original{nullptr};
std::atomic<bool> g_readUrls{true};
std::atomic<long> g_readOk{0};
std::atomic<long> g_requests{0}, g_unreadable{0}, g_wrapped{0}, g_injected{0}, g_passthrough{0};
std::mutex g_mutex;
std::unordered_map<std::string, long>* g_seen = new std::unordered_map<std::string, long>();
std::string g_mode = "inject";

// Wird direkt nach <head> in jede Display-Seite gesetzt (laeuft vor allen Skripten der Seite):
//  - schreibt mit, welche engine.on-Ereignisse die Seite abonniert und bekommt (eigener, zweiter Zuhoerer; der des
//    Spiels bleibt unberuehrt). engine gibt es hier noch nicht: daher eine Falle auf window.engine, die beim Setzen wickelt.
//  - laedt danach unser Skript coui://uiresources/js/corsaplay-display.js
const char kInjectHtml[] =
    "<script>/*CORSAPLAY*/(function(){var L=window.__corsaplayLog=window.__corsaplayLog||[];"
    "function wrap(e){if(!e||!e.on||e.__corsaplay)return;e.__corsaplay=1;var on=e.on,n={};"
    "e.on=function(name){var r=on.apply(this,arguments);if(!(name in n)){n[name]=0;L.push(\'on \'+name);"
    "try{on.call(this,name,function(){if(n[name]++<3){var a=[];for(var i=0;i<arguments.length&&i<3;i++){"
    "try{a.push(String(JSON.stringify(arguments[i])).slice(0,120))}catch(x){a.push(String(arguments[i]))}}"
    "L.push(\'ev \'+name+\' \'+a.join(\',\'))}})}catch(x){}}return r}}"
    "window.__corsaplayWrap=wrap;"
    "try{if(window.engine)wrap(window.engine);else{var v;Object.defineProperty(window,\'engine\',{configurable:true,"
    "enumerable:true,get:function(){return v},set:function(x){v=x;try{wrap(x)}catch(e){}}})}}catch(x){}})();</script>"
    "<script src=\"coui://uiresources/js/corsaplay-display.js\"></script>";

// Unseren Block direkt nach dem <head ...>-Tag einsetzen (sonst ganz vorne)
std::vector<uint8_t> InjectHtml(const std::vector<uint8_t>& html)
{
    std::string text(html.begin(), html.end()), lower = text;
    for (char& ch : lower) ch = static_cast<char>(tolower(static_cast<unsigned char>(ch)));
    size_t at = 0;
    const size_t head = lower.find("<head");
    if (head != std::string::npos) {
        const size_t close = lower.find('>', head);
        if (close != std::string::npos) at = close + 1;
    }
    text.insert(at, kInjectHtml);
    return std::vector<uint8_t>(text.begin(), text.end());
}

bool EndsWith(const std::string& s, const char* suffix)
{
    const size_t n = strlen(suffix);
    return s.size() >= n && s.compare(s.size() - n, n, suffix) == 0;
}

// Welche Dateien wir abfangen: nur die Display-Seiten (.../displays/*.html), alles andere geht direkt durch.
// JS kommt als Bytecode (ReceiveOptimizedData) und CSS als Stream: daran aendern wir nichts.
// Display-Seiten der Autos und das HUD (dort liest das Skript die Minimap-Daten des Spiels aus)
bool ShouldWrap(const std::string& url)
{
    return (url.find("/displays/") != std::string::npos && EndsWith(url, ".html")) || EndsWith(url, "/hud.html");
}

void Dump(const std::string& url, const uint8_t* data, size_t size)
{
    std::string path = url;
    const size_t scheme = path.find("://");
    if (scheme != std::string::npos) path = path.substr(scheme + 3);
    for (char& ch : path)
        if (ch == '/' || ch == ':' || ch == '?' || ch == '*' || ch == '"' || ch == '<' || ch == '>' || ch == '|') ch = '_';
    const std::wstring dir = DataDir() + L"\\dump";
    CreateDirectoryW(dir.c_str(), nullptr);
    std::ofstream out(dir + L"\\" + std::wstring(path.begin(), path.end()), std::ios::binary);
    out.write(reinterpret_cast<const char*>(data), static_cast<std::streamsize>(size));
}

struct Proxy {
    void** vtable;  // muss das erste Feld sein: das Spiel ruft ueber (*this)[slot]
    void* real;
    std::string url;
    bool inject = false;
    bool buffering = true;   // GetSpace/Finish puffern; false = alles durchreichen
    bool gotSpace = false;
    std::vector<uint8_t> buf;
    std::string trace;       // Reihenfolge der Aufrufe fuer das Protokoll, z. B. "5(200) 1(1834) 9(0)"

    SlotFn Real(int slot) const { return reinterpret_cast<SlotFn>((*reinterpret_cast<void***>(real))[slot]); }
    void Note(int slot, uintptr_t a)
    {
        if (trace.size() < 200) trace += std::to_string(slot) + "(" + std::to_string(static_cast<unsigned long long>(a)) + ") ";
    }
    // Gepufferte Daten (falls schon welche) an die echte Antwort geben und ab jetzt durchreichen
    void StopBuffering(const char* why)
    {
        if (!buffering) return;
        buffering = false;
        ++g_passthrough;
        Log("[ressourcen] %s: durchreichen (%s)", url.c_str(), why);
        if (gotSpace && !buf.empty()) {
            auto* p = reinterpret_cast<uint8_t*>(Real(kGetSpace)(real, buf.size(), 0, 0));
            if (p) memcpy(p, buf.data(), buf.size());
        }
    }
    uintptr_t Call(int slot, uintptr_t a, uintptr_t b, uintptr_t c)
    {
        Note(slot, a);
        if (slot == 0) {  // Destruktor: die Antwort gehoert cohtml, nicht dem Handler - nichts tun
            Log("[ressourcen] %s: Destruktor des Stellvertreters aufgerufen (ignoriert)", url.c_str());
            return 0;
        }
        if (buffering) {
            if (slot == kGetSpace) {
                if (a > (256ull << 20)) {
                    StopBuffering("GetSpace-Groesse unplausibel");
                } else {
                    // GetSpace darf mehrfach kommen; der Zeiger zeigt immer auf den Anfang
                    if (a > buf.size()) buf.resize(static_cast<size_t>(a));
                    gotSpace = true;
                    return reinterpret_cast<uintptr_t>(buf.data());
                }
            } else if (slot == kFinish) {
                if (a > 1) StopBuffering("Finish-Status unplausibel");
                else return Finish(static_cast<unsigned>(a));
            } else if (slot >= 2 && slot <= 4) {
                StopBuffering(("Platz " + std::to_string(slot)).c_str());
            }
            // 5, 6, 7 (Status/Kopfzeilen): einfach weiterreichen
        }
        const uintptr_t r = Real(slot)(real, a, b, c);
        if (slot == kFinish) Done();
        return r;
    }
    uintptr_t Finish(unsigned status)
    {
        const bool ok = status == 0 && gotSpace;
        if (ok) Dump(url, buf.data(), buf.size());
        const bool doInject = ok && inject;
        const std::vector<uint8_t> out = doInject ? InjectHtml(buf) : buf;
        if (!out.empty()) {
            auto* p = reinterpret_cast<uint8_t*>(Real(kGetSpace)(real, out.size(), 0, 0));
            if (p) memcpy(p, out.data(), out.size());
            else status = 1;
        }
        if (doInject) ++g_injected;
        Log("[ressourcen] %s: %zu Bytes%s, Status %u, Aufrufe %s", url.c_str(), buf.size(), doInject ? " + Skript" : "", status,
            trace.c_str());
        Real(kFinish)(real, status, 0, 0);
        Done();
        return 0;
    }
    void Done()
    {
        if (!buffering) Log("[ressourcen] %s: fertig (durchgereicht), Aufrufe %s", url.c_str(), trace.c_str());
        delete this;
    }
};

template <int I>
uintptr_t Thunk(Proxy* self, uintptr_t a, uintptr_t b, uintptr_t c) { return self->Call(I, a, b, c); }

void* g_proxyVtable[kSlots] = {
    reinterpret_cast<void*>(&Thunk<0>),  reinterpret_cast<void*>(&Thunk<1>),  reinterpret_cast<void*>(&Thunk<2>),
    reinterpret_cast<void*>(&Thunk<3>),  reinterpret_cast<void*>(&Thunk<4>),  reinterpret_cast<void*>(&Thunk<5>),
    reinterpret_cast<void*>(&Thunk<6>),  reinterpret_cast<void*>(&Thunk<7>),  reinterpret_cast<void*>(&Thunk<8>),
    reinterpret_cast<void*>(&Thunk<9>),  reinterpret_cast<void*>(&Thunk<10>), reinterpret_cast<void*>(&Thunk<11>),
    reinterpret_cast<void*>(&Thunk<12>), reinterpret_cast<void*>(&Thunk<13>), reinterpret_cast<void*>(&Thunk<14>),
    reinterpret_cast<void*>(&Thunk<15>)};

// Nur PODs hier: __try vertraegt keine C++-Objekte mit Destruktor
bool ReadRequest(void* request, char* url, size_t cap, unsigned* id)
{
    __try {
        void** vt = *reinterpret_cast<void***>(request);
        const char* u = reinterpret_cast<GetUrlFn>(vt[2])(request);
        *id = reinterpret_cast<GetIdFn>(vt[1])(request);
        if (!u) return false;
        size_t n = 0;
        while (n + 1 < cap && u[n]) { url[n] = u[n]; ++n; }
        url[n] = 0;
        return true;
    } __except (EXCEPTION_EXECUTE_HANDLER) {
        return false;
    }
}

// URL lesen und (einmal je URL) protokollieren; leer, wenn nicht lesbar
std::string Record(void* request)
{
    if (!g_readUrls.load(std::memory_order_relaxed) || !request) return {};
    char url[1024];
    unsigned id = 0;
    const bool ok = ReadRequest(request, url, sizeof url, &id);
    if (!ok || !strstr(url, "://")) {
        // Einzelne Anfragen ohne lesbare URL gibt es im Spiel immer wieder (z. B. nach Autowechsel). Frueher schaltete
        // das nach 3 solchen Anfragen das Lesen fuer immer ab: danach bekamen neu geladene Seiten (HUD nach ESC-Menue)
        // kein CorsaPlay mehr, Seitenleiste und Klicks waren weg. Abschalten nur noch, wenn nie eine URL lesbar war
        // (Schnittstelle passt wirklich nicht); sonst die Anfrage nur ueberspringen.
        const long bad = ++g_unreadable;
        if (bad >= 50 && g_readOk.load() == 0 && g_readUrls.exchange(false))
            Log("[ressourcen] URL nicht lesbar (Schnittstelle passt nicht?): Mitschreiben aus, Spiel laeuft unveraendert");
        else if (bad == 1 || bad == 10 || bad == 100)
            Log("[ressourcen] Anfrage ohne lesbare URL uebersprungen (%ld bisher)", bad);
        return {};
    }
    ++g_readOk;
    std::lock_guard lock(g_mutex);
    // Abfragen mit wechselndem Namen (Mod-Loader: mods/play/s-<zahl>.json) nicht einzeln protokollieren
    std::string key = url;
    if (key.find("/mods/play/") != std::string::npos) key = "coui://uiresources/mods/play/*";
    long& count = (*g_seen)[key];
    if (count++ == 0 && g_seen->size() <= 2000) Log("[ressourcen] #%zu id=%u tid=%lu %s", g_seen->size(), id, GetCurrentThreadId(), key.c_str());
    return url;
}

void Hook(void* self, void* request, void* response)
{
    const long n = ++g_requests;
    if (n == 1) Log("[ressourcen] erste Anfrage kam an, Hook arbeitet (Modus %s)", g_mode.c_str());
    const std::string url = Record(request);
    if (!url.empty() && response && (g_mode == "dump" || g_mode == "inject") && ShouldWrap(url)) {
        auto* p = new Proxy{g_proxyVtable, response, url};
        p->inject = g_mode == "inject";
        ++g_wrapped;
        g_original.load()(self, request, p);
        return;
    }
    g_original.load()(self, request, response);
}
}

void* HookResourceVtable(void** vtable)
{
    g_mode = GetConfig().resources;
    // Original zuerst merken: eine Anfrage direkt nach dem Umbiegen faende sonst noch kein Original vor (Absturz)
    if (!g_original.load() && vtable[1] != reinterpret_cast<void*>(&Hook)) g_original = reinterpret_cast<OnResourceRequestFn>(vtable[1]);
    void* prev = PatchVtableSlot(vtable, 1, reinterpret_cast<void*>(&Hook));
    if (prev && prev != reinterpret_cast<void*>(&Hook)) g_original = reinterpret_cast<OnResourceRequestFn>(prev);
    return prev;
}

bool InstallResourceHook(HMODULE game)
{
    if (GetConfig().resources == "off") {
        Log("[ressourcen] aus (native.ini resources=off)");
        return false;
    }
    void** vt = FindVtableByRtti(game, ".?AVUiResourceHandler@@", 0);
    if (!vt) {
        Log("[ressourcen] UiResourceHandler nicht gefunden (RTTI): kein Hook");
        return false;
    }
    if (!IsCodePointer(game, vt[0]) || !IsCodePointer(game, vt[1]) || !IsCodePointer(game, vt[2])) {
        Log("[ressourcen] vtable %p sieht nicht plausibel aus: kein Hook", static_cast<void*>(vt));
        return false;
    }
    void* prev = HookResourceVtable(vt);
    Log("[ressourcen] UiResourceHandler::OnResourceRequest umgebogen (vtable +%llX, vorher %p, Modus %s)",
        static_cast<unsigned long long>(reinterpret_cast<uint8_t*>(vt) - reinterpret_cast<uint8_t*>(game)), prev, g_mode.c_str());
    return prev != nullptr;
}

ResourceStats GetResourceStats()
{
    std::lock_guard lock(g_mutex);
    return {g_requests.load(), static_cast<long>(g_seen->size()), g_unreadable.load(), g_wrapped.load(), g_injected.load(),
            g_passthrough.load()};
}
}
