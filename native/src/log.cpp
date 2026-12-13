#include "log.h"

#include <windows.h>
#include <shlobj.h>

#include <cstdarg>
#include <cstdio>
#include <mutex>

namespace corsaplay {
namespace {
std::mutex g_mutex;
FILE* g_file = nullptr;
}

std::wstring DataDir()
{
    std::wstring dir;
    // Fuer Tests: anderer Ordner
    const wchar_t* over = _wgetenv(L"CORSAPLAY_DATA_DIR");
    if (over && *over) {
        CreateDirectoryW(over, nullptr);
        return over;
    }
    PWSTR docs = nullptr;
    if (SUCCEEDED(SHGetKnownFolderPath(FOLDERID_Documents, 0, nullptr, &docs))) {
        dir = docs;
        CoTaskMemFree(docs);
    } else {
        wchar_t buf[MAX_PATH] = {};
        GetTempPathW(MAX_PATH, buf);
        dir = buf;
    }
    dir += L"\\CorsaPlay";
    CreateDirectoryW(dir.c_str(), nullptr);
    return dir;
}

void LogInit()
{
    std::lock_guard lock(g_mutex);
    if (g_file) return;
    const std::wstring dir = DataDir();
    const std::wstring path = dir + L"\\native.log";
    MoveFileExW(path.c_str(), (dir + L"\\native.prev.log").c_str(), MOVEFILE_REPLACE_EXISTING);
    g_file = _wfsopen(path.c_str(), L"w", _SH_DENYWR);
}

void Log(const char* fmt, ...)
{
    char line[2048];
    SYSTEMTIME t;
    GetLocalTime(&t);
    int n = snprintf(line, sizeof line, "%02d:%02d:%02d.%03d [%5lu] ", t.wHour, t.wMinute, t.wSecond, t.wMilliseconds,
                     GetCurrentThreadId());
    va_list args;
    va_start(args, fmt);
    vsnprintf(line + n, sizeof line - n, fmt, args);
    va_end(args);

    std::lock_guard lock(g_mutex);
    if (!g_file) return;
    fputs(line, g_file);
    fputc('\n', g_file);
    fflush(g_file);
}
}
