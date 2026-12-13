<#
  Baut version.dll (CorsaPlay native layer) und bridge_test.exe.
  .\build.ps1 [-Config Release|Debug]
  Voraussetzung: Build Tools for Visual Studio 2022 mit "Desktopentwicklung mit C++".
#>
param([ValidateSet('Release', 'Debug')][string]$Config = 'Release')
$ErrorActionPreference = 'Stop'

$vswhere = "${env:ProgramFiles(x86)}\Microsoft Visual Studio\Installer\vswhere.exe"
if (-not (Test-Path $vswhere)) { throw 'Visual Studio / Build Tools nicht gefunden (vswhere.exe fehlt).' }
$vs = & $vswhere -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath
if (-not $vs) { throw 'Keine Visual-Studio-Installation mit C++-Werkzeugen gefunden.' }
$cmake = Join-Path $vs 'Common7\IDE\CommonExtensions\Microsoft\CMake\CMake\bin\cmake.exe'
if (-not (Test-Path $cmake)) { $cmake = (Get-Command cmake -ErrorAction SilentlyContinue).Source }
if (-not $cmake) { throw 'CMake nicht gefunden.' }

$src = $PSScriptRoot
# MSBuild scheitert an Pfaden ueber 260 Zeichen: bei langen Pfaden ueber eine kurze Junction in %TEMP% bauen
if ($src.Length -gt 100) {
  $short = Join-Path $env:TEMP 'corsaplay-native'
  if (Test-Path $short) {
    $item = Get-Item $short
    if (-not ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -or $item.Target -ne $src) { cmd /c rmdir "$short" | Out-Null }
  }
  if (-not (Test-Path $short)) { New-Item -ItemType Junction -Path $short -Target $src | Out-Null }
  $src = $short
}
$build = Join-Path $src 'build'
& $cmake -S $src -B $build -A x64
if ($LASTEXITCODE) { throw 'CMake-Konfiguration fehlgeschlagen' }
& $cmake --build $build --config $Config --parallel
if ($LASTEXITCODE) { throw 'Build fehlgeschlagen' }
Write-Host "Gebaut: $build\$Config\version.dll" -ForegroundColor Green
