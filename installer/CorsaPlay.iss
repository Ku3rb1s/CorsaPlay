; CorsaPlay-Setup.exe (Inno Setup 6/7). Bauen: tools\build-release.ps1 (ruft ISCC auf, wenn vorhanden)
; oder von Hand: ISCC.exe /DSrc=<Paketordner> /DCpVer=<Version> installer\CorsaPlay.iss
; Installiert ohne Adminrechte nach %LOCALAPPDATA%\Programs\CorsaPlay. Die eigenen Daten in Dokumente\CorsaPlay bleiben.
#ifndef CpVer
  #define CpVer "0.1.0"
#endif
#ifndef Src
  #define Src "..\dist\CorsaPlay-" + CpVer
#endif

[Setup]
; Englisch zuerst und ohne Erkennung der Windows-Sprache: Englisch ist vorausgewaehlt, Deutsch waehlbar
LanguageDetectionMethod=none
AppId={{6B0F3C2A-4E7D-4C1B-9B52-C0A5A9E1D7F3}
AppName=CorsaPlay
AppVersion={#CpVer}
AppVerName=CorsaPlay {#CpVer}
AppPublisher=CorsaPlay contributors
AppComments=CarPlay-artige Oberflaeche fuer das Auto-Display in Assetto Corsa EVO (inoffiziell)
DefaultDirName={localappdata}\Programs\CorsaPlay
DefaultGroupName=CorsaPlay
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
OutputDir=..\dist
OutputBaseFilename=CorsaPlay-Setup-{#CpVer}
SetupIconFile=..\native\launcher\corsaplay.ico
UninstallDisplayIcon={app}\CorsaPlay.exe
UninstallDisplayName=CorsaPlay
LicenseFile=..\LICENSE
Compression=lzma2/max
SolidCompression=yes
WizardStyle=modern
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
; laufendes CorsaPlay.exe (Mutex des Starters) vor dem Ersetzen beenden lassen
AppMutex=CorsaPlay.Launcher
CloseApplications=yes
VersionInfoVersion={#CpVer}
VersionInfoProductName=CorsaPlay

[Languages]
Name: "en"; MessagesFile: "compiler:Default.isl"
Name: "de"; MessagesFile: "compiler:Languages\German.isl"

[CustomMessages]
de.TaskIngame=CorsaPlay ins Spiel einbinden (version.dll in den AC-EVO-Ordner, Skripte in den mods-Ordner)
en.TaskIngame=Install CorsaPlay into the game (version.dll into the AC EVO folder, scripts into the mods folder)
de.TaskAuto=Mit Windows starten (Symbol neben der Uhr, Server startet mit AC EVO)
en.TaskAuto=Start with Windows (icon next to the clock, server starts with AC EVO)
de.TaskDesk=VerknÃ¼pfung auf dem Desktop
en.TaskDesk=Desktop shortcut
de.GroupGame=AC EVO:
en.GroupGame=AC EVO:
de.Ingame=Binde CorsaPlay ins Spiel ein ...
en.Ingame=Installing CorsaPlay into the game ...
de.GameRunning=AC EVO lÃ¤uft gerade. Zum Einbinden ins Spiel muss es beendet sein.%n%nJetzt beenden und dann auf OK klicken (oder Abbrechen: ohne Einbinden fortfahren, das geht spÃ¤ter im MenÃ¼ des Symbols).
en.GameRunning=AC EVO is running. It must be closed to install into the game.%n%nClose it now and click OK (or Cancel: continue without, you can do it later from the icon menu).
de.Launch=CorsaPlay jetzt starten
en.Launch=Start CorsaPlay now
de.Note=Nicht im Online-Mehrspieler verwenden (fremde DLL im Spielordner).
en.Note=Do not use in online multiplayer (third-party DLL in the game folder).

[Tasks]
Name: "ingame"; Description: "{cm:TaskIngame}"; GroupDescription: "{cm:GroupGame}"
Name: "autostart"; Description: "{cm:TaskAuto}"
Name: "desktop"; Description: "{cm:TaskDesk}"; Flags: unchecked

[Files]
Source: "{#Src}\*"; DestDir: "{app}"; Excludes: "*.cmd,client\display-config.json"; Flags: recursesubdirs createallsubdirs ignoreversion

[Icons]
Name: "{autoprograms}\CorsaPlay"; Filename: "{app}\CorsaPlay.exe"; WorkingDir: "{app}"
Name: "{autodesktop}\CorsaPlay"; Filename: "{app}\CorsaPlay.exe"; WorkingDir: "{app}"; Tasks: desktop
; derselbe Name wie im Menue "Mit Windows starten" von CorsaPlay.exe, dort laesst es sich wieder abschalten
Name: "{userstartup}\CorsaPlay"; Filename: "{app}\CorsaPlay.exe"; Parameters: "--autostart"; WorkingDir: "{app}"; Tasks: autostart

[Run]
Filename: "powershell.exe"; Parameters: "-NoProfile -ExecutionPolicy Bypass -File ""{app}\tools\setup-ingame.ps1"""; StatusMsg: "{cm:Ingame}"; Tasks: ingame; Check: GameClosed; Flags: waituntilterminated
Filename: "{app}\CorsaPlay.exe"; Description: "{cm:Launch}"; Flags: postinstall nowait skipifsilent

[UninstallRun]
Filename: "taskkill.exe"; Parameters: "/im CorsaPlay.exe /f"; Flags: runhidden; RunOnceId: "KillLauncher"
Filename: "powershell.exe"; Parameters: "-NoProfile -ExecutionPolicy Bypass -File ""{app}\tools\setup-ingame.ps1"" -Uninstall"; Flags: runhidden waituntilterminated; RunOnceId: "RemoveIngame"

[UninstallDelete]
Type: files; Name: "{app}\client\display-config.json"
Type: files; Name: "{userstartup}\CorsaPlay.lnk"

[Code]
function IsGameRunning(): Boolean;
var Code: Integer;
begin
  { tasklist findet AssettoCorsaEVO.exe -> findstr Exitcode 0 }
  Result := Exec(ExpandConstant('{cmd}'), '/c tasklist /fi "imagename eq AssettoCorsaEVO.exe" /nh | findstr /i AssettoCorsaEVO.exe >nul', '', SW_HIDE, ewWaitUntilTerminated, Code) and (Code = 0);
end;

function GameClosed(): Boolean;
begin
  Result := True;
  while IsGameRunning() do
    if WizardSilent() or (MsgBox(CustomMessage('GameRunning'), mbInformation, MB_OKCANCEL) <> IDOK) then begin Result := False; Exit; end;
end;

procedure CurPageChanged(CurPageID: Integer);
begin
  if CurPageID = wpSelectTasks then WizardForm.SelectTasksLabel.Caption := WizardForm.SelectTasksLabel.Caption + #13#10 + CustomMessage('Note');
end;

