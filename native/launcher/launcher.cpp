// CorsaPlay.exe: Starter mit Symbol im Infobereich (neben der Uhr) und einem kleinen CorsaPlay-Fenster.
//  - startet den Server (node server.js) unsichtbar, Ausgabe nach Dokumente\CorsaPlay\server.log
//  - optional nur, solange AC EVO laeuft (wartet auf das Spiel, beendet den Server danach)
//  - Server stuerzt ab: bis zu 3 Neustarts, dann Hinweis mit Link aufs Protokoll
//  - Fenster (Linksklick aufs Symbol, Start von Hand, zweiter Start): Zustand auf einen Blick (Server, AC EVO, im Spiel
//    eingebunden, verbundene Displays, Update), grosse Tasten fuer Vorschau/Einrichtung/Neustart/Protokoll, Schalter fuer
//    Autostart und "nur mit AC EVO"; Schliessen versteckt es nur, CorsaPlay laeuft im Infobereich weiter
//  - Rechtsklick aufs Symbol: Menue wie bisher
//  - Einbinden/Entfernen laeuft ohne Konsolenfenster; das Ergebnis kommt als verstaendliche Meldung
//  - erster Start ohne version.dll im Spielordner: fragt, ob CorsaPlay jetzt ins Spiel eingebunden werden soll
//  - laeuft nur einmal; ein zweiter Start oeffnet das Fenster des ersten
// Alle Kindprozesse (node und der Musik-Helfer) haengen an einem Job-Objekt: beendet sich CorsaPlay.exe, gehen sie mit.
#include <winsock2.h>
#include <ws2tcpip.h>
#include <windows.h>
#include <objidl.h>
#include <windowsx.h>
#include <shellapi.h>
#include <shlobj.h>
#include <tlhelp32.h>
#include <dwmapi.h>
#include <algorithm>
namespace Gdiplus { using std::min; using std::max; }
#include <gdiplus.h>
#include <filesystem>
#include <fstream>
#include <sstream>
#include <string>
#include <vector>

namespace fs = std::filesystem;
namespace gp = Gdiplus;

static HANDLE g_mutex = nullptr; // Einmal-Sperre des Launchers (in WM_DESTROY frueh freigegeben)

