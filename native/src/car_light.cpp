// Ambientebeleuchtung im Auto live faerben (eigene Umsetzung, ohne fremde Programme).
//
// So zeichnet AC EVO die LED-Leisten im Innenraum: ein Render-Material (Klasse Material, z. B.
// "content\cars\<auto>\materials\INT_ELEC_LED.material") mit einem Konstantpuffer (CBuffer). Der Shader
// (UberVehicleInteriorMaterial) hat Ebenen Base/Red/Green/Blue mit je <Ebene>_EmissiveColor (float4, linear)
// und <Ebene>_EmissiveIntensity (float). Wir schreiben die Farbe in die CPU-Kopie des Puffers und lassen das Spiel
// ihn mit seiner eigenen Funktion (CBuffer::Upload) zur Grafikkarte hochladen.
//
// Gefunden wird alles ohne feste Adressen: die Material-vtable ueber RTTI, die Upload-Funktion ueber ein Bytemuster,
// die Variablen ueber ihre Namen im Shader. Die Farbe kommt vom CorsaPlay-Server (ws://127.0.0.1:47811/carlight).
#include "car_light.h"

#include "config.h"
#include "log.h"
#include "rtti.h"
#include "ws_client.h"

#include <windows.h>

#include <algorithm>
#include <chrono>
#include <cmath>
#include <condition_variable>
#include <mutex>
#include <cstdint>
#include <cstring>
#include <map>
#include <string>
#include <thread>
#include <vector>

