<#
  Waechter fuer den Autostart (von CorsaPlay-Setup.ps1 beim Login versteckt gestartet):
  wartet auf AC EVO, startet dann den CorsaPlay-Server (falls nicht schon einer auf Port 47811 laeuft) und
  beendet ihn wieder, wenn das Spiel geschlossen wurde. Ausgabe des Servers: Dokumente\CorsaPlay\server.log
#>
$ErrorActionPreference = 'Continue'
$app = Join-Path (Split-Path $PSScriptRoot -Parent) 'app'
$log = Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'CorsaPlay\server.log'
New-Item -ItemType Directory -Force (Split-Path $log) | Out-Null
$proc = $null
$nodeExe = Join-Path (Split-Path $PSScriptRoot -Parent) 'node\node.exe'   # Release-Paket
if (-not (Test-Path $nodeExe)) { $nodeExe = 'node' }

function Test-Port { try { $c = New-Object Net.Sockets.TcpClient; $c.Connect('127.0.0.1', 47811); $c.Close(); return $true } catch { return $false } }

while ($true) {
  $game = Get-Process AssettoCorsaEVO -ErrorAction SilentlyContinue
  if ($game -and -not $proc -and -not (Test-Port)) {
    if (Test-Path $log) { Move-Item $log "$log.alt" -Force }
    $proc = Start-Process $nodeExe -ArgumentList 'server.js' -WorkingDirectory $app -WindowStyle Hidden -PassThru `
      -RedirectStandardOutput $log -RedirectStandardError "$log.err"
  }
  if (-not $game -and $proc) {
    if (-not $proc.HasExited) { Stop-Process -Id $proc.Id -ErrorAction SilentlyContinue }
    $proc = $null
  }
  if ($proc -and $proc.HasExited) { $proc = $null }
  Start-Sleep -Seconds 5
}
