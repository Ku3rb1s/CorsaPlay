#include "launcher_start.h"

#include "log.h"

#include <windows.h>

#include <string>

namespace corsaplay {
namespace {
bool FileExists(const std::wstring& p)
{
    const DWORD a = GetFileAttributesW(p.c_str());
    return a != INVALID_FILE_ATTRIBUTES && !(a & FILE_ATTRIBUTE_DIRECTORY);
}

std::wstring FindLauncher(const std::wstring& ini)
{
    wchar_t buf[MAX_PATH * 2] = {};
    GetPrivateProfileStringW(L"launcher", L"exe", L"", buf, static_cast<DWORD>(std::size(buf)), ini.c_str());
    if (buf[0] && FileExists(buf)) return buf;
    // Installationsordner aus dem Setup (Inno Setup, Benutzerinstallation)
    DWORD n = sizeof(buf);
    if (RegGetValueW(HKEY_CURRENT_USER, L"Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\{6B0F3C2A-4E7D-4C1B-9B52-C0A5A9E1D7F3}_is1",
                     L"InstallLocation", RRF_RT_REG_SZ, nullptr, buf, &n) == ERROR_SUCCESS) {
        std::wstring p = buf;
        if (!p.empty() && p.back() != L'\\') p += L'\\';
        p += L"CorsaPlay.exe";
        if (FileExists(p)) return p;
    }
    if (GetEnvironmentVariableW(L"LOCALAPPDATA", buf, MAX_PATH)) {
        std::wstring p = std::wstring(buf) + L"\\Programs\\CorsaPlay\\CorsaPlay.exe";
        if (FileExists(p)) return p;
    }
    return L"";
}
}

void StartLauncherWithGame()
{
    const std::wstring ini = DataDir() + L"\\launcher.ini";
    if (!GetPrivateProfileIntW(L"launcher", L"startWithGame", 1, ini.c_str())) {
        Log("[start] CorsaPlay nicht mitstarten (launcher.ini startWithGame=0)");
        return;
    }
    // laeuft schon (Symbol neben der Uhr)? Dann nichts tun
    if (HANDLE m = OpenMutexW(SYNCHRONIZE, FALSE, L"CorsaPlay.Launcher")) {
        CloseHandle(m);
        Log("[start] CorsaPlay laeuft schon");
        return;
    }
    const std::wstring exe = FindLauncher(ini);
    if (exe.empty()) {
        Log("[start] CorsaPlay.exe nicht gefunden");
        return;
    }
    std::wstring cmd = L"\"" + exe + L"\" --game";
    const std::wstring dir = exe.substr(0, exe.find_last_of(L'\\'));
    STARTUPINFOW si{sizeof(si)};
    PROCESS_INFORMATION pi{};
    // nicht im Job des Spiels bleiben (Steam), sonst endet CorsaPlay nicht selbst, sondern hart mit dem Spiel
    BOOL ok = CreateProcessW(nullptr, cmd.data(), nullptr, nullptr, FALSE, CREATE_BREAKAWAY_FROM_JOB | DETACHED_PROCESS,
                             nullptr, dir.c_str(), &si, &pi);
    if (!ok) ok = CreateProcessW(nullptr, cmd.data(), nullptr, nullptr, FALSE, DETACHED_PROCESS, nullptr, dir.c_str(), &si, &pi);
    if (!ok) {
        Log("[start] CorsaPlay.exe startet nicht (Fehler %lu)", GetLastError());
        return;
    }
    CloseHandle(pi.hThread);
    CloseHandle(pi.hProcess);
    Log("[start] CorsaPlay gestartet: %ls", exe.c_str());
}
}
