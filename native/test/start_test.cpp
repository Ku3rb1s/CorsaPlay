// Test: startet CorsaPlay.exe so, wie es die version.dll beim Spielstart tut
#include "../src/launcher_start.h"
#include "../src/log.h"
int main() { corsaplay::LogInit(); corsaplay::StartLauncherWithGame(); return 0; }