namespace {

constexpr int kPort = 47811;
constexpr UINT WM_TRAY = WM_APP + 1;
constexpr UINT_PTR kTimer = 1;
const wchar_t* kClass = L"CorsaPlayLauncher";
const wchar_t* kWinClass = L"CorsaPlayWindow";
const wchar_t* kGameExe = L"AssettoCorsaEVO.exe";

enum : UINT {
  ID_STATUS = 100, ID_PREVIEW, ID_SETUP, ID_LOG, ID_FOLDER, ID_INSTALL, ID_AUTOSTART, ID_WITHGAME, ID_STARTGAME, ID_START, ID_RESTART, ID_QUIT,
  ID_OPEN, ID_UNINSTALL, ID_HEAD, ID_UPDATE
};

// Zustand vom Server (/status.json)
struct Status { bool ok = false; bool game = false; int displays = 0, previews = 0; std::string version, upd, latest; };

struct Hit { RECT r; UINT id; };

struct App {
  HINSTANCE inst = nullptr;
  HWND wnd = nullptr;     // unsichtbares Nachrichtenfenster (Symbol, Zeitgeber)
  HWND ui = nullptr;      // CorsaPlay-Fenster
  HICON icon = nullptr, iconBig = nullptr;
  NOTIFYICONDATAW nid{};
  UINT taskbarCreated = 0;
  fs::path exe, root, node, dataDir, log, ini, game, installLog;
  HANDLE job = nullptr;
  HANDLE proc = nullptr;
  HANDLE install = nullptr; // laufendes Einbinden/Entfernen (PowerShell, unsichtbar)
  bool uninstalling = false;
  bool withGame = true;   // Server nur, solange AC EVO laeuft
  bool manual = false;    // von Hand gestartet: laeuft auch ohne Spiel weiter
  bool byGame = false;    // vom Spiel gestartet (version.dll): endet nach dem Spiel ganz
  bool startWithGame = true;
  bool sawGame = false;
  ULONGLONG launchedAt = 0;
  bool foreign = false;   // Port schon belegt (anderer CorsaPlay-Server)
  bool gameRunning = false;
  bool stopping = false;
  bool en = false;
  bool installed = false;
  ULONGLONG installedAt = 0;
  int quickFails = 0;
  ULONGLONG startedAt = 0;
  bool logBalloon = false; // Klick auf die Sprechblase oeffnet das Protokoll
  bool hidHint = false;    // Hinweis "laeuft weiter neben der Uhr" schon gezeigt
  std::string version;
  Status st;
  std::vector<Hit> hits;
  UINT hover = 0, down = 0;
  ULONG_PTR gdiToken = 0;
} g;

// ------------------------------------------------------------------ Hilfen
bool ReadEnglish() {
  // Sprache wie die Oberflaeche: Englisch, ausser "lang": "de" in client/display-config.json
  std::ifstream f(g.root / "client" / "display-config.json");
  std::stringstream ss; ss << f.rdbuf();
  const std::string s = ss.str();
  const auto p = s.find("\"lang\"");
  return !(p != std::string::npos && s.find("\"de\"", p) < p + 20);
}
const wchar_t* T(const wchar_t* de, const wchar_t* en) { return g.en ? en : de; }

std::wstring Wide(const std::string& s) {
  if (s.empty()) return {};
  const int n = MultiByteToWideChar(CP_UTF8, 0, s.data(), static_cast<int>(s.size()), nullptr, 0);
  std::wstring w(n, L'\0');
  MultiByteToWideChar(CP_UTF8, 0, s.data(), static_cast<int>(s.size()), w.data(), n);
  return w;
}

fs::path KnownFolder(REFKNOWNFOLDERID id) {
  PWSTR p = nullptr; fs::path r;
  if (SUCCEEDED(SHGetKnownFolderPath(id, 0, nullptr, &p))) r = p;
  CoTaskMemFree(p);
  return r;
}

fs::path FinalPath(const fs::path& p) {
  // Junctions aufloesen (Build ueber %TEMP%\corsaplay-native): sonst findet die Suche den Projektordner nicht
  HANDLE h = CreateFileW(p.c_str(), 0, FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE, nullptr, OPEN_EXISTING, FILE_FLAG_BACKUP_SEMANTICS, nullptr);
  if (h == INVALID_HANDLE_VALUE) return p;
  wchar_t buf[MAX_PATH * 4];
  DWORD n = GetFinalPathNameByHandleW(h, buf, static_cast<DWORD>(std::size(buf)), FILE_NAME_NORMALIZED);
  CloseHandle(h);
  if (!n || n >= std::size(buf)) return p;
  std::wstring s(buf, n);
  if (s.rfind(L"\\\\?\\UNC\\", 0) == 0) s = L"\\\\" + s.substr(8);
  else if (s.rfind(L"\\\\?\\", 0) == 0) s = s.substr(4);
  return s;
}

fs::path FindRoot() {
  // Paket: CorsaPlay.exe liegt neben app\ ; Entwicklung: native\build\Release\CorsaPlay.exe -> drei Ebenen hoeher
  fs::path d = FinalPath(g.exe.parent_path());
  for (int i = 0; i < 5 && !d.empty(); i++, d = d.parent_path()) {
    std::error_code ec;
    if (fs::exists(d / "app" / "server.js", ec)) return d;
    if (d == d.parent_path()) break;
  }
  return {};
}

fs::path FindNode() {
  std::error_code ec;
  if (fs::exists(g.root / "node" / "node.exe", ec)) return g.root / "node" / "node.exe";
  wchar_t buf[MAX_PATH];
  if (SearchPathW(nullptr, L"node.exe", nullptr, MAX_PATH, buf, nullptr)) return buf;
  return {};
}

std::string ReadVersion() {
  std::ifstream f(g.root / "app" / "package.json");
  std::stringstream ss; ss << f.rdbuf();
  const std::string s = ss.str();
  const auto p = s.find("\"version\"");
  if (p == std::string::npos) return "";
  const auto a = s.find('"', s.find(':', p) + 1), b = a == std::string::npos ? a : s.find('"', a + 1);
  return b == std::string::npos ? "" : s.substr(a + 1, b - a - 1);
}

SOCKET Connect() {
  SOCKET s = socket(AF_INET, SOCK_STREAM, IPPROTO_TCP);
  if (s == INVALID_SOCKET) return s;
  sockaddr_in a{}; a.sin_family = AF_INET; a.sin_port = htons(kPort);
  inet_pton(AF_INET, "127.0.0.1", &a.sin_addr);
  if (connect(s, reinterpret_cast<sockaddr*>(&a), sizeof(a)) != 0) { closesocket(s); return INVALID_SOCKET; }
  return s;
}

bool PortBusy() {
  SOCKET s = Connect();
  if (s == INVALID_SOCKET) return false;
  closesocket(s);
  return true;
}

// /status.json vom Server (lokal, kurzer Zeitrahmen; ohne Antwort bleibt der alte Stand ungueltig)
std::string JsonStr(const std::string& s, const char* key) {
  const auto p = s.find(std::string("\"") + key + "\"");
  if (p == std::string::npos) return "";
  auto a = s.find(':', p); if (a == std::string::npos) return "";
  a++; while (a < s.size() && s[a] == ' ') a++;
  if (a < s.size() && s[a] == '"') { const auto b = s.find('"', a + 1); return b == std::string::npos ? "" : s.substr(a + 1, b - a - 1); }
  auto b = a; while (b < s.size() && s[b] != ',' && s[b] != '}') b++;
  return s.substr(a, b - a);
}
Status FetchStatus() {
  Status r;
  SOCKET s = Connect();
  if (s == INVALID_SOCKET) return r;
  DWORD to = 400; setsockopt(s, SOL_SOCKET, SO_RCVTIMEO, reinterpret_cast<const char*>(&to), sizeof(to));
  const char req[] = "GET /status.json HTTP/1.0\r\nHost: 127.0.0.1\r\n\r\n";
  send(s, req, static_cast<int>(sizeof(req) - 1), 0);
  std::string body; char buf[2048]; int n;
  while ((n = recv(s, buf, sizeof(buf), 0)) > 0 && body.size() < 16384) body.append(buf, n);
  closesocket(s);
  const auto p = body.find("\r\n\r\n");
  if (body.rfind("HTTP/1.1 200", 0) != 0 || p == std::string::npos) return r;
  const std::string j = body.substr(p + 4);
  r.ok = true;
  r.game = JsonStr(j, "game") == "true";
  r.displays = std::atoi(JsonStr(j, "displays").c_str());
  r.previews = std::atoi(JsonStr(j, "previews").c_str());
  r.version = JsonStr(j, "version");
  const auto u = j.find("\"update\"");
  if (u != std::string::npos) { const std::string uj = j.substr(u); r.upd = JsonStr(uj, "status"); r.latest = JsonStr(uj, "latest"); }
  return r;
}

bool GameRunning() {
  HANDLE snap = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
  if (snap == INVALID_HANDLE_VALUE) return g.gameRunning; // Abfrage fehlgeschlagen: letzten Stand behalten (sonst beendet sich der Starter mitten im Spiel)
  PROCESSENTRY32W pe{ sizeof(pe) };
  bool found = false;
  for (BOOL ok = Process32FirstW(snap, &pe); ok && !found; ok = Process32NextW(snap, &pe))
    found = _wcsicmp(pe.szExeFile, kGameExe) == 0;
  CloseHandle(snap);
  return found;
}

// Spielordner ueber Steam (wie tools\install-test.ps1): SteamPath und libraryfolders.vdf
fs::path GameDir() {
  wchar_t buf[MAX_PATH]; DWORD sz = sizeof(buf);
  if (RegGetValueW(HKEY_CURRENT_USER, L"Software\\Valve\\Steam", L"SteamPath", RRF_RT_REG_SZ, nullptr, buf, &sz) != ERROR_SUCCESS) return {};
  std::vector<fs::path> libs{ fs::path(buf) };
  std::wifstream vdf(fs::path(buf) / "steamapps" / "libraryfolders.vdf");
  std::wstring line;
  while (std::getline(vdf, line)) {
    const auto k = line.find(L"\"path\"");
    if (k == std::wstring::npos) continue;
    const auto a = line.find(L'"', k + 6), b = a == std::wstring::npos ? a : line.find(L'"', a + 1);
    if (b == std::wstring::npos) continue;
    std::wstring p = line.substr(a + 1, b - a - 1), q;
    for (size_t i = 0; i < p.size(); i++) { if (p[i] == L'\\' && i + 1 < p.size() && p[i + 1] == L'\\') i++; q += p[i]; }
    libs.push_back(q);
  }
  for (const auto& l : libs) {
    const fs::path d = l / "steamapps" / "common" / "Assetto Corsa EVO";
    std::error_code ec;
    if (fs::exists(d / kGameExe, ec)) return d;
  }
  return {};
}

bool Installed(const fs::path& game) {
  if (game.empty()) return false;
  std::ifstream f(game / "version.dll", std::ios::binary);
  if (!f) return false;
  std::string s((std::istreambuf_iterator<char>(f)), std::istreambuf_iterator<char>());
  return s.find("CorsaPlay native layer") != std::string::npos;
}
void RefreshInstalled() { g.installed = Installed(g.game); g.installedAt = GetTickCount64(); }

// ------------------------------------------------------------------ Einstellungen (Dokumente\CorsaPlay\launcher.ini)
void LoadIni() {
  g.withGame = GetPrivateProfileIntW(L"launcher", L"withGame", 1, g.ini.c_str()) != 0;
  g.startWithGame = GetPrivateProfileIntW(L"launcher", L"startWithGame", 1, g.ini.c_str()) != 0;
}
void SaveIni() {
  WritePrivateProfileStringW(L"launcher", L"withGame", g.withGame ? L"1" : L"0", g.ini.c_str());
  WritePrivateProfileStringW(L"launcher", L"startWithGame", g.startWithGame ? L"1" : L"0", g.ini.c_str());
  // fuer die version.dll im Spiel: hier liegt CorsaPlay.exe
  WritePrivateProfileStringW(L"launcher", L"exe", g.exe.c_str(), g.ini.c_str());
}
bool AskedInstall() { return GetPrivateProfileIntW(L"launcher", L"askedInstall", 0, g.ini.c_str()) != 0; }
void SetAskedInstall() { WritePrivateProfileStringW(L"launcher", L"askedInstall", L"1", g.ini.c_str()); }

// Autostart: Verknuepfung im Autostart-Ordner (derselbe Name wie beim Setup-Skript, ersetzt dessen Waechter)
fs::path StartupLink() { return KnownFolder(FOLDERID_Startup) / L"CorsaPlay.lnk"; }
bool AutostartOn() {
  std::error_code ec;
  return fs::exists(StartupLink(), ec);
}
void SetAutostart(bool on) {
  std::error_code ec;
  if (!on) { fs::remove(StartupLink(), ec); return; }
  IShellLinkW* sl = nullptr;
  if (FAILED(CoCreateInstance(CLSID_ShellLink, nullptr, CLSCTX_INPROC_SERVER, IID_PPV_ARGS(&sl)))) return;
  sl->SetPath(g.exe.c_str());
  sl->SetArguments(L"--autostart");
  sl->SetWorkingDirectory(g.exe.parent_path().c_str());
  sl->SetDescription(L"CorsaPlay");
  IPersistFile* pf = nullptr;
  if (SUCCEEDED(sl->QueryInterface(IID_PPV_ARGS(&pf)))) { pf->Save(StartupLink().c_str(), TRUE); pf->Release(); }
  sl->Release();
}

// ------------------------------------------------------------------ Zustand in Worten (Symbol, Fenster)
struct Headline { std::wstring title, sub; gp::Color col; };
const gp::Color kGreen(255, 48, 209, 88), kOrange(255, 255, 159, 10), kRed(255, 255, 69, 58), kBlue(255, 10, 132, 255), kGray(255, 142, 142, 147);

std::wstring Displays(int n) {
  if (n == 1) return T(L"1 Display verbunden", L"1 display connected");
  return std::to_wstring(n) + T(L" Displays verbunden", L" displays connected");
}

Headline Head() {
  if (g.install) return { g.uninstalling ? T(L"Wird aus dem Spiel entfernt …", L"Removing from the game …") : T(L"Wird ins Spiel eingebunden …", L"Installing into the game …"), T(L"Einen Moment bitte.", L"One moment please."), kBlue };
  if (g.quickFails >= 3) return { T(L"Server startet nicht", L"Server does not start"), T(L"Hier tippen, um das Protokoll zu öffnen.", L"Click here to open the log."), kRed };
  if (g.proc || g.foreign) {
    if (g.st.ok && g.st.game && g.st.displays > 0) return { T(L"Läuft im Spiel", L"Running in the game"), Displays(g.st.displays), kGreen };
    if (g.st.ok && g.st.game) return { T(L"AC EVO läuft – kein Display verbunden", L"AC EVO is running – no display connected"),
      g.installed ? T(L"Im Auto ein Display mit CorsaPlay wählen (Einrichtung).", L"Pick a CorsaPlay display in the car (setup).")
                  : T(L"CorsaPlay ist noch nicht im Spiel eingebunden.", L"CorsaPlay is not installed into the game yet."), kOrange };
    return { T(L"Server läuft", L"Server is running"), g.withGame && !g.manual ? T(L"AC EVO startet gerade …", L"AC EVO is starting …") : T(L"Vorschau im Browser möglich, AC EVO ist zu.", L"Preview works in the browser; AC EVO is closed."), kGreen };
  }
  if (g.withGame && !g.gameRunning) return { T(L"Bereit", L"Ready"), T(L"Startet automatisch, sobald AC EVO läuft.", L"Starts automatically when AC EVO runs."), kBlue };
  return { T(L"Server gestoppt", L"Server stopped"), T(L"Mit „Server starten“ wieder einschalten.", L"Use “Start server” to switch it on."), kGray };
}

std::wstring StatusText() { return Head().title; }

// ------------------------------------------------------------------ Symbol im Infobereich
void Balloon(const wchar_t* title, const wchar_t* text, bool toLog = false) {
  g.logBalloon = toLog;
  g.nid.uFlags = NIF_INFO;
  wcsncpy_s(g.nid.szInfoTitle, title, _TRUNCATE);
  wcsncpy_s(g.nid.szInfo, text, _TRUNCATE);
  g.nid.dwInfoFlags = NIIF_USER | NIIF_LARGE_ICON;
  g.nid.hBalloonIcon = g.iconBig ? g.iconBig : g.icon;
  Shell_NotifyIconW(NIM_MODIFY, &g.nid);
}

void UpdateTip() {
  g.nid.uFlags = NIF_TIP;
  const Headline h = Head();
  wcsncpy_s(g.nid.szTip, (L"CorsaPlay – " + h.title).c_str(), _TRUNCATE);
  Shell_NotifyIconW(NIM_MODIFY, &g.nid);
  if (g.ui && IsWindowVisible(g.ui)) InvalidateRect(g.ui, nullptr, FALSE);
}

void AddIcon() {
  g.nid = {};
  g.nid.cbSize = sizeof(g.nid);
  g.nid.hWnd = g.wnd;
  g.nid.uID = 1;
  g.nid.uFlags = NIF_ICON | NIF_MESSAGE | NIF_TIP;
  g.nid.uCallbackMessage = WM_TRAY;
  g.nid.hIcon = g.icon;
  wcsncpy_s(g.nid.szTip, L"CorsaPlay", _TRUNCATE);
  Shell_NotifyIconW(NIM_ADD, &g.nid);
}

// ------------------------------------------------------------------ Server
void StartServer(bool manual) {
  if (g.proc) return;
  if (PortBusy()) { g.foreign = true; UpdateTip(); return; }
  g.foreign = false;
  g.manual = manual;
  std::error_code ec;
  fs::create_directories(g.dataDir, ec);
  if (fs::exists(g.log, ec)) fs::rename(g.log, fs::path(g.log).concat(L".alt"), ec);
  SECURITY_ATTRIBUTES sa{ sizeof(sa), nullptr, TRUE };
  HANDLE out = CreateFileW(g.log.c_str(), GENERIC_WRITE, FILE_SHARE_READ | FILE_SHARE_WRITE, &sa, CREATE_ALWAYS, FILE_ATTRIBUTE_NORMAL, nullptr);
  STARTUPINFOW si{ sizeof(si) };
  si.dwFlags = STARTF_USESTDHANDLES;
  si.hStdOutput = out; si.hStdError = out; si.hStdInput = nullptr;
  std::wstring cmd = L"\"" + g.node.wstring() + L"\" server.js";
  const fs::path cwd = g.root / "app";
  PROCESS_INFORMATION pi{};
  const BOOL ok = CreateProcessW(nullptr, cmd.data(), nullptr, nullptr, TRUE, CREATE_NO_WINDOW | CREATE_SUSPENDED, nullptr, cwd.c_str(), &si, &pi);
  if (out != INVALID_HANDLE_VALUE) CloseHandle(out);
  if (!ok) { Balloon(L"CorsaPlay", T(L"Server ließ sich nicht starten (node.exe).", L"Could not start the server (node.exe)."), true); return; }
  AssignProcessToJobObject(g.job, pi.hProcess);
  ResumeThread(pi.hThread);
  CloseHandle(pi.hThread);
  g.proc = pi.hProcess;
  g.startedAt = GetTickCount64();
  UpdateTip();
}

// Server bitten, sich zu beenden: er speichert vorher Fahrtdaten (trip.json) und die aufgezeichnete Karte
bool RequestQuit() {
  SOCKET s = Connect();
  if (s == INVALID_SOCKET) return false;
  DWORD to = 1000; setsockopt(s, SOL_SOCKET, SO_RCVTIMEO, reinterpret_cast<const char*>(&to), sizeof(to));
  const char req[] = "POST /quit HTTP/1.0\r\nHost: 127.0.0.1\r\nX-CorsaPlay: quit\r\nContent-Length: 0\r\n\r\n";
  send(s, req, static_cast<int>(sizeof(req) - 1), 0);
  char buf[256]; const int n = recv(s, buf, sizeof(buf) - 1, 0);
  closesocket(s);
  return n > 12 && std::string(buf, n).rfind("HTTP/1.1 200", 0) == 0;
}

void StopServer() {
  if (!g.proc) return;
  g.stopping = true;
  // erst sauber (bis 4 s), dann hart; der Job beendet danach auch die Musik-/Radio-Helfer
  if (RequestQuit()) WaitForSingleObject(g.proc, 4000);
  TerminateJobObject(g.job, 0);
  WaitForSingleObject(g.proc, 3000);
  CloseHandle(g.proc);
  g.proc = nullptr;
  g.manual = false;
  g.stopping = false;
  g.st = {};
  UpdateTip();
}

void RestartServer() { const bool man = g.manual; StopServer(); g.quickFails = 0; StartServer(man); }

// ------------------------------------------------------------------ Einbinden / Entfernen (ohne Konsole)
std::wstring LastLogLine() {
  std::ifstream f(g.installLog);
  std::string line, last;
  while (std::getline(f, line)) {
    while (!line.empty() && (line.back() == '\r' || line.back() == ' ')) line.pop_back();
    if (!line.empty() && line.find("At ") != 0 && line.find("+ ") != 0 && line.find("    +") != 0 && line.find("CategoryInfo") == std::string::npos && line.find("FullyQualifiedErrorId") == std::string::npos) last = line;
  }
  return Wide(last);
}
std::wstring FriendlyError(const std::wstring& raw) {
  if (raw.find(L"still running") != std::wstring::npos) return T(L"AC EVO läuft noch. Bitte das Spiel beenden und es dann noch einmal versuchen.", L"AC EVO is still running. Please close the game and try again.");
  if (raw.find(L"another version.dll") != std::wstring::npos) return T(L"Im Spielordner liegt schon eine andere version.dll (eine andere Mod). CorsaPlay ersetzt sie nicht.", L"There is already another version.dll in the game folder (another mod). CorsaPlay will not replace it.");
  if (raw.find(L"not found") != std::wstring::npos) return T(L"AC EVO wurde nicht gefunden. Ist das Spiel über Steam installiert?", L"AC EVO was not found. Is the game installed through Steam?");
  if (raw.find(L"not built") != std::wstring::npos) return T(L"Die Spieldatei version.dll fehlt im CorsaPlay-Ordner. Bitte CorsaPlay neu installieren.", L"version.dll is missing from the CorsaPlay folder. Please reinstall CorsaPlay.");
  return raw.empty() ? std::wstring(T(L"Unbekannter Fehler.", L"Unknown error.")) : raw;
}

void RunScript(bool uninstall) {
  if (g.install) return;
  if (GameRunning()) {
    MessageBoxW(g.ui && IsWindowVisible(g.ui) ? g.ui : nullptr, T(L"Bitte AC EVO zuerst beenden. Solange das Spiel läuft, ist der Spielordner gesperrt.", L"Please close AC EVO first. The game folder is locked while the game runs."), L"CorsaPlay", MB_ICONINFORMATION | MB_OK);
    return;
  }
  const fs::path ps = g.root / "tools" / "install-test.ps1";
  std::error_code ec;
  fs::create_directories(g.dataDir, ec);
  SECURITY_ATTRIBUTES sa{ sizeof(sa), nullptr, TRUE };
  HANDLE out = CreateFileW(g.installLog.c_str(), GENERIC_WRITE, FILE_SHARE_READ | FILE_SHARE_WRITE, &sa, CREATE_ALWAYS, FILE_ATTRIBUTE_NORMAL, nullptr);
  STARTUPINFOW si{ sizeof(si) };
  si.dwFlags = STARTF_USESTDHANDLES;
  si.hStdOutput = out; si.hStdError = out; si.hStdInput = nullptr;
  std::wstring cmd = L"powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File \"" + ps.wstring() + L"\"" + (uninstall ? L" -Uninstall" : L"");
  PROCESS_INFORMATION pi{};
  const BOOL ok = CreateProcessW(nullptr, cmd.data(), nullptr, nullptr, TRUE, CREATE_NO_WINDOW, nullptr, g.root.c_str(), &si, &pi);
  if (out != INVALID_HANDLE_VALUE) CloseHandle(out);
  if (!ok) { MessageBoxW(nullptr, T(L"PowerShell ließ sich nicht starten.", L"Could not start PowerShell."), L"CorsaPlay", MB_ICONERROR | MB_OK); return; }
  CloseHandle(pi.hThread);
  g.install = pi.hProcess;
  g.uninstalling = uninstall;
  SetTimer(g.wnd, kTimer, 500, nullptr); // schneller nachsehen, solange es laeuft
  UpdateTip();
}

void InstallDone() {
  DWORD code = 1; GetExitCodeProcess(g.install, &code);
  CloseHandle(g.install); g.install = nullptr;
  SetTimer(g.wnd, kTimer, 2000, nullptr);
  RefreshInstalled();
  UpdateTip();
  HWND owner = g.ui && IsWindowVisible(g.ui) ? g.ui : nullptr;
  if (code == 0) {
    if (g.uninstalling) MessageBoxW(owner, T(L"CorsaPlay ist aus dem Spiel entfernt.\nDeine Einstellungen bleiben erhalten.", L"CorsaPlay has been removed from the game.\nYour settings are kept."), L"CorsaPlay", MB_ICONINFORMATION | MB_OK);
    else MessageBoxW(owner, T(L"CorsaPlay ist im Spiel eingebunden.\n\nStarte jetzt AC EVO und wähle im Auto das Display mit CorsaPlay.", L"CorsaPlay is installed into the game.\n\nStart AC EVO now and pick the CorsaPlay display in the car."), L"CorsaPlay", MB_ICONINFORMATION | MB_OK);
    return;
  }
  const std::wstring msg = std::wstring(g.uninstalling ? T(L"Entfernen hat nicht geklappt:", L"Removing did not work:") : T(L"Einbinden hat nicht geklappt:", L"Installing did not work:")) + L"\n\n" + FriendlyError(LastLogLine()) +
    T(L"\n\nProtokoll öffnen?", L"\n\nOpen the log?");
  if (MessageBoxW(owner, msg.c_str(), L"CorsaPlay", MB_ICONWARNING | MB_YESNO) == IDYES) ShellExecuteW(nullptr, L"open", g.installLog.c_str(), nullptr, nullptr, SW_SHOWNORMAL);
}

void AskUninstall() {
  if (MessageBoxW(g.ui && IsWindowVisible(g.ui) ? g.ui : nullptr, T(L"CorsaPlay aus AC EVO entfernen?\n\nDas Spiel läuft danach wieder ganz ohne CorsaPlay. Deine Einstellungen bleiben erhalten, du kannst es jederzeit wieder einbinden.",
                                                                    L"Remove CorsaPlay from AC EVO?\n\nThe game then runs without CorsaPlay again. Your settings are kept and you can install it again at any time."),
                  L"CorsaPlay", MB_ICONQUESTION | MB_YESNO | MB_DEFBUTTON2) == IDYES) RunScript(true);
}

// ------------------------------------------------------------------ Zeitgeber
void Tick() {
  // nicht erneut betreten: der Zeitgeber laeuft auch in Menue- und Meldungsschleifen, die Tick selbst oeffnet
  static bool busy = false;
  if (busy) return;
  struct Busy { Busy() { busy = true; } ~Busy() { busy = false; } } guard;
  g.en = ReadEnglish();
  { const bool was = g.gameRunning; g.gameRunning = GameRunning();
    // Spiel neu gestartet: frueheres "startet nicht" vergessen (sonst blieb der Server nach drei Fehlstarts fuer immer aus)
    if (g.gameRunning && !was) g.quickFails = 0; }
  // vom Spiel gestartet: nach dem Spiel ganz beenden (nicht, solange das Fenster offen ist oder von Hand gestartet)
  if (g.gameRunning) g.sawGame = true;
  if (g.byGame && !g.gameRunning && !g.manual && !g.install && !(g.ui && IsWindowVisible(g.ui)) && !(g.st.ok && g.st.previews > 0) &&
      (g.sawGame || GetTickCount64() - g.launchedAt > 120000)) {
    DestroyWindow(g.wnd);
    return;
  }
  if (g.install && WaitForSingleObject(g.install, 0) == WAIT_OBJECT_0) InstallDone();
  if (GetTickCount64() - g.installedAt > 10000) RefreshInstalled();
  // Server beendet (Absturz)?
  if (g.proc && WaitForSingleObject(g.proc, 0) == WAIT_OBJECT_0) {
    CloseHandle(g.proc); g.proc = nullptr; g.st = {};
    const bool quick = GetTickCount64() - g.startedAt < 15000;
    g.quickFails = quick ? g.quickFails + 1 : 0;
    if (g.quickFails >= 3) {
      Balloon(T(L"CorsaPlay-Server startet nicht", L"CorsaPlay server does not start"), T(L"Klicken, um das Protokoll zu öffnen.", L"Click to open the log."), true);
      UpdateTip();
      return;
    }
    StartServer(g.manual);
    return;
  }
  // laeuft der Server laenger als 15 s, waren fruehere Fehlstarts voruebergehend
  if (g.proc && g.quickFails && GetTickCount64() - g.startedAt > 15000) g.quickFails = 0;
  if (g.quickFails < 3) {
    const bool want = !g.withGame || g.gameRunning || g.manual;
    if (want && !g.proc) {
      if (PortBusy()) { if (!g.foreign) { g.foreign = true; UpdateTip(); } }
      else StartServer(g.manual);
    }
    else if (!want && g.proc) StopServer();
    else if (g.foreign && !PortBusy()) { g.foreign = false; UpdateTip(); }
  }
  // Zustand vom Server: Spiel verbunden, Displays, Update
  const int before = g.st.ok ? g.st.displays : -1;
  if (g.proc || g.foreign) g.st = FetchStatus(); else g.st = {};
  if (g.st.ok && before == 0 && g.st.displays > 0) Balloon(L"CorsaPlay", T(L"Display im Auto verbunden.", L"Display in the car connected."));
  static std::wstring last;
  const Headline h = Head();
  const std::wstring key = h.title + h.sub + std::to_wstring(g.st.displays) + Wide(g.st.upd) + (g.installed ? L"1" : L"0") + (g.gameRunning ? L"1" : L"0");
  if (key != last) { last = key; UpdateTip(); }
}

void Open(const std::wstring& what) { ShellExecuteW(nullptr, L"open", what.c_str(), nullptr, nullptr, SW_SHOWNORMAL); }
std::wstring Url(const wchar_t* page) { return L"http://127.0.0.1:" + std::to_wstring(kPort) + L"/" + page; }

void ShowUi();

void Command(UINT cmd) {
  switch (cmd) {
    case ID_OPEN: ShowUi(); break;
    case ID_PREVIEW: g.manual = true; if (!g.proc && !g.foreign) StartServer(true); Open(Url(L"preview.html")); break; // von Hand geoeffnet: nach dem Spiel weiterlaufen
    case ID_SETUP: g.manual = true; if (!g.proc && !g.foreign) StartServer(true); Open(Url(L"setup.html")); break;
    case ID_LOG: Open(g.log.wstring()); break;
    case ID_FOLDER: Open(g.root.wstring()); break;
    case ID_INSTALL: RunScript(false); break;
    case ID_UNINSTALL: AskUninstall(); break;
    case ID_AUTOSTART: SetAutostart(!AutostartOn()); UpdateTip(); break;
    case ID_WITHGAME: g.withGame = !g.withGame; SaveIni(); Tick(); UpdateTip(); break;
    case ID_STARTGAME: g.startWithGame = !g.startWithGame; SaveIni(); UpdateTip(); break;
    case ID_START: g.quickFails = 0; StartServer(true); break;
    case ID_RESTART: RestartServer(); break;
    case ID_HEAD: if (g.quickFails >= 3) Open(g.log.wstring()); break;
    case ID_UPDATE: Open(L"https://github.com/Ku3rb1s/CorsaPlay/releases/latest"); break;
    case ID_QUIT: DestroyWindow(g.wnd); break;
  }
}

void ShowMenu() {
  HMENU m = CreatePopupMenu();
  AppendMenuW(m, MF_STRING, ID_OPEN, T(L"CorsaPlay öffnen", L"Open CorsaPlay"));
  SetMenuDefaultItem(m, ID_OPEN, FALSE);
  AppendMenuW(m, MF_STRING | MF_GRAYED, ID_STATUS, StatusText().c_str());
  AppendMenuW(m, MF_SEPARATOR, 0, nullptr);
  AppendMenuW(m, MF_STRING, ID_PREVIEW, T(L"Vorschau öffnen", L"Open preview"));
  AppendMenuW(m, MF_STRING, ID_SETUP, T(L"Einrichtung (Display-Bereich)", L"Setup (display area)"));
  AppendMenuW(m, MF_STRING, ID_LOG, T(L"Protokoll öffnen", L"Open log"));
  AppendMenuW(m, MF_STRING, ID_FOLDER, T(L"CorsaPlay-Ordner öffnen", L"Open CorsaPlay folder"));
  AppendMenuW(m, MF_SEPARATOR, 0, nullptr);
  if (g.installed) AppendMenuW(m, MF_STRING | (g.install ? MF_GRAYED : 0), ID_UNINSTALL, T(L"Aus dem Spiel entfernen …", L"Remove from the game …"));
  else AppendMenuW(m, MF_STRING | (g.install ? MF_GRAYED : 0), ID_INSTALL, T(L"Ins Spiel einbinden …", L"Install into the game …"));
  AppendMenuW(m, MF_STRING | (g.startWithGame ? MF_CHECKED : 0), ID_STARTGAME, T(L"Mit AC EVO starten", L"Start with AC EVO"));
  AppendMenuW(m, MF_STRING | (AutostartOn() ? MF_CHECKED : 0), ID_AUTOSTART, T(L"Mit Windows starten", L"Start with Windows"));
  AppendMenuW(m, MF_STRING | (g.withGame ? MF_CHECKED : 0), ID_WITHGAME, T(L"Server nur, wenn AC EVO läuft", L"Run server only while AC EVO runs"));
  AppendMenuW(m, MF_SEPARATOR, 0, nullptr);
  if (!g.proc && !g.foreign) AppendMenuW(m, MF_STRING, ID_START, T(L"Server jetzt starten", L"Start server now"));
  else AppendMenuW(m, MF_STRING | (g.proc ? 0 : MF_GRAYED), ID_RESTART, T(L"Server neu starten", L"Restart server"));
  AppendMenuW(m, MF_STRING, ID_QUIT, T(L"Beenden", L"Quit"));
  POINT pt; GetCursorPos(&pt);
  SetForegroundWindow(g.wnd);
  const UINT cmd = TrackPopupMenu(m, TPM_RETURNCMD | TPM_RIGHTBUTTON | TPM_NONOTIFY, pt.x, pt.y, 0, g.wnd, nullptr);
  PostMessageW(g.wnd, WM_NULL, 0, 0);
  DestroyMenu(m);
  Command(cmd);
}

// ------------------------------------------------------------------ CorsaPlay-Fenster (dunkel wie die App, GDI+ geglaettet)
constexpr int kW = 440; // Breite in logischen Pixeln
float S() { return g.ui ? GetDpiForWindow(g.ui) / 96.0f : 1.0f; }

gp::Color Mix(gp::Color a, gp::Color b, float t) {
  return gp::Color(255, static_cast<BYTE>(a.GetR() + (b.GetR() - a.GetR()) * t), static_cast<BYTE>(a.GetG() + (b.GetG() - a.GetG()) * t), static_cast<BYTE>(a.GetB() + (b.GetB() - a.GetB()) * t));
}
const gp::Color kBg(255, 22, 22, 24), kCard(255, 40, 40, 43), kCardHi(255, 54, 54, 58), kSep(255, 58, 58, 62), kText(255, 255, 255, 255), kSub(255, 160, 160, 166);

void RoundRect(gp::Graphics& gr, const gp::Color& c, float x, float y, float w, float h, float r) {
  gp::GraphicsPath p;
  r = std::min(r, std::min(w, h) / 2);
  p.AddArc(x, y, 2 * r, 2 * r, 180, 90); p.AddArc(x + w - 2 * r, y, 2 * r, 2 * r, 270, 90);
  p.AddArc(x + w - 2 * r, y + h - 2 * r, 2 * r, 2 * r, 0, 90); p.AddArc(x, y + h - 2 * r, 2 * r, 2 * r, 90, 90);
  p.CloseFigure();
  gp::SolidBrush b(c);
  gr.FillPath(&b, &p);
}
void Text(gp::Graphics& gr, const std::wstring& t, float x, float y, float w, float h, float px, const gp::Color& c, bool bold = false, int align = 0) {
  gp::FontFamily fam(bold ? L"Segoe UI Semibold" : L"Segoe UI");
  gp::Font f(&fam, px, gp::FontStyleRegular, gp::UnitPixel);
  gp::StringFormat fmt;
  fmt.SetAlignment(align < 0 ? gp::StringAlignmentNear : align > 0 ? gp::StringAlignmentFar : gp::StringAlignmentNear);
  if (align == 2) fmt.SetAlignment(gp::StringAlignmentCenter);
  fmt.SetLineAlignment(gp::StringAlignmentCenter);
  fmt.SetTrimming(gp::StringTrimmingEllipsisCharacter);
  fmt.SetFormatFlags(gp::StringFormatFlagsNoWrap);
  gp::SolidBrush b(c);
  gr.DrawString(t.c_str(), -1, &f, gp::RectF(x, y, w, h), &fmt, &b);
}
void AddHit(float x, float y, float w, float h, UINT id) { g.hits.push_back({ { static_cast<LONG>(x), static_cast<LONG>(y), static_cast<LONG>(x + w), static_cast<LONG>(y + h) }, id }); }

// Zeichnet das ganze Fenster und liefert die Hoehe (logisch); paint = false misst nur
float Layout(gp::Graphics* gr, float s, HDC dc) {
  g.hits.clear();
  const float W = kW * s, P = 20 * s, CW = W - 2 * P;
  float y = 18 * s;
  // Kopf: Symbol, Name, Version
  const float is = 44 * s;
  if (dc && g.iconBig) DrawIconEx(dc, static_cast<int>(P), static_cast<int>(y), g.iconBig, static_cast<int>(is), static_cast<int>(is), 0, nullptr, DI_NORMAL);
  if (gr) {
    Text(*gr, L"CorsaPlay", P + is + 12 * s, y, CW - is, 26 * s, 21 * s, kText, true);
    Text(*gr, (std::wstring(T(L"Version ", L"Version ")) + Wide(g.version)), P + is + 12 * s, y + 25 * s, CW - is, 20 * s, 13 * s, kSub);
  }
  y += is + 16 * s;
  // Zustand: grosse Karte mit Punkt
  const Headline h = Head();
  const float hh = 70 * s;
  if (gr) {
    RoundRect(*gr, g.hover == ID_HEAD && g.quickFails >= 3 ? kCardHi : kCard, P, y, CW, hh, 14 * s);
    gp::SolidBrush dot(h.col);
    gr->FillEllipse(&dot, P + 18 * s, y + hh / 2 - 7 * s, 14 * s, 14 * s);
    gp::SolidBrush halo(gp::Color(60, h.col.GetR(), h.col.GetG(), h.col.GetB()));
    gr->FillEllipse(&halo, P + 13 * s, y + hh / 2 - 12 * s, 24 * s, 24 * s);
    Text(*gr, h.title, P + 46 * s, y + 12 * s, CW - 60 * s, 26 * s, 17 * s, kText, true);
    Text(*gr, h.sub, P + 46 * s, y + 36 * s, CW - 60 * s, 22 * s, 13 * s, kSub);
  }
  AddHit(P, y, CW, hh, ID_HEAD);
  y += hh + 12 * s;
  // Pruefliste
  struct Row { std::wstring l, v; gp::Color c; UINT act; std::wstring actT; };
  std::vector<Row> rows;
  rows.push_back({ L"AC EVO", g.gameRunning ? T(L"läuft", L"running") : T(L"nicht gestartet", L"not running"), g.gameRunning ? kGreen : kSub, 0, L"" });
  if (g.game.empty()) rows.push_back({ T(L"Im Spiel eingebunden", L"Installed into the game"), T(L"Spiel nicht gefunden", L"game not found"), kOrange, 0, L"" });
  else if (g.install) rows.push_back({ T(L"Im Spiel eingebunden", L"Installed into the game"), T(L"läuft …", L"working …"), kBlue, 0, L"" });
  else if (g.installed) rows.push_back({ T(L"Im Spiel eingebunden", L"Installed into the game"), T(L"ja", L"yes"), kGreen, 0, L"" });
  else rows.push_back({ T(L"Im Spiel eingebunden", L"Installed into the game"), T(L"nein", L"no"), kOrange, ID_INSTALL, T(L"Einbinden", L"Install") });
  const bool srv = (g.proc || g.foreign) && g.st.ok;
  rows.push_back({ T(L"Displays im Auto", L"Displays in the car"), !srv ? std::wstring(L"–") : g.st.displays > 0 ? Displays(g.st.displays) : std::wstring(T(L"keins verbunden", L"none connected")),
                   srv && g.st.displays > 0 ? kGreen : kSub, 0, L"" });
  if (srv && (g.st.upd == "available" || g.st.upd == "ready" || g.st.upd == "downloading"))
    rows.push_back({ L"Update", Wide(g.st.latest) + T(L" verfügbar", L" available"), kBlue, ID_UPDATE, T(L"Ansehen", L"View") });
  else
    rows.push_back({ L"Update", srv && g.st.upd == "current" ? T(L"aktuell", L"up to date") : L"–", srv && g.st.upd == "current" ? kGreen : kSub, 0, L"" });
  const float rh = 44 * s, lh = rh * rows.size();
  if (gr) RoundRect(*gr, kCard, P, y, CW, lh, 14 * s);
  for (size_t i = 0; i < rows.size(); i++) {
    const float ry = y + i * rh;
    const Row& r = rows[i];
    if (gr) {
      if (i) { gp::SolidBrush sb(kSep); gr->FillRectangle(&sb, P + 16 * s, ry, CW - 32 * s, std::max(1.0f, s)); }
      Text(*gr, r.l, P + 16 * s, ry, CW * 0.5f, rh, 14 * s, kText);
    }
    float vr = P + CW - 16 * s;
    if (r.act) {
      const float bw = 88 * s, bh = 28 * s, bx = vr - bw, by = ry + (rh - bh) / 2;
      if (gr) { RoundRect(*gr, g.hover == r.act ? Mix(kBlue, kText, 0.15f) : kBlue, bx, by, bw, bh, bh / 2); Text(*gr, r.actT, bx, by, bw, bh, 13 * s, kText, true, 2); }
      AddHit(bx, by, bw, bh, r.act);
      vr = bx - 10 * s;
    }
    if (gr) Text(*gr, r.v, P + CW * 0.42f, ry, vr - (P + CW * 0.42f), rh, 14 * s, r.c, true, 1);
  }
  y += lh + 12 * s;
  // Tasten 2x2
  const bool running = g.proc || g.foreign;
  struct Btn { UINT id; std::wstring t; bool primary; };
  Btn btns[4] = { { ID_PREVIEW, T(L"Vorschau", L"Preview"), true }, { ID_SETUP, T(L"Display einrichten", L"Set up display"), false },
                  { running ? ID_RESTART : ID_START, running ? T(L"Server neu starten", L"Restart server") : T(L"Server starten", L"Start server"), false },
                  { ID_LOG, T(L"Protokoll", L"Log"), false } };
  const float bg = 10 * s, bw = (CW - bg) / 2, bh = 46 * s;
  for (int i = 0; i < 4; i++) {
    const float bx = P + (i % 2) * (bw + bg), by = y + (i / 2) * (bh + bg);
    const bool hov = g.hover == btns[i].id, dis = btns[i].id == ID_RESTART && !g.proc;
    if (gr) {
      gp::Color c = btns[i].primary ? kBlue : kCard;
      if (hov && !dis) c = btns[i].primary ? Mix(kBlue, kText, 0.15f) : kCardHi;
      if (g.down == btns[i].id && hov) c = Mix(c, kBg, 0.25f);
      RoundRect(*gr, c, bx, by, bw, bh, 12 * s);
      Text(*gr, btns[i].t, bx, by, bw, bh, 14 * s, dis ? kSub : kText, true, 2);
    }
    if (!dis) AddHit(bx, by, bw, bh, btns[i].id);
  }
  y += 2 * bh + bg + 12 * s;
  // Schalter
  struct Tg { UINT id; std::wstring t, sub; bool on; };
  Tg tg[3] = { { ID_STARTGAME, T(L"Mit AC EVO starten", L"Start with AC EVO"), T(L"Startet mit dem Spiel und beendet sich danach.", L"Starts with the game and quits afterwards."), g.startWithGame },
               { ID_AUTOSTART, T(L"Mit Windows starten", L"Start with Windows"), T(L"CorsaPlay ist nach dem Anmelden bereit.", L"CorsaPlay is ready after you sign in."), AutostartOn() },
               { ID_WITHGAME, T(L"Nur wenn AC EVO läuft", L"Only while AC EVO runs"), T(L"Server startet und stoppt mit dem Spiel.", L"Server starts and stops with the game."), g.withGame } };
  const float th = 56 * s;
  if (gr) RoundRect(*gr, kCard, P, y, CW, 3 * th, 14 * s);
  for (int i = 0; i < 3; i++) {
    const float ty = y + i * th;
    if (gr) {
      if (i) { gp::SolidBrush sb(kSep); gr->FillRectangle(&sb, P + 16 * s, ty, CW - 32 * s, std::max(1.0f, s)); }
      Text(*gr, tg[i].t, P + 16 * s, ty + 8 * s, CW - 90 * s, 22 * s, 14 * s, kText);
      Text(*gr, tg[i].sub, P + 16 * s, ty + 29 * s, CW - 90 * s, 18 * s, 12 * s, kSub);
      const float sw = 46 * s, sh = 28 * s, sx = P + CW - 16 * s - sw, sy = ty + (th - sh) / 2;
      RoundRect(*gr, tg[i].on ? kGreen : (g.hover == tg[i].id ? Mix(kSep, kText, 0.12f) : kSep), sx, sy, sw, sh, sh / 2);
      gp::SolidBrush knob(kText);
      gr->FillEllipse(&knob, tg[i].on ? sx + sw - sh + 2 * s : sx + 2 * s, sy + 2 * s, sh - 4 * s, sh - 4 * s);
    }
    AddHit(P, ty, CW, th, tg[i].id);
  }
  y += 3 * th + 14 * s;
  // Fusszeile: Ordner, Entfernen, Beenden
  struct Lk { UINT id; std::wstring t; };
  std::vector<Lk> links{ { ID_FOLDER, T(L"Ordner öffnen", L"Open folder") } };
  if (g.installed && !g.install) links.push_back({ ID_UNINSTALL, T(L"Aus dem Spiel entfernen", L"Remove from game") });
  links.push_back({ ID_QUIT, T(L"CorsaPlay beenden", L"Quit CorsaPlay") });
  const float lw = CW / links.size(), fh = 30 * s;
  for (size_t i = 0; i < links.size(); i++) {
    const float lx = P + i * lw;
    if (gr) Text(*gr, links[i].t, lx, y, lw, fh, 13 * s, g.hover == links[i].id ? kText : (links[i].id == ID_QUIT || links[i].id == ID_UNINSTALL ? Mix(kRed, kSub, 0.35f) : kSub), false, 2);
    AddHit(lx, y, lw, fh, links[i].id);
  }
  y += fh + 12 * s;
  return y;
}

void Resize() {
  const float s = S();
  const float h = Layout(nullptr, s, nullptr);
  RECT r{ 0, 0, static_cast<LONG>(kW * s), static_cast<LONG>(h) };
  AdjustWindowRectExForDpi(&r, GetWindowLongW(g.ui, GWL_STYLE), FALSE, 0, GetDpiForWindow(g.ui));
  RECT cur; GetWindowRect(g.ui, &cur);
  SetWindowPos(g.ui, nullptr, 0, 0, r.right - r.left, r.bottom - r.top, SWP_NOMOVE | SWP_NOZORDER | SWP_NOACTIVATE);
}

void Paint(HWND h) {
  PAINTSTRUCT ps; HDC dc = BeginPaint(h, &ps);
  RECT rc; GetClientRect(h, &rc);
  HDC mem = CreateCompatibleDC(dc);
  HBITMAP bmp = CreateCompatibleBitmap(dc, rc.right, rc.bottom);
  HGDIOBJ old = SelectObject(mem, bmp);
  {
    gp::Graphics gr(mem);
    gr.SetSmoothingMode(gp::SmoothingModeAntiAlias);
    gr.SetTextRenderingHint(gp::TextRenderingHintClearTypeGridFit);
    gr.SetPixelOffsetMode(gp::PixelOffsetModeHalf);
    gp::SolidBrush bg(kBg);
    gr.FillRectangle(&bg, 0, 0, rc.right, rc.bottom);
    Layout(&gr, S(), nullptr);
  }
  Layout(nullptr, S(), mem); // Symbol mit Alphakanal ueber GDI
  BitBlt(dc, 0, 0, rc.right, rc.bottom, mem, 0, 0, SRCCOPY);
  SelectObject(mem, old); DeleteObject(bmp); DeleteDC(mem);
  EndPaint(h, &ps);
}

UINT HitAt(LPARAM lp) {
  const POINT pt{ GET_X_LPARAM(lp), GET_Y_LPARAM(lp) };
  for (const auto& x : g.hits) if (PtInRect(&x.r, pt)) return x.id;
  return 0;
}

LRESULT CALLBACK UiProc(HWND h, UINT msg, WPARAM wp, LPARAM lp) {
  switch (msg) {
    case WM_PAINT: Paint(h); return 0;
    case WM_ERASEBKGND: return 1;
    case WM_MOUSEMOVE: {
      const UINT id = HitAt(lp);
      if (id != g.hover) { g.hover = id; InvalidateRect(h, nullptr, FALSE); }
      TRACKMOUSEEVENT tme{ sizeof(tme), TME_LEAVE, h, 0 }; TrackMouseEvent(&tme);
      return 0;
    }
    case WM_MOUSELEAVE: if (g.hover) { g.hover = 0; InvalidateRect(h, nullptr, FALSE); } return 0;
    case WM_SETCURSOR:
      if (LOWORD(lp) == HTCLIENT && g.hover && !(g.hover == ID_HEAD && g.quickFails < 3)) { SetCursor(LoadCursorW(nullptr, IDC_HAND)); return TRUE; }
      break;
    case WM_LBUTTONDOWN: g.down = HitAt(lp); SetCapture(h); InvalidateRect(h, nullptr, FALSE); return 0;
    case WM_LBUTTONUP: {
      ReleaseCapture();
      const UINT id = HitAt(lp), was = g.down; g.down = 0;
      InvalidateRect(h, nullptr, FALSE);
      if (id && id == was) { Command(id); if (g.ui) { Resize(); InvalidateRect(g.ui, nullptr, FALSE); } }
      return 0;
    }
    case WM_KEYDOWN: if (wp == VK_ESCAPE) { ShowWindow(h, SW_HIDE); return 0; } break;
    case WM_DPICHANGED: {
      const RECT* r = reinterpret_cast<const RECT*>(lp);
      SetWindowPos(h, nullptr, r->left, r->top, r->right - r->left, r->bottom - r->top, SWP_NOZORDER | SWP_NOACTIVATE);
      Resize(); return 0;
    }
    case WM_CLOSE:
      // nur verstecken: CorsaPlay laeuft im Infobereich weiter
      ShowWindow(h, SW_HIDE);
      if (!g.hidHint) { g.hidHint = true; Balloon(L"CorsaPlay", T(L"Läuft weiter – Symbol rechts unten neben der Uhr.", L"Still running – icon next to the clock.")); }
      return 0;
    case WM_DESTROY: g.ui = nullptr; return 0;
  }
  return DefWindowProcW(h, msg, wp, lp);
}

void ShowUi() {
  if (!g.ui) {
    g.ui = CreateWindowExW(0, kWinClass, L"CorsaPlay", WS_OVERLAPPED | WS_CAPTION | WS_SYSMENU | WS_MINIMIZEBOX, CW_USEDEFAULT, CW_USEDEFAULT, 400, 600, nullptr, nullptr, g.inst, nullptr);
    BOOL dark = TRUE; DwmSetWindowAttribute(g.ui, 20 /* DWMWA_USE_IMMERSIVE_DARK_MODE */, &dark, sizeof(dark));
    COLORREF cap = RGB(22, 22, 24); DwmSetWindowAttribute(g.ui, 35 /* DWMWA_CAPTION_COLOR */, &cap, sizeof(cap));
    Resize();
    // unten rechts ueber der Uhr, wie ein Infobereich-Fenster
    RECT wa; SystemParametersInfoW(SPI_GETWORKAREA, 0, &wa, 0);
    RECT wr; GetWindowRect(g.ui, &wr);
    const int m = static_cast<int>(12 * S());
    SetWindowPos(g.ui, nullptr, wa.right - (wr.right - wr.left) - m, wa.bottom - (wr.bottom - wr.top) - m, 0, 0, SWP_NOSIZE | SWP_NOZORDER);
  }
  Tick();
  Resize();
  ShowWindow(g.ui, SW_SHOWNORMAL);
  SetForegroundWindow(g.ui);
  InvalidateRect(g.ui, nullptr, FALSE);
}

LRESULT CALLBACK WndProc(HWND h, UINT msg, WPARAM wp, LPARAM lp) {
  if (msg == g.taskbarCreated && g.taskbarCreated) { AddIcon(); UpdateTip(); return 0; } // Explorer neu gestartet
  switch (msg) {
    case WM_TRAY:
      if (lp == WM_LBUTTONUP) ShowUi();
      else if (lp == WM_RBUTTONUP) ShowMenu();
      else if (lp == NIN_BALLOONUSERCLICK) { if (g.logBalloon) Open(g.log.wstring()); else ShowUi(); }
      return 0;
    case WM_TIMER: Tick(); return 0;
    case WM_COPYDATA: // zweiter Start: Fenster zeigen
      ShowUi();
      return TRUE;
    case WM_DESTROY:
      KillTimer(h, kTimer);
      // Sperre sofort freigeben: startet das Spiel waehrend des Herunterfahrens neu, darf es einen neuen Launcher starten
      // (der wartet, bis der alte Server den Port frei gibt)
      if (g_mutex) { CloseHandle(g_mutex); g_mutex = nullptr; }
      StopServer();
      if (g.ui) DestroyWindow(g.ui);
      Shell_NotifyIconW(NIM_DELETE, &g.nid);
      PostQuitMessage(0);
      return 0;
  }
  return DefWindowProcW(h, msg, wp, lp);
}

int Fail(const wchar_t* text) {
  MessageBoxW(nullptr, text, L"CorsaPlay", MB_ICONERROR | MB_OK);
  return 1;
}

} // namespace

