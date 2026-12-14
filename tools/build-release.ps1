<#
  Baut das Release-Paket dist\CorsaPlay-<Version>.zip zum Weitergeben: entpacken, "CorsaPlay installieren.cmd",
  fertig. Enthalten sind Node.js (node.exe), die fertige version.dll und corsaplay-media.exe, Server, Display-Code,
  App-Symbole, Installer. Nicht enthalten: eigene Einstellungen (display-config.json), Spieldaten, Protokolle.

  .\build-release.ps1            # baut vorher native\build.ps1 (C++), dann das Paket
  .\build-release.ps1 -NoBuild   # nimmt die zuletzt gebaute version.dll
#>
param([switch]$NoBuild, [string]$Iscc)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$ver = (Get-Content (Join-Path $root 'app\package.json') -Raw | ConvertFrom-Json).version
$name = "CorsaPlay-$ver"
$dist = Join-Path $root 'dist'
$out = Join-Path $dist $name

# 1. native Teile bauen (version.dll, corsaplay-media.exe, corsaplay-radio.exe)
if (-not $NoBuild) { & (Join-Path $root 'native\build.ps1') | Out-Null }
$rel = Join-Path $env:TEMP 'corsaplay-native\build\Release'
if (-not (Test-Path (Join-Path $rel 'version.dll'))) { $rel = Join-Path $root 'native\build\Release' }
foreach ($f in 'version.dll', 'corsaplay-media.exe', 'corsaplay-radio.exe') { if (-not (Test-Path (Join-Path $rel $f))) { throw "$f nicht gebaut (native\build.ps1)" } }

# 2. Ordner frisch anlegen
if (Test-Path $out) { Remove-Item $out -Recurse -Force }
New-Item -ItemType Directory -Force $out | Out-Null
function Copy-Into($src, $dstRel) { $d = Join-Path $out $dstRel; New-Item -ItemType Directory -Force (Split-Path $d) | Out-Null; Copy-Item $src $d -Recurse -Force }

# Server (mit Paketen; koffi nur fuer Windows x64)
New-Item -ItemType Directory -Force (Join-Path $out 'app') | Out-Null
Get-ChildItem (Join-Path $root 'app') -File | Where-Object { $_.Extension -in '.js', '.json' } | ForEach-Object { Copy-Into $_.FullName "app\$($_.Name)" }
Copy-Into (Join-Path $root 'app\telemetry') 'app\telemetry'
Copy-Into (Join-Path $root 'app\demo') 'app\demo'
if (-not (Test-Path (Join-Path $root 'app\node_modules\ws'))) { Push-Location (Join-Path $root 'app'); try { & npm install --omit=dev --no-audit --no-fund } finally { Pop-Location } }
Copy-Into (Join-Path $root 'app\node_modules') 'app\node_modules'
Get-ChildItem (Join-Path $out 'app\node_modules\koffi\build\koffi') -Directory -ErrorAction SilentlyContinue | Where-Object { $_.Name -ne 'win32_x64' } | Remove-Item -Recurse -Force

# Display-Code, Seiten, Schrift, Symbole - ohne die eigenen Einstellungen
Get-ChildItem (Join-Path $root 'client') | Where-Object { $_.Name -ne 'display-config.json' } | ForEach-Object { Copy-Into $_.FullName "client\$($_.Name)" }

# fertige Binaerdateien und Node.js (mit dessen Lizenz)
Copy-Into (Join-Path $rel 'version.dll') 'bin\version.dll'
Copy-Into (Join-Path $rel 'corsaplay-media.exe') 'bin\corsaplay-media.exe'
Copy-Into (Join-Path $rel 'corsaplay-radio.exe') 'bin\corsaplay-radio.exe'
Copy-Into (Join-Path $rel 'CorsaPlay.exe') 'CorsaPlay.exe'
$node = (Get-Command node).Source
Copy-Into $node 'node\node.exe'
$nodeLic = Join-Path (Split-Path $node) 'LICENSE'
if (Test-Path $nodeLic) { Copy-Into $nodeLic 'node\LICENSE.txt' }
else {
  # Node.js installiert seine LICENSE nicht mit: Hinweis mit MIT-Text und Verweis auf die vollstaendige Datei
  $nv = (& $node -v)
  Set-Content (Join-Path $out 'node\LICENSE.txt') @"
Node.js $nv (node.exe), unveraendert mitgeliefert.
Copyright Node.js contributors. All rights reserved.
Lizenz: MIT. Vollstaendiger Text inkl. der Lizenzen enthaltener Bibliotheken:
https://github.com/nodejs/node/blob/$nv/LICENSE

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated
documentation files (the "Software"), to deal in the Software without restriction, including without limitation the
rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit
persons to whom the Software is furnished to do so, subject to the following conditions:
The above copyright notice and this permission notice shall be included in all copies or substantial portions of the
Software.
THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED.
"@ -Encoding ascii
}

