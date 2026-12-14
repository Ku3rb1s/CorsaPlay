// CorsaPlay native layer: wird als version.dll aus dem Spielordner geladen.
#include <windows.h>

#include "car_light.h"
#include "config.h"
#include "launcher_start.h"
#include "log.h"
#include "resource_hook.h"
#include "ws_bridge.h"

namespace {
DWORD WINAPI Init(void*)
{
    corsaplay::LogInit();
    wchar_t exe[MAX_PATH] = {};
    GetModuleFileNameW(nullptr, exe, MAX_PATH);
    const wchar_t* name = wcsrchr(exe, L'\\');
    name = name ? name + 1 : exe;
    corsaplay::Log("CorsaPlay native layer (Prototyp) in %ls", name);
    // Nur im Spiel selbst arbeiten; andere Programme, die zufaellig diese version.dll laden, bleiben unberuehrt
    if (_wcsicmp(name, L"AssettoCorsaEVO.exe") != 0) {
        corsaplay::Log("nicht AC EVO: bleibt untaetig");
        return 0;
    }
    corsaplay::LoadConfig();
    corsaplay::InstallWebSocketHook();
    corsaplay::InstallResourceHook(GetModuleHandleW(nullptr));
    // erst nach den Haken: Prozessstart (Virenscanner) kann dauern, frühe Ladevorgänge des Spiels sollen nichts verpassen
    corsaplay::StartLauncherWithGame();
    corsaplay::StartCarLight();
    return 0;
}
}

BOOL APIENTRY DllMain(HMODULE module, DWORD reason, LPVOID)
{
    if (reason == DLL_PROCESS_ATTACH) {
        DisableThreadLibraryCalls(module);
        // Nichts Schweres unter der Loader-Sperre: die Arbeit macht ein eigener Thread, sobald sie frei ist.
        // Die IAT ist dann laengst gefuellt, und WebSockets entstehen erst, wenn Seiten laufen.
        if (HANDLE t = CreateThread(nullptr, 0, Init, nullptr, 0, nullptr)) CloseHandle(t);
    }
    return TRUE;
}
