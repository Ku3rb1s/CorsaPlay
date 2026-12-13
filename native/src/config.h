#pragma once
#include <string>
#include <vector>

// Einstellungen aus Dokumente\CorsaPlay\native.ini (Zeilen "schluessel=wert", # fuer Kommentare).
// Fehlt die Datei, legt LoadConfig sie mit den Standardwerten an.
namespace corsaplay {
struct Config {
    // Wie Nachrichten aus der App in die Seite kommen:
    //  pump   – im Thread der Seite, wenn sie sendet (das Client-Skript sendet dafuer jedes Bild ein leeres "")
    //  direct – sofort aus dem Lese-Thread (schneller, aber ob cohtml das vertraegt, ist ungeprueft)
    std::string deliver = "pump";
    // Wann die Seite "open" bekommt: sync (noch in OnCreateWebSocket) oder async (aus dem Lese-Thread)
    std::string open = "sync";
    // Nur Verbindungen zu diesen Hosts uebernimmt die Bruecke, alle anderen bleiben beim Spiel (das keine kann)
    std::vector<std::string> hosts = {"127.0.0.1", "localhost"};
    int connectTimeoutMs = 1500;
    // Ressourcen-Hook: off | log (nur URLs) | dump (Display-Dateien zusaetzlich nach Dokumente\CorsaPlay\dump)
    //                  | inject (dump + unser Skript in displays.js einhaengen)
    std::string resources = "inject";
    // Ambientebeleuchtung im Auto: Farbe vom Server holen (WebSocket-Adresse) oder off
    std::string carLightUrl = "ws://127.0.0.1:47811/carlight";
};

const Config& GetConfig();
void LoadConfig();
}
