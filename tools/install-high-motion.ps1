# Install the independent Moonlight Web component for the optional High Motion mode.
# Sunshine is a separately installed GPLv3 application; use its official installer.
param([string]$Directory = (Join-Path $PSScriptRoot '..\local-moonlight'))
$ErrorActionPreference = 'Stop'
$version = 'v3.1.0'
$asset = 'moonlight-web-x86_64-pc-windows-gnu.zip'
$expected = 'ab9c2eb316c6c78ad5fed5f812da120f3662df85669e6d09e1c6745753d46bb7'
if(!(Test-Path $Directory)){New-Item -ItemType Directory -Path $Directory | Out-Null}
$zip = Join-Path $Directory $asset
if(!(Test-Path $zip)){Invoke-WebRequest -Uri "https://github.com/MrCreativ3001/moonlight-web-stream/releases/download/$version/$asset" -OutFile $zip}
if((Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash.ToLowerInvariant() -ne $expected){throw 'Moonlight Web release checksum mismatch'}
if(!(Test-Path (Join-Path $Directory 'package\web-server.exe'))){Expand-Archive -LiteralPath $zip -DestinationPath $Directory}
if(!(Test-Path 'C:\Program Files\Sunshine\sunshine.exe')){Write-Output 'Install Sunshine from https://github.com/LizardByte/Sunshine/releases first.'}
Write-Output "Independent Moonlight Web component available in $Directory. See docs/high-motion-desktop.md for the loopback, pairing and trusted-header configuration."
Write-Output "Matching upstream Moonlight source: https://github.com/MrCreativ3001/moonlight-web-stream/tree/$version"
