#Requires -Version 5.1
<#
.SYNOPSIS
    Verifica que la estructura del USB de ABadAvatar este completa antes de copiarla.

.DESCRIPTION
    Comprueba que la ruta indicada contenga todos los archivos del asset oficial
    "ABadAvatar-publicbeta1.0.zip" (release vPB1.0, unica release del repositorio
    shutterbug2000/ABadAvatar) con sus tamanos exactos en bytes, que el payload
    default.xex este presente en BadUpdatePayload, y que el dashboard Aurora
    (Apps\Aurora\Aurora.xex) y su lanzamiento via launch.ini esten configurados.

    Este script NO descarga, NO modifica y NO fabrica nada: solo comprueba.

.PARAMETER Path
    Carpeta a verificar. Por defecto: <proyecto>\USB

.PARAMETER Quiet
    Suprime la salida detallada y muestra solo el resultado final.

.EXAMPLE
    .\verify_usb.ps1
    .\verify_usb.ps1 -Path D:\
    .\verify_usb.ps1 -Path "E:\" -Quiet

.NOTES
    Los tamanos de los 5 .bin y del perfil/avatar corresponden al contenido
    exacto del ZIP oficial verificado: SHA-256
    036718c53e76c8845e9459fc414b5e74b9a6f45a31e7ecf7de561d84bab51d66
#>

param(
    [string]$Path = (Join-Path $PSScriptRoot '..\USB'),
    [switch]$Quiet
)

$ErrorActionPreference = 'Stop'

# ---------------------------------------------------------------------------
# Archivos requeridos: asset oficial vPB1.0 (ABadAvatar-publicbeta1.0.zip) +
# dashboard oficial Aurora 0.7b.2 (paquete de consolemods mirror) + launch.ini.
# Size = tamano exacto en bytes verificado.
# ---------------------------------------------------------------------------
$required = @(
    @{ Rel = 'BadUpdatePayload\BadUpdateExploit-2ndStage.bin'; Size = 2175484; Desc = 'Stage 2 (leido como PAYLOAD:\BadUpdateExploit-2ndStage.bin)' }
    @{ Rel = 'BadUpdatePayload\BadUpdateExploit-3rdStage.bin'; Size = 65536;   Desc = 'Stage 3 (PAYLOAD:\BadUpdateExploit-3rdStage.bin)' }
    @{ Rel = 'BadUpdatePayload\BadUpdateExploit-4thStage.bin'; Size = 65920;   Desc = 'Stage 4 - payload del hypervisor (PAYLOAD:\BadUpdateExploit-4thStage.bin)' }
    @{ Rel = 'BadUpdatePayload\update_data.bin';              Size = 45360;   Desc = 'Datos de actualizacion (PAYLOAD:\update_data.bin)' }
    @{ Rel = 'BadUpdatePayload\xke_update.bin';               Size = 20480;   Desc = 'Actualizacion de la unidad XKE (PAYLOAD:\xke_update.bin)' }
    @{ Rel = 'Content\E0002FF78DFBDE7B\FFFE07D1\00010000\E0002FF78DFBDE7B'; Size = 335872; Desc = 'Perfil del exploit con item de avatar (Stage 0/1 inyectado)' }
    @{ Rel = 'Apps\Aurora\Aurora.xex'; Size = 12333056; Desc = 'Aurora.xex - dashboard oficial Aurora 0.7b.2' }
    @{ Rel = 'launch.ini'; Size = 202; Desc = 'Config Dashlaunch: Default = Usb:\Apps\Aurora\Aurora.xex' }
)

# Payload: NO esta incluido en el repositorio de ABadAvatar. El usuario debe
# colocarlo aqui desde su fuente oficial (ver README.md).
$payloadRel = 'BadUpdatePayload\default.xex'

# Archivos opcionales (solo informativos, no bloquean).
$optional = @(
    @{ Rel = 'name.txt';   Desc = 'No lo usa ABadAvatar; si esta presente es un resto del Bad Update original' }
)

function Test-Ok   { param([string]$msg) if (-not $Quiet) { Write-Host ('[OK]     ' + $msg) -ForegroundColor Green } }
function Test-Err  { param([string]$msg) Write-Host ('[ERROR]  ' + $msg) -ForegroundColor Red }
function Test-Miss { param([string]$msg) Write-Host ('[FALTA]  ' + $msg) -ForegroundColor Yellow }

