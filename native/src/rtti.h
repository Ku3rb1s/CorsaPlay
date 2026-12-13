#pragma once
#include <windows.h>

// vtables ueber MSVC-RTTI finden: nur der Klassenname wird gebraucht, keine Spiel-Offsets.
// Funktioniert auf dem laufenden Spiel und auf einer mit LoadLibraryEx(DONT_RESOLVE_DLL_REFERENCES) geladenen exe.
namespace corsaplay {
// vtable der Klasse mangledName (z. B. ".?AVUiResourceHandler@@") fuer den Basis-Teil an Offset colOffset (meist 0).
void** FindVtableByRtti(HMODULE module, const char* mangledName, DWORD colOffset = 0);
// Liegt der Zeiger in einem ausfuehrbaren Abschnitt des Moduls?
bool IsCodePointer(HMODULE module, const void* p);
// vtable-Eintrag umbiegen; liefert den alten Wert
void* PatchVtableSlot(void** vtable, int slot, void* hook);
}
