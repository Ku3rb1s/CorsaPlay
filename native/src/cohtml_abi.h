#pragma once
// Nachbau der cohtml-Schnittstellen fuer WebSockets (Gameface, Include/Cohtml/Socket.h), nur so weit,
// wie die vtable-Reihenfolge es verlangt. Herkunft der Reihenfolge:
//  * Signaturen: Exporte von cohtml.WindowsDesktop.dll (demangelt)
//  * Reihenfolge laut Doku (Deklaration): Send/2, Send/3, GetBufferedAmount, GetProtocol, Close, Terminate
//    bzw. OnMessage/2, OnMessage/3, OnClose, OnError, OnOpen
//  * MSVC legt Ueberladungen in umgekehrter Reihenfolge ab. Belegt in der DLL: Slot 1 von IClientSideSocket
//    ist Send/3 (springt bei OpCode Text in Slot 2 = Send/2: "cmp r9d,1; jmp [rax+10h]").
// Slot 0 ist jeweils der (skalare, loeschende) virtuelle Destruktor.

namespace cohtml_abi {
enum OpCode : int { Text = 1, Binary = 2 };

// Seite der View (gehoert cohtml) – wir rufen nur auf, nie loeschen
class ISocketListener {
public:
    virtual void Slot0_Destructor(unsigned flags) = 0;                         // 0  ~ISocketListener
    virtual void OnMessage(const char* bytes, unsigned length, OpCode op) = 0;  // 1  OnMessage/3
    virtual void OnMessageDeprecated(const char* bytes, unsigned length) = 0;   // 2  OnMessage/2
    virtual void OnClose(unsigned code, const char* reason, unsigned length) = 0;  // 3
    virtual void OnError(const char* message, unsigned length) = 0;             // 4
    virtual void OnOpen() = 0;                                                  // 5
};

// Plattform-Seite (gehoert uns): cohtml ruft diese Methoden, wenn die Seite sendet oder schliesst
class IClientSideSocket {
public:
    virtual ~IClientSideSocket() = default;                                        // 0
    virtual void Send(const char* bytes, unsigned length, OpCode op) = 0;           // 1  Send/3
    virtual void SendDeprecated(const char* bytes, unsigned length) = 0;            // 2  Send/2
    virtual unsigned GetBufferedAmount() = 0;                                       // 3
    virtual const char* GetProtocol() = 0;                                          // 4
    virtual void Close(unsigned code, const char* reason, unsigned length) = 0;     // 5
    virtual void Terminate(unsigned code, const char* reason, unsigned length) = 0; // 6
};

// cohtml::IViewListener::OnCreateWebSocket als freie Funktion (x64: this in rcx)
using OnCreateWebSocketFn = IClientSideSocket* (*)(void* viewListener, ISocketListener* listener, const char* url,
                                                    const char** protocols, unsigned protocolsCount);

inline constexpr const char* kCohtmlDll = "cohtml.WindowsDesktop.dll";
inline constexpr const char* kOnCreateWebSocket =
    "?OnCreateWebSocket@IViewListener@cohtml@@UEAAPEAVIClientSideSocket@2@PEAVISocketListener@2@PEBDPEAPEBDI@Z";
}
