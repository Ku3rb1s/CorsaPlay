<#
  Fuer CorsaPlay-Setup.exe: CorsaPlay ins Spiel einbinden bzw. beim Deinstallieren wieder entfernen.
  Ruft install-test.ps1 auf. Bei einem Fehler bleibt das Fenster offen.
#>
param([switch]$Uninstall)
$ErrorActionPreference = 'Stop'
try {
  if ($Uninstall) {
    if (Get-Process AssettoCorsaEVO -ErrorAction SilentlyContinue) { Write-Host 'AC EVO is running - CorsaPlay stays in the game folder. Close the game and run "tools\install-test.ps1 -Uninstall".'; exit 0 }
    & (Join-Path $PSScriptRoot 'install-test.ps1') -Uninstall
  } else {
    & (Join-Path $PSScriptRoot 'install-test.ps1')
  }
} catch {
  Write-Host ''; Write-Host "CorsaPlay: $($_.Exception.Message)" -ForegroundColor Red
  Write-Host 'To try again later: right-click the CorsaPlay icon next to the clock -> Install into the game.'
  if (-not $Uninstall) { Read-Host 'Press Enter to close' }
  exit 1
}