if (-not $Quiet) {
    Write-Host '============================================================'
    Write-Host ' Verificacion de estructura USB - ABadAvatar + Aurora'
    Write-Host '============================================================'
    Write-Host (" Ruta a verificar : " + $Path)
    Write-Host ''
}

if (-not (Test-Path -LiteralPath $Path -PathType Container)) {
    Test-Err ("La ruta no existe o no es una carpeta: " + $Path)
    Write-Host ''
    Write-Host 'Uso: .\verify_usb.ps1 [-Path <carpeta>]' -ForegroundColor Cyan
    exit 3
}

$status = 0   # 0 = OK | 1 = problema en archivos requeridos | 2 = solo falta el payload

foreach ($f in $required) {
    $full = Join-Path $Path $f.Rel
    if (-not (Test-Path -LiteralPath $full -PathType Leaf)) {
        Test-Err ("Archivo requerido ausente: " + $f.Rel)
        if (-not $Quiet) { Write-Host ('         ' + $f.Desc) -ForegroundColor DarkGray }
        $status = 1
        continue
    }
    $item = Get-Item -LiteralPath $full
    if ($item.Length -ne $f.Size) {
        Test-Err ($f.Rel + " tamano incorrecto: esperado " + $f.Size + " B, encontrado " + $item.Length + " B")
        $status = 1
    }
    else {
        Test-Ok ($f.Rel + "  (" + $item.Length + " B)")
    }
}

$payloadFull = Join-Path $Path $payloadRel
if (Test-Path -LiteralPath $payloadFull -PathType Leaf) {
    $item = Get-Item -LiteralPath $payloadFull
    Test-Ok ($payloadRel + "  (" + $item.Length + " B) - payload presente")
}
else {
    Test-Miss ($payloadRel + "  - PAYLOAD AUSENTE (obligatorio)")
    if (-not $Quiet) {
        Write-Host '         ABadAvatar NO incluye ningun xex. Consigue uno de una fuente' -ForegroundColor Yellow
        Write-Host '         oficial y copialo como BadUpdatePayload\default.xex:' -ForegroundColor Yellow
        Write-Host '           XeUnshackle : https://github.com/Byrom90/XeUnshackle/releases' -ForegroundColor Yellow
        Write-Host '           FreeMyXe    : https://github.com/FreeMyXe/FreeMyXe/releases' -ForegroundColor Yellow
    }
    if ($status -eq 0) { $status = 2 }
}

# Verificacion de contenido de launch.ini (Dashlaunch debe lanzar Aurora).
$iniFull = Join-Path $Path 'launch.ini'
if (Test-Path -LiteralPath $iniFull -PathType Leaf) {
    $iniText = Get-Content -LiteralPath $iniFull -Raw
    if ($iniText -match [regex]::Escape('Default = Usb:\Apps\Aurora\Aurora.xex')) {
        Test-Ok 'launch.ini: Default apunta a Aurora'
    }
    else {
        Test-Err 'launch.ini no contiene: Default = Usb:\Apps\Aurora\Aurora.xex'
        $status = 1
    }
}

if (-not $Quiet) {
    Write-Host ''
    Write-Host 'Archivos opcionales:'
    $foundOptional = $false
    foreach ($o in $optional) {
        $full = Join-Path $Path $o.Rel
        if (Test-Path -LiteralPath $full -PathType Leaf) {
            $foundOptional = $true
            Write-Host ('[INFO]   ' + $o.Rel + ' presente. ' + $o.Desc) -ForegroundColor DarkCyan
        }
    }
    if (-not $foundOptional) { Write-Host '[INFO]   ninguno presente (correcto)' -ForegroundColor DarkGray }
    Write-Host ''
    Write-Host '============================================================'
}

switch ($status) {
    0 { Write-Host 'RESULTADO: ESTRUCTURA COMPLETA (ABadAvatar + Aurora). Lista para copiar a la raiz del USB.' -ForegroundColor Green }
    2 { Write-Host 'RESULTADO: INCOMPLETA. Falta SOLO el payload default.xex (ver README.md).' -ForegroundColor Yellow }
    1 { Write-Host 'RESULTADO: INCOMPLETA. Faltan archivos requeridos o hay tamanos incorrectos.' -ForegroundColor Red }
    3 { Write-Host 'RESULTADO: RUTA INVALIDA.' -ForegroundColor Red }
}
exit $status

