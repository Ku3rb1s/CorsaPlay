<#
  CorsaPlay einrichten (fuer andere Rechner): pruefen, Pakete holen, ins Spiel einbinden, optional Autostart.

  .\CorsaPlay-Setup.ps1              # einrichten (fragt nach Autostart)
  .\CorsaPlay-Setup.ps1 -Autostart   # einrichten und Autostart ohne Nachfrage
  .\CorsaPlay-Setup.ps1 -Uninstall   # Autostart weg und Einbindung im Spiel zurueck (install-test.ps1 -Uninstall)

  Autostart: Beim Windows-Login startet versteckt ein kleiner Waechter (corsaplay-autostart.ps1). Er wartet auf
  AC EVO, startet dann den CorsaPlay-Server und beendet ihn wieder, wenn das Spiel zu ist.
  Voraussetzungen: AC EVO beendet. Im Release-Paket liegen Node.js (node\node.exe) und die fertige version.dll (bin\);
  aus dem Quellcode braucht es Node.js 18+ und einen Build (native\build.ps1).
#>
param([switch]$Autostart, [switch]$Uninstall, [string]$GameDir)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$startup = [Environment]::GetFolderPath('Startup')
$link = Join-Path $startup 'CorsaPlay.lnk'

if ($Uninstall) {
  if (Test-Path $link) { Remove-Item $link; Write-Host "Autostart removed" }
  & (Join-Path $PSScriptRoot 'install-test.ps1') -Uninstall
  return
}

# 1. Node.js: aus dem Paket, sonst installiert
$nodeExe = Join-Path $root 'node\node.exe'
if (-not (Test-Path $nodeExe)) {
  $node = Get-Command node -ErrorAction SilentlyContinue
  if (-not $node) { throw 'Node.js is missing. Install it (e.g. "winget install OpenJS.NodeJS.LTS") and run the script again.' }
  $nodeExe = $node.Source
}
$ver = [version]((& $nodeExe -v).TrimStart('v'))
if ($ver.Major -lt 18) { throw "Node.js $ver is too old (18 or newer needed)." }
Write-Host "Node.js $ver" -ForegroundColor Green

# 2. Pakete des Servers
$app = Join-Path $root 'app'
if (-not (Test-Path (Join-Path $app 'node_modules\ws'))) {
  Push-Location $app; try { & npm install --omit=dev --no-audit --no-fund; if ($LASTEXITCODE) { throw 'npm install failed' } } finally { Pop-Location }
}
Write-Host "Server packages present" -ForegroundColor Green

# 3. Ins Spiel einbinden (version.dll, Skripte, Schrift; mit Mod-Loader auch die Loader-Zeile)
$loader = Join-Path ([Environment]::GetFolderPath('UserProfile')) 'Saved Games\ACE\mods\uiresources\js\mod-loader.js'
$args2 = @{}; if ($GameDir) { $args2.GameDir = $GameDir }
if (Test-Path $loader) { $args2.HookLoader = $true }
& (Join-Path $PSScriptRoot 'install-test.ps1') @args2

# 4. Startdatei zum Doppelklicken
$cmd = Join-Path $root 'Start CorsaPlay server.cmd'
$nodeCmd = if (Test-Path (Join-Path $root 'node\node.exe')) { '"%~dp0node\node.exe"' } else { 'node' }
Set-Content $cmd "@echo off`r`ncd /d `"%~dp0app`"`r`ntitle CorsaPlay-Server`r`n$nodeCmd server.js`r`npause`r`n" -Encoding ascii
Write-Host "Start file: $cmd" -ForegroundColor Green

# 5. Autostart (Waechter beim Login, startet den Server nur, solange AC EVO laeuft)
if (-not $Autostart) { $a = Read-Host 'Start CorsaPlay automatically with AC EVO? (y/n)'; $Autostart = $a -match '^[jy]' }
if ($Autostart) {
  $ws = New-Object -ComObject WScript.Shell
  $sc = $ws.CreateShortcut($link)
  $exe = Join-Path $root 'CorsaPlay.exe'
  if (Test-Path $exe) {
    # CorsaPlay.exe: Symbol neben der Uhr, startet den Server, sobald AC EVO laeuft
    $sc.TargetPath = $exe; $sc.Arguments = '--autostart'; $sc.WorkingDirectory = $root; $sc.Description = 'CorsaPlay'
    $sc.Save(); Write-Host "Autostart set up: $link" -ForegroundColor Green
    Write-Host "Done. Start the game - CorsaPlay appears on the car display." -ForegroundColor Green
    Start-Process $exe '--autostart'
    return
  }
  $sc.TargetPath = (Get-Command powershell).Source
  $sc.Arguments = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$(Join-Path $PSScriptRoot 'corsaplay-autostart.ps1')`""
  $sc.WorkingDirectory = $app
  $sc.WindowStyle = 7
  $sc.Description = 'CorsaPlay: starts the server while AC EVO is running'
  $sc.Save()
  Write-Host "Autostart set up: $link" -ForegroundColor Green
}
Write-Host "Done. Start the game - CorsaPlay appears on the car display." -ForegroundColor Green
