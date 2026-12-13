#pragma once
#include <windows.h>

// Import-Tabelle (IAT) eines geladenen Moduls: Eintrag einer importierten Funktion finden und umbiegen.
// Funktioniert ohne Spiel-Offsets: nur Name der DLL und Name des Symbols.
namespace corsaplay {
// Zeiger auf den IAT-Eintrag (oder nullptr). Sucht nach dem Namen in der Original-Thunk-Liste.
void** FindIatSlot(HMODULE module, const char* dllName, const char* symbol);
// Eintrag auf hook setzen; liefert den alten Wert (nullptr, wenn nicht gefunden)
void* PatchIat(HMODULE module, const char* dllName, const char* symbol, void* hook);
}
