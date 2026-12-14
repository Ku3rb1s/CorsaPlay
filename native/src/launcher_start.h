#pragma once
// Startet CorsaPlay.exe (Symbol neben der Uhr, Server), wenn AC EVO startet und CorsaPlay noch nicht laeuft.
// Ein: launcher.ini [launcher] startWithGame=1 (Standard). Den Pfad schreibt CorsaPlay.exe selbst in die launcher.ini;
// sonst der Installationsordner aus der Windows-Programmliste oder %LOCALAPPDATA%\Programs\CorsaPlay.
namespace corsaplay {
void StartLauncherWithGame();
}
