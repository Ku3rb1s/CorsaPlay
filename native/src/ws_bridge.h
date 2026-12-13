#pragma once
#include "cohtml_abi.h"

// WebSocket-Bruecke: gibt Gameface-Seiten echte WebSockets zu lokalen Servern.
//  * AC EVO ueberschreibt IViewListener::OnCreateWebSocket nicht (es importiert die leere Standardfassung aus
//    cohtml, die nullptr liefert). Wir biegen genau diesen Import in der IAT des Spiels auf HookOnCreateWebSocket um.
//  * Fuer ws://127.0.0.1:... (siehe native.ini) bauen wir eine Verbindung und liefern ein eigenes IClientSideSocket.
namespace corsaplay {
// IAT des Spiels patchen. false: Import nicht gefunden (anderes Spiel/andere cohtml-Version)
bool InstallWebSocketHook();

// Der Ersatz fuer IViewListener::OnCreateWebSocket (Signatur wie die Memberfunktion, this in rcx)
cohtml_abi::IClientSideSocket* HookOnCreateWebSocket(void* viewListener, cohtml_abi::ISocketListener* listener,
                                                     const char* url, const char** protocols, unsigned protocolsCount);

// Zaehler fuer Tests und Protokoll
struct BridgeStats {
    long created, refused, open, messagesIn, messagesOut;
};
BridgeStats GetBridgeStats();
}
