<#
  CorsaPlay Prototyp ins Spiel bringen (zum Testen) oder wieder entfernen.

  .\install-test.ps1                 # version.dll in den Spielordner, corsaplay-ws.js/-display.js in den mods-Ordner
  .\install-test.ps1 -HookLoader     # zusaetzlich: des Mod-Loaders In-Game-Loader laedt corsaplay-ws.js mit (HUD und Menues)
  .\install-test.ps1 -Uninstall      # alles zurueck (auch den Loader aus der Sicherung)

  Hinweise:
  * Spiel vorher beenden.
  * -HookLoader haengt eine Zeile an Saved Games\ACE\mods\uiresources\js\mod-loader.js (gehoert Mod-Loader; Sicherung
    daneben als .corsaplay-backup). Mod-Loader schreibt die Datei vermutlich bei Updates neu - dann einfach erneut ausfuehren.
    Ohne Mod-Loader braucht es fuer den Test eine andere Stelle, die das Skript laedt (siehe README).
#>
param(
  [string]$GameDir,
  [switch]$HookLoader,
  [switch]$Uninstall
)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$marker = '/*CORSAPLAY-WS*/'

if (Get-Process AssettoCorsaEVO -ErrorAction SilentlyContinue) { throw 'AC EVO is still running - please close it first.' }

if (-not $GameDir) {
  $steam = (Get-ItemProperty 'HKCU:\Software\Valve\Steam' -ErrorAction SilentlyContinue).SteamPath
  $libs = @()
  if ($steam) {
    $libs += $steam
    $vdf = Join-Path $steam 'steamapps\libraryfolders.vdf'
    if (Test-Path $vdf) { $libs += Select-String -Path $vdf -Pattern '"path"\s+"([^"]+)"' | ForEach-Object { $_.Matches[0].Groups[1].Value -replace '\\\\', '\' } }
  }
  $GameDir = $libs | ForEach-Object { Join-Path $_ 'steamapps\common\Assetto Corsa EVO' } | Where-Object { Test-Path (Join-Path $_ 'AssettoCorsaEVO.exe') } | Select-Object -First 1
  if (-not $GameDir) { throw 'AC EVO not found - please pass -GameDir.' }
}
$savedGames = [Environment]::GetFolderPath('UserProfile') + '\Saved Games\ACE'
$modsJs = Join-Path $savedGames 'mods\uiresources\js'
$dllTarget = Join-Path $GameDir 'version.dll'
$loader = Join-Path $modsJs 'mod-loader.js'
$backup = "$loader.corsaplay-backup"

function Test-OurDll($path) {
  # unsere DLL erkennt man an ihrem Protokolltext
  $bytes = [IO.File]::ReadAllBytes($path)
  return [Text.Encoding]::ASCII.GetString($bytes).Contains('CorsaPlay native layer')
}

if ($Uninstall) {
  if ((Test-Path $dllTarget) -and (Test-OurDll $dllTarget)) { Remove-Item $dllTarget; Write-Host "removed: $dllTarget" }
  foreach ($n in 'corsaplay-ws.js', 'corsaplay-display.js') {
    $js = Join-Path $modsJs $n
    if (Test-Path $js) { Remove-Item $js; Write-Host "removed: $js" }
  }
  if (Test-Path $backup) { Move-Item $backup $loader -Force; Write-Host "Mod-Loader loader restored from backup" }
  elseif ((Test-Path $loader) -and (Select-String -Path $loader -SimpleMatch $marker -Quiet)) {
    (Get-Content $loader -Raw) -replace "(?s)\r?\n?/\*CORSAPLAY-WS\*/.*$", '' | Set-Content $loader -NoNewline -Encoding utf8
    Write-Host "Line removed from the Mod-Loader loader"
  }
  return
}

# 1. native layer
$dll = Join-Path $env:TEMP 'corsaplay-native\build\Release\version.dll'
if (-not (Test-Path $dll)) { $dll = Join-Path $root 'native\build\Release\version.dll' }
if (Test-Path (Join-Path $root 'bin\version.dll')) { $dll = Join-Path $root 'bin\version.dll' } # Release-Paket: fertig gebaut
if (-not (Test-Path $dll)) { throw 'version.dll not built - run native\build.ps1 first.' }
if ((Test-Path $dllTarget) -and -not (Test-OurDll $dllTarget)) {
  throw "There is already another version.dll in the game folder ($dllTarget). The script will not replace it."
}
Copy-Item $dll $dllTarget -Force
Write-Host "native layer: $dllTarget" -ForegroundColor Green

# 2. Client-Skript in den mods-Ordner (coui://uiresources/js/corsaplay-ws.js)
New-Item -ItemType Directory -Force $modsJs | Out-Null
Copy-Item (Join-Path $root 'client\corsaplay-ws.js') $modsJs -Force
Write-Host "Client: $modsJs\corsaplay-ws.js" -ForegroundColor Green
# Display-Skript: die version.dll laedt es in jeder Display-Seite und in hud.html (native.ini resources=inject)
Copy-Item (Join-Path $root 'client\corsaplay-display.js') $modsJs -Force
# Schrift wie CabPlay (Inter, OFL) fuer Display und Seitenleiste: coui://uiresources/fonts/corsaplay/
$modsFont = Join-Path $savedGames 'mods\uiresources\fonts\corsaplay'
New-Item -ItemType Directory -Force $modsFont | Out-Null
Copy-Item (Join-Path $root 'client\InterVariable.woff2'), (Join-Path $root 'client\Inter-OFL.txt') $modsFont -Force
Write-Host "Display: $modsJs\corsaplay-display.js" -ForegroundColor Green

# 3. optional: des Mod-Loaders Loader laedt das Skript mit
if ($HookLoader) {
  if (-not (Test-Path $loader)) { throw "Mod-Loader loader not found ($loader)." }
  if (Select-String -Path $loader -SimpleMatch $marker -Quiet) { Write-Host 'Loader already loads corsaplay-ws.js.'; return }
  Copy-Item $loader $backup -Force
  $line = "`n$marker(function(){try{var s=document.createElement('script');s.src='js/corsaplay-ws.js';(document.head||document.documentElement).appendChild(s);}catch(e){}})();`n"
  Add-Content -Path $loader -Value $line -NoNewline -Encoding utf8
  Write-Host "Mod-Loader loader now loads corsaplay-ws.js (backup: $backup)" -ForegroundColor Green
}
Write-Host "`nDone. Start CorsaPlay, then the game. Log: Documents\CorsaPlay\native.log"
