// CorsaPlay.exe: Starter mit Symbol im Infobereich (neben der Uhr) statt schwarzer Konsolenfenster.
//  - startet den Server (node server.js) unsichtbar, Ausgabe nach Dokumente\CorsaPlay\server.log
//  - optional nur, solange AC EVO laeuft (wartet auf das Spiel, beendet den Server danach)
//  - Server stuerzt ab: bis zu 3 Neustarts, dann Hinweis mit Link aufs Protokoll
//  - Menue: Vorschau, Einrichtung, Protokoll, Ordner, im Spiel einbinden, mit Windows starten, neu starten, beenden
//  - erster Start ohne version.dll im Spielordner: fragt, ob CorsaPlay jetzt ins Spiel eingebunden werden soll
//  - laeuft nur einmal; ein zweiter Start meldet sich beim ersten
// Alle Kindprozesse (node und der Musik-Helfer) haengen an einem Job-Objekt: beendet sich CorsaPlay.exe, gehen sie mit.
#include <winsock2.h>
#include <ws2tcpip.h>
#include <windows.h>
#include <shellapi.h>
#include <shlobj.h>
#include <tlhelp32.h>
#include <filesystem>
#include <fstream>
#include <sstream>
#include <string>
#include <vector>

namespace fs = std::filesystem;

