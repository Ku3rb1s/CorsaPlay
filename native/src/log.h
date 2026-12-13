#pragma once
#include <string>

// Protokoll in Dokumente\CorsaPlay\native.log (die vorige Sitzung bleibt als native.prev.log)
namespace corsaplay {
std::wstring DataDir();  // Dokumente\CorsaPlay, wird angelegt
void LogInit();
void Log(const char* fmt, ...);
}