int WINAPI wWinMain(HINSTANCE inst, HINSTANCE, PWSTR cmdLine, int) {
  // nur einmal
  g_mutex = CreateMutexW(nullptr, TRUE, L"CorsaPlay.Launcher");
  if (GetLastError() == ERROR_ALREADY_EXISTS) {
    if (cmdLine && wcsstr(cmdLine, L"--game")) return 0; // vom Spiel gestartet, laeuft schon: still bleiben
    if (HWND other = FindWindowW(kClass, nullptr)) {
      DWORD pid = 0; GetWindowThreadProcessId(other, &pid); AllowSetForegroundWindow(pid);
      COPYDATASTRUCT cd{ 1, 0, nullptr }; SendMessageW(other, WM_COPYDATA, 0, reinterpret_cast<LPARAM>(&cd));
    }
    return 0;
  }
  g.inst = inst;
  wchar_t buf[MAX_PATH * 2];
  GetModuleFileNameW(nullptr, buf, static_cast<DWORD>(std::size(buf)));
  g.exe = buf;
  g.root = FindRoot();
  if (g.root.empty()) return Fail(L"CorsaPlay: app\\server.js nicht gefunden.\nCorsaPlay.exe muss im CorsaPlay-Ordner liegen (neben \"app\").");
  g.node = FindNode();
  if (g.node.empty()) return Fail(L"CorsaPlay: Node.js nicht gefunden.\nIm Paket liegt es unter node\\node.exe; sonst Node.js installieren.");
  g.dataDir = KnownFolder(FOLDERID_Documents) / L"CorsaPlay";
  g.log = g.dataDir / L"server.log";
  g.installLog = g.dataDir / L"install.log";
  g.ini = g.dataDir / L"launcher.ini";
  std::error_code ec;
  fs::create_directories(g.dataDir, ec);
  LoadIni();
  SaveIni(); // Pfad der exe fuer die version.dll
  g.en = ReadEnglish();
  g.version = ReadVersion();
  g.game = GameDir();
  RefreshInstalled();

  CoInitializeEx(nullptr, COINIT_APARTMENTTHREADED);
  WSADATA wsa; WSAStartup(MAKEWORD(2, 2), &wsa);
  gp::GdiplusStartupInput gsi; gp::GdiplusStartup(&g.gdiToken, &gsi, nullptr);

  // Job: Kindprozesse enden mit CorsaPlay.exe (auch bei Absturz oder Abmelden)
  g.job = CreateJobObjectW(nullptr, nullptr);
  JOBOBJECT_EXTENDED_LIMIT_INFORMATION li{};
  li.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;
  SetInformationJobObject(g.job, JobObjectExtendedLimitInformation, &li, sizeof(li));

  g.icon = static_cast<HICON>(LoadImageW(inst, MAKEINTRESOURCEW(1), IMAGE_ICON, GetSystemMetrics(SM_CXSMICON), GetSystemMetrics(SM_CYSMICON), 0));
  g.iconBig = static_cast<HICON>(LoadImageW(inst, MAKEINTRESOURCEW(1), IMAGE_ICON, 96, 96, 0));
  WNDCLASSEXW wc{ sizeof(wc) };
  wc.lpfnWndProc = WndProc; wc.hInstance = inst; wc.lpszClassName = kClass; wc.hIcon = g.icon;
  RegisterClassExW(&wc);
  WNDCLASSEXW wu{ sizeof(wu) };
  wu.lpfnWndProc = UiProc; wu.hInstance = inst; wu.lpszClassName = kWinClass; wu.hCursor = LoadCursorW(nullptr, IDC_ARROW);
  wu.hIcon = static_cast<HICON>(LoadImageW(inst, MAKEINTRESOURCEW(1), IMAGE_ICON, GetSystemMetrics(SM_CXICON), GetSystemMetrics(SM_CYICON), 0)); wu.hIconSm = g.icon;
  RegisterClassExW(&wu);
  g.wnd = CreateWindowExW(0, kClass, L"CorsaPlay", 0, 0, 0, 0, 0, nullptr, nullptr, inst, nullptr);
  g.taskbarCreated = RegisterWindowMessageW(L"TaskbarCreated");
  AddIcon();

  // erster Start: noch nicht im Spiel eingebunden?
  g.byGame = cmdLine && wcsstr(cmdLine, L"--game");
  g.launchedAt = GetTickCount64();
  const bool autostart = g.byGame || (cmdLine && wcsstr(cmdLine, L"--autostart"));
  if (!autostart && !g.game.empty() && !g.installed && !AskedInstall()) {
    SetAskedInstall();
    if (MessageBoxW(nullptr, T(L"CorsaPlay ist noch nicht in AC EVO eingebunden.\n\nJetzt einbinden? (AC EVO muss dafür beendet sein.)\nDas geht auch später im CorsaPlay-Fenster.",
                              L"CorsaPlay is not installed into AC EVO yet.\n\nInstall now? (AC EVO must be closed.)\nYou can also do this later in the CorsaPlay window."),
                    L"CorsaPlay", MB_ICONQUESTION | MB_YESNO) == IDYES) RunScript(false);
  }
  Tick();
  SetTimer(g.wnd, kTimer, g.install ? 500 : 2000, nullptr);
  // von Hand gestartet: Fenster zeigen; mit Windows gestartet: still im Infobereich
  if (!autostart) ShowUi();

  MSG msg;
  while (GetMessageW(&msg, nullptr, 0, 0) > 0) { TranslateMessage(&msg); DispatchMessageW(&msg); }
  CloseHandle(g.job);
  gp::GdiplusShutdown(g.gdiToken);
  WSACleanup();
  CoUninitialize();
  if (g_mutex) { CloseHandle(g_mutex); g_mutex = nullptr; } // nicht doppelt schliessen (WM_DESTROY gibt sie meist schon frei)
  return 0;
}