namespace {

constexpr int kPort = 47811;
constexpr UINT WM_TRAY = WM_APP + 1;
constexpr UINT_PTR kTimer = 1;
const wchar_t* kClass = L"CorsaPlayLauncher";
const wchar_t* kGameExe = L"AssettoCorsaEVO.exe";

enum : UINT {
  ID_STATUS = 100, ID_PREVIEW, ID_SETUP, ID_LOG, ID_FOLDER, ID_INSTALL, ID_AUTOSTART, ID_WITHGAME, ID_START, ID_RESTART, ID_QUIT
};

struct App {
  HINSTANCE inst = nullptr;
  HWND wnd = nullptr;
  HICON icon = nullptr;
  NOTIFYICONDATAW nid{};
  UINT taskbarCreated = 0;
  fs::path exe, root, node, dataDir, log, ini;
  HANDLE job = nullptr;
  HANDLE proc = nullptr;
  bool withGame = true;   // Server nur, solange AC EVO laeuft
  bool manual = false;    // von Hand gestartet: laeuft auch ohne Spiel weiter
  bool foreign = false;   // Port schon belegt (anderer CorsaPlay-Server)
  bool gameRunning = false;
  bool stopping = false;
  int quickFails = 0;
  ULONGLONG startedAt = 0;
  bool logBalloon = false; // Klick auf die Sprechblase oeffnet das Protokoll
} g;

// ------------------------------------------------------------------ Hilfen
bool English() {
  // Sprache wie die Oberflaeche: Englisch, ausser "lang": "de" in client/display-config.json
  std::ifstream f(g.root / "client" / "display-config.json");
  std::stringstream ss; ss << f.rdbuf();
  const std::string s = ss.str();
  const auto p = s.find("\"lang\"");
  return !(p != std::string::npos && s.find("\"de\"", p) < p + 20);
}
const wchar_t* T(const wchar_t* de, const wchar_t* en) { return English() ? en : de; }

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

bool PortBusy() {
  SOCKET s = socket(AF_INET, SOCK_STREAM, IPPROTO_TCP);
  if (s == INVALID_SOCKET) return false;
  sockaddr_in a{}; a.sin_family = AF_INET; a.sin_port = htons(kPort);
  inet_pton(AF_INET, "127.0.0.1", &a.sin_addr);
  const bool busy = connect(s, reinterpret_cast<sockaddr*>(&a), sizeof(a)) == 0;
  closesocket(s);
  return busy;
}

bool GameRunning() {
  HANDLE snap = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
  if (snap == INVALID_HANDLE_VALUE) return false;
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
  std::ifstream f(game / "version.dll", std::ios::binary);
  if (!f) return false;
  std::string s((std::istreambuf_iterator<char>(f)), std::istreambuf_iterator<char>());
  return s.find("CorsaPlay native layer") != std::string::npos;
}

// ------------------------------------------------------------------ Einstellungen (Dokumente\CorsaPlay\launcher.ini)
void LoadIni() { g.withGame = GetPrivateProfileIntW(L"launcher", L"withGame", 1, g.ini.c_str()) != 0; }
void SaveIni() { WritePrivateProfileStringW(L"launcher", L"withGame", g.withGame ? L"1" : L"0", g.ini.c_str()); }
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

// ------------------------------------------------------------------ Symbol im Infobereich
void Balloon(const wchar_t* title, const wchar_t* text, bool toLog = false) {
  g.logBalloon = toLog;
  g.nid.uFlags = NIF_INFO;
  wcsncpy_s(g.nid.szInfoTitle, title, _TRUNCATE);
  wcsncpy_s(g.nid.szInfo, text, _TRUNCATE);
  g.nid.dwInfoFlags = NIIF_USER | NIIF_LARGE_ICON;
  g.nid.hBalloonIcon = g.icon;
  Shell_NotifyIconW(NIM_MODIFY, &g.nid);
}

std::wstring StatusText() {
  if (g.proc) return T(L"CorsaPlay läuft", L"CorsaPlay is running");
  if (g.foreign) return T(L"CorsaPlay läuft (anderer Server)", L"CorsaPlay is running (other server)");
  if (g.withGame && !g.gameRunning) return T(L"Wartet auf AC EVO", L"Waiting for AC EVO");
  return T(L"Server gestoppt", L"Server stopped");
}

void UpdateTip() {
  g.nid.uFlags = NIF_TIP;
  wcsncpy_s(g.nid.szTip, (L"CorsaPlay – " + StatusText()).c_str(), _TRUNCATE);
  Shell_NotifyIconW(NIM_MODIFY, &g.nid);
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

void StopServer() {
  if (!g.proc) return;
  g.stopping = true;
  TerminateJobObject(g.job, 0); // node und Musik-Helfer
  WaitForSingleObject(g.proc, 3000);
  CloseHandle(g.proc);
  g.proc = nullptr;
  g.manual = false;
  g.stopping = false;
  UpdateTip();
}

void Tick() {
  g.gameRunning = GameRunning();
  // Server beendet (Absturz)?
  if (g.proc && WaitForSingleObject(g.proc, 0) == WAIT_OBJECT_0) {
    CloseHandle(g.proc); g.proc = nullptr;
    const bool quick = GetTickCount64() - g.startedAt < 15000;
    g.quickFails = quick ? g.quickFails + 1 : 0;
    if (g.quickFails >= 3) {
      Balloon(T(L"CorsaPlay-Server startet nicht", L"CorsaPlay server does not start"), T(L"Klicken, um das Protokoll zu öffnen.", L"Click to open the log."), true);
      g.withGame = g.withGame; // nichts weiter: Neustart nur noch von Hand
      UpdateTip();
      return;
    }
    StartServer(g.manual);
    return;
  }
  if (g.quickFails >= 3) return;
  const bool want = !g.withGame || g.gameRunning || g.manual;
  if (want && !g.proc) {
    if (PortBusy()) { if (!g.foreign) { g.foreign = true; UpdateTip(); } }
    else StartServer(g.manual);
  }
  else if (!want && g.proc) StopServer();
  else if (g.foreign && !PortBusy()) { g.foreign = false; UpdateTip(); }
  static std::wstring last;
  const std::wstring st = StatusText();
  if (st != last) { last = st; UpdateTip(); }
}

void RunInstall() {
  // install-test.ps1 sichtbar in einer Konsole (meldet selbst, wenn AC EVO noch laeuft)
  const fs::path ps = g.root / "tools" / "install-test.ps1";
  std::wstring args = L"/c powershell -NoProfile -ExecutionPolicy Bypass -File \"" + ps.wstring() + L"\" & pause";
  ShellExecuteW(nullptr, L"open", L"cmd.exe", args.c_str(), g.root.c_str(), SW_SHOWNORMAL);
}

void Open(const std::wstring& what) { ShellExecuteW(nullptr, L"open", what.c_str(), nullptr, nullptr, SW_SHOWNORMAL); }
std::wstring Url(const wchar_t* page) { return L"http://127.0.0.1:" + std::to_wstring(kPort) + L"/" + page; }

void ShowMenu() {
  HMENU m = CreatePopupMenu();
  AppendMenuW(m, MF_STRING | MF_GRAYED, ID_STATUS, StatusText().c_str());
  AppendMenuW(m, MF_SEPARATOR, 0, nullptr);
  AppendMenuW(m, MF_STRING, ID_PREVIEW, T(L"Vorschau öffnen", L"Open preview"));
  AppendMenuW(m, MF_STRING, ID_SETUP, T(L"Einrichtung (Display-Bereich)", L"Setup (display area)"));
  AppendMenuW(m, MF_STRING, ID_LOG, T(L"Protokoll öffnen", L"Open log"));
  AppendMenuW(m, MF_STRING, ID_FOLDER, T(L"CorsaPlay-Ordner öffnen", L"Open CorsaPlay folder"));
  AppendMenuW(m, MF_SEPARATOR, 0, nullptr);
  AppendMenuW(m, MF_STRING, ID_INSTALL, T(L"Ins Spiel einbinden …", L"Install into the game …"));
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
  switch (cmd) {
    case ID_PREVIEW: if (!g.proc && !g.foreign) StartServer(true); Open(Url(L"preview.html")); break;
    case ID_SETUP: if (!g.proc && !g.foreign) StartServer(true); Open(Url(L"setup.html")); break;
    case ID_LOG: Open(g.log.wstring()); break;
    case ID_FOLDER: Open(g.root.wstring()); break;
    case ID_INSTALL: RunInstall(); break;
    case ID_AUTOSTART: SetAutostart(!AutostartOn()); break;
    case ID_WITHGAME: g.withGame = !g.withGame; SaveIni(); Tick(); break;
    case ID_START: g.quickFails = 0; StartServer(true); break;
    case ID_RESTART: { const bool man = g.manual; StopServer(); g.quickFails = 0; StartServer(man); break; }
    case ID_QUIT: DestroyWindow(g.wnd); break;
  }
}

LRESULT CALLBACK WndProc(HWND h, UINT msg, WPARAM wp, LPARAM lp) {
  if (msg == g.taskbarCreated && g.taskbarCreated) { AddIcon(); UpdateTip(); return 0; } // Explorer neu gestartet
  switch (msg) {
    case WM_TRAY:
      if (lp == WM_RBUTTONUP || lp == WM_LBUTTONUP) ShowMenu();
      else if (lp == NIN_BALLOONUSERCLICK && g.logBalloon) Open(g.log.wstring());
      return 0;
    case WM_TIMER: Tick(); return 0;
    case WM_COPYDATA: // zweiter Start
      Balloon(L"CorsaPlay", T(L"CorsaPlay läuft schon – Symbol rechts unten neben der Uhr.", L"CorsaPlay is already running – icon next to the clock."));
      return TRUE;
    case WM_DESTROY:
      KillTimer(h, kTimer);
      StopServer();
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
  HANDLE mutex = CreateMutexW(nullptr, TRUE, L"CorsaPlay.Launcher");
  if (GetLastError() == ERROR_ALREADY_EXISTS) {
    if (HWND other = FindWindowW(kClass, nullptr)) { COPYDATASTRUCT cd{ 1, 0, nullptr }; SendMessageW(other, WM_COPYDATA, 0, reinterpret_cast<LPARAM>(&cd)); }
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
  g.ini = g.dataDir / L"launcher.ini";
  std::error_code ec;
  fs::create_directories(g.dataDir, ec);
  LoadIni();

  CoInitializeEx(nullptr, COINIT_APARTMENTTHREADED);
  WSADATA wsa; WSAStartup(MAKEWORD(2, 2), &wsa);

  // Job: Kindprozesse enden mit CorsaPlay.exe (auch bei Absturz oder Abmelden)
  g.job = CreateJobObjectW(nullptr, nullptr);
  JOBOBJECT_EXTENDED_LIMIT_INFORMATION li{};
  li.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;
  SetInformationJobObject(g.job, JobObjectExtendedLimitInformation, &li, sizeof(li));

  g.icon = static_cast<HICON>(LoadImageW(inst, MAKEINTRESOURCEW(1), IMAGE_ICON, GetSystemMetrics(SM_CXSMICON), GetSystemMetrics(SM_CYSMICON), 0));
  WNDCLASSEXW wc{ sizeof(wc) };
  wc.lpfnWndProc = WndProc; wc.hInstance = inst; wc.lpszClassName = kClass; wc.hIcon = g.icon;
  RegisterClassExW(&wc);
  g.wnd = CreateWindowExW(0, kClass, L"CorsaPlay", 0, 0, 0, 0, 0, nullptr, nullptr, inst, nullptr);
  g.taskbarCreated = RegisterWindowMessageW(L"TaskbarCreated");
  AddIcon();

  // erster Start: noch nicht im Spiel eingebunden?
  const bool autostart = cmdLine && wcsstr(cmdLine, L"--autostart");
  const fs::path game = GameDir();
  if (!autostart && !game.empty() && !Installed(game) && !AskedInstall()) {
    SetAskedInstall();
    if (MessageBoxW(nullptr, T(L"CorsaPlay ist noch nicht in AC EVO eingebunden.\n\nJetzt einbinden? (AC EVO muss dafür beendet sein.)\nSpäter geht das im Menü des Symbols neben der Uhr.",
                              L"CorsaPlay is not installed into AC EVO yet.\n\nInstall now? (AC EVO must be closed.)\nYou can also do this later from the icon next to the clock."),
                    L"CorsaPlay", MB_ICONQUESTION | MB_YESNO) == IDYES) RunInstall();
  }
  if (!autostart) {
    Balloon(L"CorsaPlay", g.withGame ? T(L"Bereit – startet automatisch mit AC EVO. Menü: Symbol neben der Uhr.", L"Ready – starts automatically with AC EVO. Menu: icon next to the clock.")
                                     : T(L"Server läuft. Menü: Symbol neben der Uhr.", L"Server is running. Menu: icon next to the clock."));
  }
  Tick();
  SetTimer(g.wnd, kTimer, 2000, nullptr);

  MSG msg;
  while (GetMessageW(&msg, nullptr, 0, 0) > 0) { TranslateMessage(&msg); DispatchMessageW(&msg); }
  CloseHandle(g.job);
  WSACleanup();
  CoUninitialize();
  if (mutex) CloseHandle(mutex);
  return 0;
}
