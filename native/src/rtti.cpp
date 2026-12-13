#include "rtti.h"

#include <cstdint>
#include <cstring>

namespace corsaplay {
namespace {
struct Section { uint8_t* begin; uint8_t* end; DWORD flags; };

template <class F>
void ForEachSection(HMODULE module, F&& f)
{
    auto* base = reinterpret_cast<uint8_t*>(module);
    auto* dos = reinterpret_cast<IMAGE_DOS_HEADER*>(base);
    auto* nt = reinterpret_cast<IMAGE_NT_HEADERS64*>(base + dos->e_lfanew);
    auto* sec = IMAGE_FIRST_SECTION(nt);
    for (WORD i = 0; i < nt->FileHeader.NumberOfSections; ++i, ++sec) {
        const DWORD size = sec->Misc.VirtualSize ? sec->Misc.VirtualSize : sec->SizeOfRawData;
        Section s{base + sec->VirtualAddress, base + sec->VirtualAddress + size, sec->Characteristics};
        if (f(s, reinterpret_cast<const char*>(sec->Name))) return;
    }
}

uint8_t* FindBytes(uint8_t* b, uint8_t* e, const void* needle, size_t n, size_t align)
{
    for (uint8_t* p = b; p + n <= e; p += align)
        if (memcmp(p, needle, n) == 0) return p;
    return nullptr;
}

// Complete Object Locator (x64)
struct Col { DWORD signature, offset, cdOffset, typeRva, hierarchyRva, selfRva; };
}

bool IsCodePointer(HMODULE module, const void* p)
{
    bool ok = false;
    ForEachSection(module, [&](const Section& s, const char*) {
        if ((s.flags & IMAGE_SCN_MEM_EXECUTE) && p >= s.begin && p < s.end) ok = true;
        return ok;
    });
    return ok;
}

void** FindVtableByRtti(HMODULE module, const char* mangledName, DWORD colOffset)
{
    auto* base = reinterpret_cast<uint8_t*>(module);
    const size_t nameLen = strlen(mangledName) + 1;  // mit Nullbyte: nur der ganze Name passt

    // 1) TypeDescriptor: { vftable*, spare, char name[] } -> der Name steht 16 Bytes nach dem Anfang
    uint8_t* type = nullptr;
    ForEachSection(module, [&](const Section& s, const char*) {
        if (s.flags & IMAGE_SCN_MEM_EXECUTE) return false;
        for (uint8_t* p = s.begin; (p = FindBytes(p, s.end, mangledName, nameLen, 1)) != nullptr; ++p)
            if (p - s.begin >= 16 && ((p - 16 - base) % 8) == 0) { type = p - 16; return true; }
        return false;
    });
    if (!type) return nullptr;
    const DWORD typeRva = static_cast<DWORD>(type - base);

    // 2) Complete Object Locator, der auf diesen Typ zeigt und sich selbst kennt
    uint8_t* col = nullptr;
    ForEachSection(module, [&](const Section& s, const char*) {
        if (s.flags & (IMAGE_SCN_MEM_EXECUTE | IMAGE_SCN_MEM_WRITE)) return false;
        for (uint8_t* p = s.begin; p + sizeof(Col) <= s.end; p += 4) {
            const Col* c = reinterpret_cast<const Col*>(p);
            if (c->signature == 1 && c->typeRva == typeRva && c->offset == colOffset && c->selfRva == DWORD(p - base)) {
                col = p;
                return true;
            }
        }
        return false;
    });
    if (!col) return nullptr;

    // 3) Der Zeiger auf den COL steht direkt vor der vtable
    void** vtable = nullptr;
    const uint64_t colAddr = reinterpret_cast<uint64_t>(col);
    ForEachSection(module, [&](const Section& s, const char*) {
        if (s.flags & (IMAGE_SCN_MEM_EXECUTE | IMAGE_SCN_MEM_WRITE)) return false;
        if (uint8_t* p = FindBytes(s.begin, s.end, &colAddr, 8, 8)) vtable = reinterpret_cast<void**>(p + 8);
        return vtable != nullptr;
    });
    return vtable;
}

void* PatchVtableSlot(void** vtable, int slot, void* hook)
{
    DWORD old = 0;
    if (!VirtualProtect(&vtable[slot], sizeof(void*), PAGE_READWRITE, &old)) return nullptr;
    void* prev = InterlockedExchangePointer(&vtable[slot], hook);
    VirtualProtect(&vtable[slot], sizeof(void*), old, &old);
    FlushInstructionCache(GetCurrentProcess(), &vtable[slot], sizeof(void*));
    return prev;
}
}