# Installer und Doku
foreach ($f in 'CorsaPlay-Setup.ps1', 'install-test.ps1', 'corsaplay-autostart.ps1', 'setup-ingame.ps1') { Copy-Into (Join-Path $root "tools\$f") "tools\$f" }
Copy-Into (Join-Path $root 'README.md') 'README.md'
Copy-Into (Join-Path $root 'README.de.md') 'README.de.md'
Copy-Into (Join-Path $root 'LICENSE') 'LICENSE.txt'

# Doppelklick-Dateien
$ps = 'powershell -NoProfile -ExecutionPolicy Bypass -File'
Set-Content (Join-Path $out 'Install CorsaPlay.cmd') "@echo off`r`ntitle Install CorsaPlay`r`n$ps `"%~dp0tools\CorsaPlay-Setup.ps1`"`r`npause`r`n" -Encoding ascii
Set-Content (Join-Path $out 'Uninstall CorsaPlay.cmd') "@echo off`r`ntitle Uninstall CorsaPlay`r`n$ps `"%~dp0tools\CorsaPlay-Setup.ps1`" -Uninstall`r`npause`r`n" -Encoding ascii
Set-Content (Join-Path $out 'Start CorsaPlay server.cmd') "@echo off`r`ncd /d `"%~dp0app`"`r`ntitle CorsaPlay server`r`n`"%~dp0node\node.exe`" server.js`r`npause`r`n" -Encoding ascii
Set-Content (Join-Path $out 'README.txt') @"
CorsaPlay $ver - a CarPlay-style screen for the car display in AC EVO (unofficial fan project)

1. Put this folder in a permanent place (don't leave it in Downloads).
2. Easiest: double-click CorsaPlay.exe. It sits next to the clock and starts the server by itself
   whenever AC EVO runs (right-click: preview, install into the game, start with Windows, quit).
   On first start it asks whether to install CorsaPlay into the game.
   Alternatively: close AC EVO and double-click "Install CorsaPlay.cmd".
3. In the game: move the mouse to the right screen edge -> sidebar with all settings.
   Language: sidebar -> Settings -> Language (English / Deutsch).

Works in single player and online. Unofficial mod (adds a DLL to the game folder), use at your own risk. Remove: "Uninstall CorsaPlay.cmd".
More in README.md. License: LICENSE.txt (MIT), Node.js: node\LICENSE.txt.
Deutsch: siehe README.de.md (Sprache in der Seitenleiste -> Einstellungen -> Sprache).
"@ -Encoding utf8

# 3. ZIP
$zip = Join-Path $dist "$name.zip"
if (Test-Path $zip) { Remove-Item $zip -Force }
# tar (in Windows enthalten) schreibt Pfade mit /; Compress-Archive von PowerShell 5.1 nimmt \, das koennen andere Entpacker nicht
Push-Location $dist; try { & (Join-Path $env:SystemRoot "System32\tar.exe") -a -c -f "$name.zip" $name; if ($LASTEXITCODE) { throw 'ZIP fehlgeschlagen' } } finally { Pop-Location }
$mb = [Math]::Round((Get-Item $zip).Length / 1MB, 1)
Write-Host "Paket: $zip ($mb MB)" -ForegroundColor Green

# 4. Installationsprogramm (Inno Setup 6/7): ISCC aus -Iscc, PATH oder den ueblichen Ordnern; fehlt es, nur das ZIP
$iscc = @($Iscc, (Get-Command ISCC.exe -ErrorAction SilentlyContinue).Source, "$env:LOCALAPPDATA\Programs\Inno Setup 7\ISCC.exe", "${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe", "$env:ProgramFiles\Inno Setup 7\ISCC.exe") | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
if ($iscc) {
  & $iscc /Q "/DCpVer=$ver" "/DSrc=$out" (Join-Path $root 'installer\CorsaPlay.iss'); if ($LASTEXITCODE) { throw 'Inno Setup fehlgeschlagen' }
  $se = Join-Path $dist "CorsaPlay-Setup-$ver.exe"
  Write-Host "Setup: $se ($([Math]::Round((Get-Item $se).Length / 1MB, 1)) MB)" -ForegroundColor Green
} else { Write-Host 'Inno Setup nicht gefunden - nur ZIP gebaut (Setup: -Iscc <Pfad zu ISCC.exe>).' -ForegroundColor Yellow }



# 5. Pruefsummen (SHA256SUMS.txt) fuer alle Dateien dieser Version, zum Hochladen ins Release
$sums = Get-ChildItem $dist -File | Where-Object { $_.Name -match [regex]::Escape($ver) -and $_.Extension -in '.zip', '.exe' } | Sort-Object Name |
  ForEach-Object { '{0}  {1}' -f (Get-FileHash $_.FullName -Algorithm SHA256).Hash.ToLower(), $_.Name }
[IO.File]::WriteAllText((Join-Path $dist 'SHA256SUMS.txt'), (($sums -join "`n") + "`n"))
Write-Host "Pruefsummen: $(Join-Path $dist 'SHA256SUMS.txt')" -ForegroundColor Green
$sums | ForEach-Object { Write-Host "  $_" }
