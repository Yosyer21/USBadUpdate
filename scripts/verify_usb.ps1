#Requires -Version 5.1
<#
.SYNOPSIS
    Verifies that the ABadAvatar USB structure is complete before copying it.

.DESCRIPTION
    Checks that the given path contains all the files of the official asset
    "ABadAvatar-publicbeta1.0.zip" (release vPB1.0, the only release of the
    shutterbug2000/ABadAvatar repository) with their exact sizes in bytes, that
    the default.xex payload is present in BadUpdatePayload, and that the Aurora
    dashboard (Apps\Aurora\Aurora.xex) and its launch.ini config are set up.

    This script does NOT download, modify or create anything: it only checks.

.PARAMETER Path
    Folder to verify. Default: <project>\USB

.PARAMETER Quiet
    Suppresses detailed output and only shows the final result.

.EXAMPLE
    .\verify_usb.ps1
    .\verify_usb.ps1 -Path D:\
    .\verify_usb.ps1 -Path "E:\" -Quiet

.NOTES
    The sizes of the 5 .bin files and the profile/avatar match the exact
    contents of the verified official ZIP: SHA-256
    036718c53e76c8845e9459fc414b5e74b9a6f45a31e7ecf7de561d84bab51d66
#>

param(
    [string]$Path = (Join-Path $PSScriptRoot '..\USB'),
    [switch]$Quiet
)

$ErrorActionPreference = 'Stop'

# ---------------------------------------------------------------------------
# Required files: official asset vPB1.0 (ABadAvatar-publicbeta1.0.zip) +
# official Aurora 0.7b.2 dashboard (consolemods mirror package) + launch.ini.
# Size = exact size in bytes, verified.
# ---------------------------------------------------------------------------
$required = @(
    @{ Rel = 'BadUpdatePayload\BadUpdateExploit-2ndStage.bin'; Size = 2175484; Desc = 'Stage 2 (read as PAYLOAD:\BadUpdateExploit-2ndStage.bin)' }
    @{ Rel = 'BadUpdatePayload\BadUpdateExploit-3rdStage.bin'; Size = 65536;   Desc = 'Stage 3 (PAYLOAD:\BadUpdateExploit-3rdStage.bin)' }
    @{ Rel = 'BadUpdatePayload\BadUpdateExploit-4thStage.bin'; Size = 65920;   Desc = 'Stage 4 - hypervisor payload (PAYLOAD:\BadUpdateExploit-4thStage.bin)' }
    @{ Rel = 'BadUpdatePayload\update_data.bin';              Size = 45360;   Desc = 'Update data (PAYLOAD:\update_data.bin)' }
    @{ Rel = 'BadUpdatePayload\xke_update.bin';               Size = 20480;   Desc = 'XKE unit update (PAYLOAD:\xke_update.bin)' }
    @{ Rel = 'Content\E0002FF78DFBDE7B\FFFE07D1\00010000\E0002FF78DFBDE7B'; Size = 335872; Desc = 'Exploit profile with avatar item (injected Stage 0/1)' }
    @{ Rel = 'Apps\Aurora\Aurora.xex'; Size = 12333056; Desc = 'Aurora.xex - official Aurora dashboard 0.7b.2' }
    @{ Rel = 'launch.ini'; Size = 204; Desc = 'Dashlaunch config: Default = Usb:\Apps\Aurora\Aurora.xex' }
)

# Payload: NOT included in the ABadAvatar repository. The user must place it
# here from its official source (see README.md).
$payloadRel = 'BadUpdatePayload\default.xex'

# Optional files (informational only, do not block).
$optional = @(
    @{ Rel = 'name.txt';   Desc = 'Not used by ABadAvatar; if present it is a leftover from the original Bad Update' }
)

function Test-Ok   { param([string]$msg) if (-not $Quiet) { Write-Host ('[OK]     ' + $msg) -ForegroundColor Green } }
function Test-Err  { param([string]$msg) Write-Host ('[ERROR]  ' + $msg) -ForegroundColor Red }
function Test-Miss { param([string]$msg) Write-Host ('[MISS]   ' + $msg) -ForegroundColor Yellow }

