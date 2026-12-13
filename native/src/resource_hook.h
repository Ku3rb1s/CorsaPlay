#pragma once
#include <windows.h>

// Mitschreib-Hook auf UiResourceHandler::OnResourceRequest (cohtml::IAsyncResourceHandler, vtable-Platz 1).
// Ueber diesen Handler laedt jede UI-Seite des Spiels jede Datei (HTML, JS, Bilder, Schriften).
// Protokolliert jede neue URL; Display-Dateien werden mitgeschrieben (dump) und displays.js bekommt unser Skript (inject).
namespace corsaplay {
bool InstallResourceHook(HMODULE game);
// Fuer den Test: Hook auf eine beliebige vtable mit derselben Belegung
void* HookResourceVtable(void** vtable);
// Ergebnis-Zaehler
struct ResourceStats { long requests, unique, unreadable, wrapped, injected, passthrough; };
ResourceStats GetResourceStats();
}
