#include "config.h"

#include "log.h"

#include <windows.h>

#include <algorithm>
#include <fstream>
#include <sstream>

namespace corsaplay {
namespace {
Config g_config;

std::string Trim(std::string s)
{
    const char* ws = " \t\r\n";
    s.erase(0, s.find_first_not_of(ws));
    s.erase(s.find_last_not_of(ws) + 1);
    return s;
}
}

const Config& GetConfig() { return g_config; }

void LoadConfig()
{
    const std::wstring path = DataDir() + L"\\native.ini";
    std::ifstream in(path);
    if (!in) {
        std::ofstream out(path);
        out << "# CorsaPlay native layer\n"
               "# deliver: pump (sicher, im Thread der Seite) oder direct (aus dem Lese-Thread)\n"
               "deliver=pump\n"
               "# open: sync (in OnCreateWebSocket) oder async (aus dem Lese-Thread)\n"
               "open=sync\n"
               "# Hosts, deren WebSockets die Bruecke uebernimmt (Komma-getrennt)\n"
               "hosts=127.0.0.1,localhost\n"
               "connect_timeout_ms=1500\n"
               "# resources: off | log | dump | inject (Skript in die Display-Seiten des Spiels)\n"
               "resources=inject\n"
               "# car_light: Ambientebeleuchtung im Auto aus der Ambiente-App (WebSocket-Adresse) oder off\n"
               "car_light=ws://127.0.0.1:47811/carlight\n";
        Log("[config] native.ini angelegt (Standardwerte)");
        return;
    }
    std::string line;
    while (std::getline(in, line)) {
        line = Trim(line);
        if (line.empty() || line[0] == '#') continue;
        const auto eq = line.find('=');
        if (eq == std::string::npos) continue;
        const std::string key = Trim(line.substr(0, eq)), value = Trim(line.substr(eq + 1));
        if (key == "deliver" && (value == "pump" || value == "direct")) g_config.deliver = value;
        else if (key == "open" && (value == "sync" || value == "async")) g_config.open = value;
        else if (key == "resources" && (value == "off" || value == "log" || value == "dump" || value == "inject"))
            g_config.resources = value;
        else if (key == "car_light") g_config.carLightUrl = value;
        else if (key == "connect_timeout_ms") g_config.connectTimeoutMs = std::max(100, atoi(value.c_str()));
        else if (key == "hosts") {
            g_config.hosts.clear();
            std::stringstream ss(value);
            std::string h;
            while (std::getline(ss, h, ',')) {
                h = Trim(h);
                if (!h.empty()) g_config.hosts.push_back(h);
            }
        }
    }
    Log("[config] deliver=%s open=%s hosts=%zu timeout=%dms resources=%s", g_config.deliver.c_str(), g_config.open.c_str(),
        g_config.hosts.size(), g_config.connectTimeoutMs, g_config.resources.c_str());
}
}