if (-not $Quiet) {
    Write-Host '============================================================'
    Write-Host ' USB structure verification - ABadAvatar + Aurora'
    Write-Host '============================================================'
    Write-Host (" Path to verify    : " + $Path)
    Write-Host ''
}

if (-not (Test-Path -LiteralPath $Path -PathType Container)) {
    Test-Err ("The path does not exist or is not a folder: " + $Path)
    Write-Host ''
    Write-Host 'Usage: .\verify_usb.ps1 [-Path <folder>]' -ForegroundColor Cyan
    exit 3
}

$status = 0   # 0 = OK | 1 = problem with required files | 2 = only the payload is missing

foreach ($f in $required) {
    $full = Join-Path $Path $f.Rel
    if (-not (Test-Path -LiteralPath $full -PathType Leaf)) {
        Test-Err ("Required file missing: " + $f.Rel)
        if (-not $Quiet) { Write-Host ('         ' + $f.Desc) -ForegroundColor DarkGray }
        $status = 1
        continue
    }
    $item = Get-Item -LiteralPath $full
    if ($item.Length -ne $f.Size) {
        Test-Err ($f.Rel + " wrong size: expected " + $f.Size + " B, found " + $item.Length + " B")
        $status = 1
    }
    else {
        Test-Ok ($f.Rel + "  (" + $item.Length + " B)")
    }
}

$payloadFull = Join-Path $Path $payloadRel
if (Test-Path -LiteralPath $payloadFull -PathType Leaf) {
    $item = Get-Item -LiteralPath $payloadFull
    Test-Ok ($payloadRel + "  (" + $item.Length + " B) - payload present")
}
else {
    Test-Miss ($payloadRel + "  - PAYLOAD MISSING (required)")
    if (-not $Quiet) {
        Write-Host '         ABadAvatar does not include any xex. Get one from an official' -ForegroundColor Yellow
        Write-Host '         source and copy it as BadUpdatePayload\default.xex:' -ForegroundColor Yellow
        Write-Host '           XeUnshackle : https://github.com/Byrom90/XeUnshackle/releases' -ForegroundColor Yellow
        Write-Host '           FreeMyXe    : https://github.com/FreeMyXe/FreeMyXe/releases' -ForegroundColor Yellow
    }
    if ($status -eq 0) { $status = 2 }
}

# Verify the launch.ini content (Dashlaunch must launch Aurora).
$iniFull = Join-Path $Path 'launch.ini'
if (Test-Path -LiteralPath $iniFull -PathType Leaf) {
    $iniText = Get-Content -LiteralPath $iniFull -Raw
    if ($iniText -match [regex]::Escape('Default = Usb:\Apps\Aurora\Aurora.xex')) {
        Test-Ok 'launch.ini: Default points to Aurora'
    }
    else {
        Test-Err 'launch.ini does not contain: Default = Usb:\Apps\Aurora\Aurora.xex'
        $status = 1
    }
}

if (-not $Quiet) {
    Write-Host ''
    Write-Host 'Optional files:'
    $foundOptional = $false
    foreach ($o in $optional) {
        $full = Join-Path $Path $o.Rel
        if (Test-Path -LiteralPath $full -PathType Leaf) {
            $foundOptional = $true
            Write-Host ('[INFO]   ' + $o.Rel + ' present. ' + $o.Desc) -ForegroundColor DarkCyan
        }
    }
    if (-not $foundOptional) { Write-Host '[INFO]   none present (correct)' -ForegroundColor DarkGray }
    Write-Host ''
    Write-Host '============================================================'
}

switch ($status) {
    0 { Write-Host 'RESULT: COMPLETE STRUCTURE (ABadAvatar + Aurora). Ready to copy to the USB root.' -ForegroundColor Green }
    2 { Write-Host 'RESULT: INCOMPLETE. Only the payload default.xex is missing (see README.md).' -ForegroundColor Yellow }
    1 { Write-Host 'RESULT: INCOMPLETE. Missing required files or wrong sizes.' -ForegroundColor Red }
    3 { Write-Host 'RESULT: INVALID PATH.' -ForegroundColor Red }
}
exit $status