namespace corsaplay {
namespace {
using u8 = uint8_t;

// --- Spiel-Layout (Stand AC EVO 0.6, exe 112.549.376 Bytes; geprueft im Speicher, siehe native/notes) ---
constexpr size_t kMatName = 0x10;      // std::wstring Pfad des Materials
constexpr size_t kMatShader = 0x30;    // Zeiger auf die Shader-Beschreibung
constexpr size_t kMatVars = 0x48;      // std::vector<Var> (je 0x28 Bytes): Lage jeder Shader-Variable im Puffer
constexpr size_t kVarSize = 0x28;
constexpr size_t kVarType = 0x10, kVarBytes = 0x14, kVarOffset = 0x18, kVarBuffer = 0x20;
constexpr size_t kShaderDescs = 0x70;  // std::vector<Desc> (je 0x60 Bytes), gleiche Reihenfolge wie die Variablen
constexpr size_t kDescSize = 0x60;     // Desc: +0 std::string Name
constexpr size_t kCbSize = 0x08, kCbData = 0x10, kCbGpu = 0x18;
constexpr uint32_t kTypeFloat = 5, kTypeFloat4 = 6;

// CBuffer::Upload(CBuffer*): Daten der CPU-Kopie in die Upload-Liste des Spiels (thread-sicher, mit Sperre)
const int kUploadSig[] = {0x48, 0x83, 0xEC, 0x38, 0x48, 0x8B, 0x41, 0x18, 0x48, 0x85, 0xC0, 0x74, -1, 0x4C, 0x63, 0x49,
                          0x08, 0x48, 0x8D, 0x50, 0x10, 0x4C, 0x8B, 0x41, 0x10, 0x48, 0x8B, 0x08, 0x48, 0xC7, 0x44, 0x24,
                          0x20, 0x00, 0x00, 0x00, 0x00, 0xE8};
using UploadFn = void (*)(void* cbuffer);

UploadFn g_upload = nullptr;
void* g_materialVtable = nullptr;
void* g_cbufferCtrlVtable = nullptr;

// --- Lesen ohne Absturz: alle Zugriffe auf Spielspeicher in SEH (keine C++-Objekte in diesen Funktionen) ---
bool SafeCopy(void* dst, const void* src, size_t n)
{
    __try {
        memcpy(dst, src, n);
        return true;
    } __except (EXCEPTION_EXECUTE_HANDLER) {
        return false;
    }
}
template <class T> bool Rd(uintptr_t a, T& out) { return a > 0x10000 && SafeCopy(&out, reinterpret_cast<void*>(a), sizeof(T)); }

bool SafeWriteFloats(uintptr_t a, const float* v, size_t n)
{
    __try {
        memcpy(reinterpret_cast<void*>(a), v, n * sizeof(float));
        return true;
    } __except (EXCEPTION_EXECUTE_HANDLER) {
        return false;
    }
}

bool SafeUpload(void* cb)
{
    __try {
        g_upload(cb);
        return true;
    } __except (EXCEPTION_EXECUTE_HANDLER) {
        return false;
    }
}

// Ein Speicherblock nach 8-Byte-Werten == needle durchsuchen (Block kann waehrenddessen verschwinden)
size_t ScanBlock(const u8* base, size_t size, uintptr_t needle, uintptr_t* out, size_t cap)
{
    size_t n = 0;
    __try {
        const uintptr_t* p = reinterpret_cast<const uintptr_t*>(base);
        const size_t count = size / sizeof(uintptr_t);
        for (size_t i = 0; i < count && n < cap; ++i)
            if (p[i] == needle) out[n++] = reinterpret_cast<uintptr_t>(p + i);
    } __except (EXCEPTION_EXECUTE_HANDLER) {
    }
    return n;
}

std::string ReadStr(uintptr_t a)  // MSVC std::string
{
    uintptr_t ptr = 0;
    uint64_t len = 0, cap = 0;
    if (!Rd(a + 0x10, len) || !Rd(a + 0x18, cap) || len > 256) return {};
    std::string s(static_cast<size_t>(len), '\0');
    if (cap < 16) { if (!SafeCopy(s.data(), reinterpret_cast<void*>(a), len)) return {}; }
    else if (!Rd(a, ptr) || !SafeCopy(s.data(), reinterpret_cast<void*>(ptr), len)) return {};
    return s;
}

std::wstring ReadWStr(uintptr_t a)  // MSVC std::wstring
{
    uintptr_t ptr = 0;
    uint64_t len = 0, cap = 0;
    if (!Rd(a + 0x10, len) || !Rd(a + 0x18, cap) || len > 512) return {};
    std::wstring s(static_cast<size_t>(len), L'\0');
    const size_t bytes = static_cast<size_t>(len) * 2;
    if (cap < 8) { if (!SafeCopy(s.data(), reinterpret_cast<void*>(a), bytes)) return {}; }
    else if (!Rd(a, ptr) || !SafeCopy(s.data(), reinterpret_cast<void*>(ptr), bytes)) return {};
    return s;
}

void* FindPattern(HMODULE mod, const int* sig, size_t len)
{
    auto* base = reinterpret_cast<u8*>(mod);
    auto* nt = reinterpret_cast<IMAGE_NT_HEADERS*>(base + reinterpret_cast<IMAGE_DOS_HEADER*>(base)->e_lfanew);
    auto* sec = IMAGE_FIRST_SECTION(nt);
    void* found = nullptr;
    int hits = 0;
    for (unsigned s = 0; s < nt->FileHeader.NumberOfSections; ++s, ++sec) {
        if (!(sec->Characteristics & IMAGE_SCN_MEM_EXECUTE)) continue;
        u8* p = base + sec->VirtualAddress;
        const size_t n = sec->Misc.VirtualSize;
        for (size_t i = 0; i + len <= n; ++i) {
            size_t k = 0;
            while (k < len && (sig[k] < 0 || p[i + k] == sig[k])) ++k;
            if (k == len) { found = p + i; ++hits; }
        }
    }
    return hits == 1 ? found : nullptr;  // nicht eindeutig: lieber gar nicht
}

// --- LED-Kanaele finden ---
struct Channel {
    uintptr_t cb = 0;           // CBuffer-Objekt
    uint32_t colorOff = 0;      // <Ebene>_EmissiveColor
    int32_t intensityOff = -1;  // <Ebene>_EmissiveIntensity (falls vorhanden)
    float origColor[3] = {};
    float origIntensity = 0;
    std::string name;
};
// Urspruengliche Werte (vom Konfigurator) je Puffer+Offset: einmal gemerkt, damit "Aus" sie zurueckbringt
std::map<std::pair<uintptr_t, uint32_t>, Channel> g_known;

bool CbufferAlive(uintptr_t cb)
{
    uintptr_t ctrl = 0, gpu = 0, data = 0;
    int32_t uses = 0;
    if (!Rd(cb - 0x10, ctrl) || reinterpret_cast<void*>(ctrl) != g_cbufferCtrlVtable) return false;
    if (!Rd(cb - 0x08, uses) || uses < 1) return false;
    return Rd(cb + kCbGpu, gpu) && gpu && Rd(cb + kCbData, data) && data;
}

bool IsLedMaterial(const std::wstring& path)
{
    if (path.size() < 10 || _wcsicmp(path.c_str() + path.size() - 9, L".material") != 0) return false;
    const size_t slash = path.find_last_of(L"\\/");
    const std::wstring file = path.substr(slash == std::wstring::npos ? 0 : slash + 1);
    return file.find(L"LED") != std::wstring::npos;  // z. B. INT_ELEC_LED.material
}

// Alle lebenden LED-Materialien im Speicher suchen und ihre leuchtenden Ebenen liefern
DWORD g_lastScanAt = 0;
std::vector<uintptr_t> g_lastCbs;  // zuletzt gefaerbte Puffer
size_t g_scanned = 0;  // Bytes der letzten Suche (fuers Protokoll)
std::vector<Channel> FindChannels()
{
    g_scanned = 0;
    std::vector<Channel> result;
    std::vector<uintptr_t> hits(4096);
    SYSTEM_INFO si;
    GetSystemInfo(&si);
    uintptr_t addr = reinterpret_cast<uintptr_t>(si.lpMinimumApplicationAddress);
    const uintptr_t end = reinterpret_cast<uintptr_t>(si.lpMaximumApplicationAddress);
    const uintptr_t vt = reinterpret_cast<uintptr_t>(g_materialVtable);
    MEMORY_BASIC_INFORMATION mbi;
    while (addr < end && VirtualQuery(reinterpret_cast<void*>(addr), &mbi, sizeof(mbi))) {
        const uintptr_t next = reinterpret_cast<uintptr_t>(mbi.BaseAddress) + mbi.RegionSize;
        // nur normaler Heap: kein Grafik-Speicher (WRITECOMBINE/NOCACHE, extrem langsam zu lesen), keine Guard-Seiten
        if (mbi.State == MEM_COMMIT && mbi.Type == MEM_PRIVATE && mbi.Protect == PAGE_READWRITE) {
            g_scanned += mbi.RegionSize;
            const size_t n = ScanBlock(static_cast<const u8*>(mbi.BaseAddress), mbi.RegionSize, vt, hits.data(), hits.size());
            for (size_t h = 0; h < n; ++h) {
                const uintptr_t m = hits[h];
                const std::wstring path = ReadWStr(m + kMatName);
                if (!IsLedMaterial(path)) continue;
                uintptr_t shader = 0, vBeg = 0, vEnd = 0, dBeg = 0, dEnd = 0;
                if (!Rd(m + kMatShader, shader) || !Rd(m + kMatVars, vBeg) || !Rd(m + kMatVars + 8, vEnd)) continue;
                if (!Rd(shader + kShaderDescs, dBeg) || !Rd(shader + kShaderDescs + 8, dEnd)) continue;
                if (vEnd <= vBeg || dEnd <= dBeg) continue;
                const size_t count = (vEnd - vBeg) / kVarSize;
                if (count != (dEnd - dBeg) / kDescSize || count > 4096) continue;
                // Namen -> Index
                std::map<std::string, size_t> byName;
                for (size_t i = 0; i < count; ++i) byName[ReadStr(dBeg + i * kDescSize)] = i;
                for (const auto& [name, i] : byName) {
                    const size_t pos = name.rfind("_EmissiveColor");
                    if (pos == std::string::npos || pos + 14 != name.size()) continue;
                    const uintptr_t v = vBeg + i * kVarSize;
                    uint32_t type = 0, bytes = 0, off = 0, size = 0;
                    uintptr_t cb = 0;
                    if (!Rd(v + kVarType, type) || !Rd(v + kVarBytes, bytes) || !Rd(v + kVarOffset, off) || !Rd(v + kVarBuffer, cb))
                        continue;
                    if (type != kTypeFloat4 || bytes != 16 || !CbufferAlive(cb) || !Rd(cb + kCbSize, size) || off + 12 > size) continue;
                    Channel ch;
                    ch.cb = cb;
                    ch.colorOff = off;
                    ch.name = name;
                    const auto it = byName.find(name.substr(0, pos) + "_EmissiveIntensity");
                    if (it != byName.end()) {
                        const uintptr_t vi = vBeg + it->second * kVarSize;
                        uint32_t ti = 0, oi = 0;
                        uintptr_t cbi = 0;
                        if (Rd(vi + kVarType, ti) && Rd(vi + kVarOffset, oi) && Rd(vi + kVarBuffer, cbi) && ti == kTypeFloat && cbi == cb &&
                            oi + 4 <= size)
                            ch.intensityOff = static_cast<int32_t>(oi);
                    }
                    result.push_back(ch);
                }
            }
        }
        addr = next;
    }
    return result;
}

float SrgbToLinear(int c)
{
    const float s = std::clamp(c, 0, 255) / 255.0f;
    return s <= 0.04045f ? s / 12.92f : std::pow((s + 0.055f) / 1.055f, 2.4f);
}

struct Wish {
    bool on = false;   // eigene Farbe
    bool off = false;  // LEDs aus (sonst ohne on: Farbe aus dem Konfigurator)
    int r = 0, g = 0, b = 0;
};

// Farbe anwenden: on=false bringt die Werte vom Konfigurator zurueck
void Apply(const Wish& w)
{
    Log("[licht] suche LED-Materialien fuer %s rgb(%d,%d,%d)", w.on ? "Farbe" : w.off ? "Aus" : "Konfigurator", w.r, w.g, w.b);
    const DWORD t0 = GetTickCount();
    const std::vector<Channel> found = FindChannels();
    std::vector<uintptr_t> touched;
    int lit = 0;
    for (const Channel& f : found) {
        uintptr_t data = 0;
        if (!Rd(f.cb + kCbData, data)) continue;
        auto key = std::make_pair(f.cb, f.colorOff);
        auto it = g_known.find(key);
        if (it == g_known.end()) {  // erstes Mal: Werte vom Konfigurator merken
            Channel c = f;
            if (!Rd(data + f.colorOff, c.origColor)) continue;
            if (f.intensityOff >= 0 && !Rd(data + f.intensityOff, c.origIntensity)) continue;
            it = g_known.emplace(key, c).first;
        }
        const Channel& c = it->second;
        // Nur Ebenen, die vom Konfigurator her leuchten (Farbe nicht schwarz und Staerke > 0)
        const bool active = (c.origColor[0] + c.origColor[1] + c.origColor[2]) > 0.001f && (c.intensityOff < 0 || c.origIntensity > 0);
        if (!active) continue;
        float col[3], inten = c.origIntensity;
        if (w.on) {
            col[0] = SrgbToLinear(w.r);
            col[1] = SrgbToLinear(w.g);
            col[2] = SrgbToLinear(w.b);
        } else if (w.off) {
            col[0] = col[1] = col[2] = 0.0f;
            inten = 0.0f;
        } else {
            memcpy(col, c.origColor, sizeof(col));
        }
        // Die Suche dauert; beim Laden (Autowechsel) kann der Puffer inzwischen freigegeben sein. Direkt vor dem Schreiben
        // nochmal pruefen und die Datenadresse neu lesen, sonst schriebe es in fremden Speicher (spaeterer Absturz des Spiels)
        uintptr_t data2 = 0;
        if (!CbufferAlive(c.cb) || !Rd(c.cb + kCbData, data2) || data2 != data) continue;
        if (!SafeWriteFloats(data + c.colorOff, col, 3)) continue;
        if (c.intensityOff >= 0) SafeWriteFloats(data + c.intensityOff, &inten, 1);
        ++lit;
        if (std::find(touched.begin(), touched.end(), c.cb) == touched.end()) touched.push_back(c.cb);
    }
    g_lastCbs = touched;
    g_lastScanAt = GetTickCount();
    int up = 0;
    for (uintptr_t cb : touched)
        if (CbufferAlive(cb) && SafeUpload(reinterpret_cast<void*>(cb))) ++up;
    Log("[licht] %s: %d Ebene(n) in %d Puffer(n) gesetzt, %zu gefunden (%lu ms, %zu MB durchsucht)",
        w.on ? "Farbe" : w.off ? "Aus" : "Konfigurator-Farbe", lit, up, found.size(), GetTickCount() - t0, g_scanned >> 20);
}

// {"t":"carlight","on":true,"rgb":[r,g,b]} | {"t":"carlight","on":false,"off":true} | {"t":"carlight","on":false}: bewusst schlicht, der Server schickt genau diese Form
bool ParseWish(const std::string& s, Wish& w)
{
    if (s.find("\"t\":\"carlight\"") == std::string::npos) return false;
    w.on = s.find("\"on\":true") != std::string::npos;
    const size_t p = s.find("\"rgb\":[");
    if (p != std::string::npos && sscanf_s(s.c_str() + p + 7, "%d,%d,%d", &w.r, &w.g, &w.b) != 3) return false;
    w.off = s.find("\"off\":true") != std::string::npos;
    return true;
}

std::mutex g_mutex;
std::condition_variable g_cv;
Wish g_wish;
bool g_haveWish = false, g_dirty = false;

// Neu suchen nur, wenn die zuletzt gefaerbten Puffer weg sind (anderes Auto, neue Sitzung): die Suche liest
// den ganzen Heap des Spiels und soll beim Fahren nicht staendig laufen
bool NeedRescan()
{
    // nichts gefunden (Menue, Auto ohne LED-Material): hoechstens jede Minute neu schauen
    if (g_lastCbs.empty()) return GetTickCount() - g_lastScanAt > 60000;
    for (uintptr_t cb : g_lastCbs)
        if (!CbufferAlive(cb)) return true;
    return false;
}

void Run()
{
    HMODULE game = GetModuleHandleW(nullptr);
    g_materialVtable = FindVtableByRtti(game, ".?AVMaterial@@");
    g_cbufferCtrlVtable = FindVtableByRtti(game, ".?AV?$_Ref_count_obj2@VCBuffer@@@std@@");
    g_upload = reinterpret_cast<UploadFn>(FindPattern(game, kUploadSig, sizeof(kUploadSig) / sizeof(kUploadSig[0])));
    Log("[licht] Material %p, CBuffer %p, Upload %p", g_materialVtable, g_cbufferCtrlVtable, reinterpret_cast<void*>(g_upload));
    if (!g_materialVtable || !g_cbufferCtrlVtable || !g_upload) {
        Log("[licht] Spiel passt nicht (Update?): Innenbeleuchtung bleibt unveraendert");
        return;
    }
    // Arbeiter: wendet neue Wuensche an und schaut alle 10 s nach neu geladenen LED-Materialien (anderes Auto, neue Sitzung)
    std::thread([] {
        bool any = false;
        for (;;) {
            Wish w;
            {
                std::unique_lock lock(g_mutex);
                g_cv.wait_for(lock, std::chrono::seconds(10), [] { return g_dirty; });
                if (!g_haveWish) continue;
                w = g_wish;
                const bool changed = g_dirty;
                g_dirty = false;
                if (!changed && !w.on && !w.off) continue;  // Konfigurator-Farbe: nichts nachzuziehen
                if (!changed && any && !NeedRescan()) continue;
            }
            Apply(w);
            any = true;
        }
    }).detach();

    const WsUrl url = ParseWsUrl(GetConfig().carLightUrl.c_str());
    for (;;) {
        WsConn conn;
        std::string error;
        if (!conn.Connect(url, {"corsaplay.v1"}, 1500, error)) {
            Sleep(3000);
            continue;
        }
        Log("[licht] mit dem Server verbunden");
        int op = 0;
        std::string payload;
        while (conn.Read(op, payload, error)) {
            Wish w;
            if (op != WsConn::Text || !ParseWish(payload, w)) continue;
            std::lock_guard lock(g_mutex);
            if (g_haveWish && w.on == g_wish.on && w.off == g_wish.off && w.r == g_wish.r && w.g == g_wish.g && w.b == g_wish.b) continue;
            g_wish = w;
            g_haveWish = true;
            g_dirty = true;
            g_cv.notify_one();
        }
        Log("[licht] Verbindung weg (%s)", error.c_str());
        Sleep(2000);
    }
}
}

void StartCarLight()
{
    if (GetConfig().carLightUrl.empty() || GetConfig().carLightUrl == "off") {
        Log("[licht] aus (native.ini car_light=off)");
        return;
    }
    std::thread(Run).detach();
}
}
