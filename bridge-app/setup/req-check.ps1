# req-check.ps1 — Verificación de requisitos de multiLector Bridge
#   -Check : verificación silenciosa para el arranque (exit 0 = todo OK, 1 = falta algo)
#   (sin args) : TUI de consola para instalar lo que falte desde aquí mismo.
# Sin dependencia de Node.js (puede ser justo lo que falte).
param([switch]$Check)

$ErrorActionPreference = "SilentlyContinue"
$WebView2Id = "{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}"
$TcpReceiverServerDir = Join-Path $env:ProgramFiles "tcpReceiverServer"
$TcpReceiverServerExe = Join-Path $TcpReceiverServerDir "tcp_receiver_server.exe"

function Test-Node {
    # Refrescar PATH por si Node se instaló y la sesión no lo tiene aún
    Refresh-Path

    # 1. Intentar buscarlo en el PATH
    $node = Get-Command node -ErrorAction SilentlyContinue

    # 2. Si no está en el PATH, buscar en rutas típicas de instalación
    if (-not $node) {
        $rutas = @(
            "C:\Program Files\nodejs\node.exe",
            "C:\Program Files (x86)\nodejs\node.exe",
            "$env:LOCALAPPDATA\Programs\nodejs\node.exe",
            "$env:USERPROFILE\AppData\Local\Programs\nodejs\node.exe"
        )
        foreach ($r in $rutas) {
            if (Test-Path $r) {
                $node = $r
                break
            }
        }
    }

    if (-not $node) { return $false }

    $v = & $node --version 2>$null
    if ("$v" -match '^v(\d+)') { return ([int]$Matches[1] -ge 18) }
    return $false
}

function Test-WebView2 {
    if ($env:WEBVIEW2_BROWSER_EXECUTABLE_FOLDER) {
        if (Test-Path (Join-Path $env:WEBVIEW2_BROWSER_EXECUTABLE_FOLDER "msedgewebview2.exe")) { return $true }
    }
    $keys = @(
        "HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}",
        "HKLM:\SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}",
        "HKCU:\SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}"
    )
    foreach ($k in $keys) {
        $pv = (Get-ItemProperty $k -ErrorAction SilentlyContinue).pv
        if ($pv -and $pv -ne "0.0.0.0") { return $true }
    }

    # Buscar el binario directamente en rutas típicas de instalación
    $rutas = @()
    foreach ($pf in @($env:ProgramFiles, ${env:ProgramFiles(x86)})) {
        if ($pf) {
            $rutas += (Join-Path $pf "Microsoft\EdgeWebView\Application\msedgewebview2.exe")
            $rutas += (Join-Path $pf "Microsoft\Edge\Application\msedgewebview2.exe")
        }
    }
    foreach ($r in $rutas) {
        if (Test-Path $r) { return $true }
    }

    # Si Edge está instalado, usualmente trae WebView2 (especialmente Win 11)
    foreach ($pf in @($env:ProgramFiles, ${env:ProgramFiles(x86)})) {
        if ($pf -and (Test-Path (Join-Path $pf "Microsoft\Edge\Application\msedge.exe"))) {
            return $true
        }
    }

    return $false
}

function Test-TcpReceiverServer {
    # Verificar si está instalado en %ProgramFiles%\tcpReceiverServer
    if (Test-Path $TcpReceiverServerExe) {
        # Verificar si el proceso está corriendo
        $proc = Get-Process -Name "tcp_receiver_server" -ErrorAction SilentlyContinue
        if ($proc) {
            return @{ Installed = $true; Running = $true }
        }
        return @{ Installed = $true; Running = $false }
    }
    return @{ Installed = $false; Running = $false }
}

function Get-TcpReceiverServerLatestVersion {
    try {
        $uri = "https://api.github.com/repos/jzgapps/tcpReceiverServer/releases/latest"
        $resp = Invoke-RestMethod -Uri $uri -Method Get -TimeoutSec 15 -ErrorAction Stop
        return $resp.tag_name
    } catch {
        Write-Host "  No se pudo consultar el último release de tcpReceiverServer: $($_.Exception.Message)" -ForegroundColor DarkYellow
        return $null
    }
}

function Install-TcpReceiverServer {
    Write-Host ""
    Write-Host "  Buscando última versión de tcpReceiverServer en GitHub ..." -ForegroundColor Cyan
    $tag = Get-TcpReceiverServerLatestVersion
    if (-not $tag) {
        Write-Host "  No se pudo obtener la versión. Intenta más tarde." -ForegroundColor Red
        Read-Host "  Pulsa Enter para continuar" | Out-Null
        return
    }
    $version = $tag -replace "^v", ""
    $msiName = "tcpReceiverServer_${version}_x64_en-US.msi"
    $msiUrl = "https://github.com/jzgapps/tcpReceiverServer/releases/download/${tag}/${msiName}"
    $msiPath = Join-Path $env:TEMP $msiName

    Write-Host "  Versión: $tag" -ForegroundColor Cyan
    Write-Host "  Descargando: $msiUrl" -ForegroundColor Cyan
    try {
        Invoke-WebRequest -Uri $msiUrl -OutFile $msiPath -TimeoutSec 120 -ErrorAction Stop
        Write-Host "  Descargado en: $msiPath" -ForegroundColor Green
    } catch {
        Write-Host "  Error al descargar: $($_.Exception.Message)" -ForegroundColor Red
        Read-Host "  Pulsa Enter para continuar" | Out-Null
        return
    }

    Write-Host "  Instalando tcpReceiverServer (puede requerir administrador) ..." -ForegroundColor Cyan
    $proc = Start-Process msiexec -ArgumentList "/i", "`"$msiPath`"", "/qn", "/norestart" -Wait -PassThru -ErrorAction SilentlyContinue
    if (-not $proc -or $proc.ExitCode -ne 0) {
        Write-Host "  La instalación falló o no se pudo ejecutar como administrador." -ForegroundColor Red
        Write-Host "  Intenta instalar manualmente el MSI desde GitHub." -ForegroundColor Yellow
        Read-Host "  Pulsa Enter para continuar" | Out-Null
        return
    }
    Write-Host "  tcpReceiverServer instalado correctamente." -ForegroundColor Green

    if (Test-Path $TcpReceiverServerExe) {
        Write-Host "  Ejecutando tcp_receiver_server.exe ..." -ForegroundColor Cyan
        Start-Process $TcpReceiverServerExe
        Write-Host "  tcpReceiverServer está corriendo. Áctivalo manualmente en su interfaz." -ForegroundColor Yellow
    } else {
        Write-Host "  No se encontró tcp_receiver_server.exe después de la instalación." -ForegroundColor Red
    }

    try { Remove-Item $msiPath -Force -ErrorAction SilentlyContinue } catch {}

    Read-Host "  Pulsa Enter para continuar" | Out-Null
}

# Instalación completa: sube desde el script hasta encontrar server/local-bridge.js
function Get-InstallRoot {
    $dir = $PSScriptRoot
    for ($i = 0; $i -lt 8 -and $dir; $i++) {
        if (Test-Path (Join-Path $dir "server\local-bridge.js")) { return $dir }
        $dir = Split-Path $dir -Parent
    }
    return $null
}

function Test-Install {
    $root = Get-InstallRoot
    if (-not $root) { return $false }
    return ((Test-Path "$root\static\index.html") -and (Test-Path "$root\node_modules\selfsigned\package.json"))
}

function Test-Winget { return [bool](Get-Command winget -ErrorAction SilentlyContinue) }

function Get-Status {
    return @{ Node = Test-Node; WebView2 = Test-WebView2; Install = Test-Install; Winget = Test-Winget; TcpReceiver = (Test-TcpReceiverServer) }
}

function Refresh-Path {
    $env:Path = [Environment]::GetEnvironmentVariable("Path", "Machine") + ";" +
                [Environment]::GetEnvironmentVariable("Path", "User")
}

function Show-Status {
    $st = Get-Status
    Clear-Host

    # Cabecera con icono ASCII
    Write-Host "╔════════════════════════════════════════════════════╗" -ForegroundColor Yellow
    Write-Host "║                                                   ║" -ForegroundColor Yellow
    Write-Host "║   ██████╗  ██████╗ ███╗   ██╗██╗███████╗██╗   ██╗   ║" -ForegroundColor Yellow
    Write-Host "║   ██╔══██╗██╔═══██╗████╗  ██║██║██╔════╝██║   ██║   ║" -ForegroundColor Yellow
    Write-Host "║   ██████╔╝██║   ██║██╔██╗ ██║██║█████╗   ██║   ██║   ║" -ForegroundColor Yellow
    Write-Host "║   ██╔═══╝ ██║   ██║██║╚██╗██║██║██╔══╝   ╚██╗ ██╔╝   ║" -ForegroundColor Yellow
    Write-Host "║   ██║     ╚██████╔╝██║ ╚████║██║███████╗ ╚████╔╝    ║" -ForegroundColor Yellow
    Write-Host "║   ╚═╝      ╚═════╝ ╚═╝  ╚═══╝╚═╝╚══════╝  ╚═══╝     ║" -ForegroundColor Yellow
    Write-Host "║                                                   ║" -ForegroundColor Yellow
    Write-Host "║   multiLector Bridge — Verificación de requisitos   ║" -ForegroundColor Yellow
    Write-Host "╚════════════════════════════════════════════════════╝" -ForegroundColor Yellow
    Write-Host ""

    function Row($ok, $label, $extra) {
        if ($ok) { Write-Host "  [  OK  ] " -ForegroundColor Green -NoNewline }
        else     { Write-Host "  [FALTA ] " -ForegroundColor Red -NoNewline }
        Write-Host $label -NoNewline
        if ($extra) { Write-Host " ($extra)" -ForegroundColor DarkGray -NoNewline }
        Write-Host ""
    }

    # Detalle de Node: ruta y versión si se encontró
    $nodeExtra = ""
    if ($st.Node) {
        $nodePath = Get-Command node -ErrorAction SilentlyContinue
        if (-not $nodePath) {
            $rutas = @(
                "C:\Program Files\nodejs\node.exe",
                "C:\Program Files (x86)\nodejs\node.exe",
                "$env:LOCALAPPDATA\Programs\nodejs\node.exe",
                "$env:USERPROFILE\AppData\Local\Programs\nodejs\node.exe"
            )
            foreach ($r in $rutas) { if (Test-Path $r) { $nodePath = $r; break } }
        }
        if ($nodePath) {
            $nodeVer = & $nodePath --version 2>$null
            $nodeExtra = "$nodePath ($nodeVer)"
        } else {
            $nodeExtra = "(en PATH)"
        }
    }

    # Detalle de WebView2: dónde se encontró
    $wv2Extra = ""
    if ($st.WebView2) {
        if ($env:WEBVIEW2_BROWSER_EXECUTABLE_FOLDER) {
            $wv2Extra = "$env:WEBVIEW2_BROWSER_EXECUTABLE_FOLDER"
        } else {
            $wv2Extra = "(registro o Edge)"
        }
    }

    Row $st.Node     "Node.js 18 o superior"     $nodeExtra
    Row $st.WebView2 "Microsoft Edge WebView2 Runtime"   $wv2Extra
    Row $st.Install  "Instalación completa (server/ static/ node_modules/)"
    Write-Host ""

    # tcpReceiverServer es opcional
    $tcp = $st.TcpReceiver
    if ($tcp.Installed) {
        $tcpExtra = if ($tcp.Running) { "proceso activo" } else { "instalado, no activo" }
        Write-Host "  [  OK  ] tcpReceiverServer ($tcpExtra)" -ForegroundColor Green
    } else {
        Write-Host "  [  --   ] tcpReceiverServer no instalado (opcional)" -ForegroundColor DarkYellow
    }
    Write-Host ""

    if ($st.Winget) { Write-Host "  [  OK  ] winget (para instalar desde aquí)" -ForegroundColor Green }
    else            { Write-Host "  [  --   ] winget no disponible (opción 3 lo instala)" -ForegroundColor DarkYellow }
    Write-Host ""
}

function Install-WithWinget($id, $name) {
    if (-not (Test-Winget)) {
        Write-Host ""
        Write-Host "  winget no está disponible. Usa la opción 3 primero." -ForegroundColor Red
        Read-Host "  Pulsa Enter para continuar" | Out-Null
        return
    }
    Write-Host ""
    Write-Host "  Instalando $name ..." -ForegroundColor Cyan
    winget install --id $id --source winget -e --silent --accept-package-agreements --accept-source-agreements
    Write-Host ""
    Write-Host "  winget terminó con código $LASTEXITCODE" -ForegroundColor Cyan
    Refresh-Path
    Read-Host "  Pulsa Enter para continuar" | Out-Null
}

function Install-WingetModule {
    Write-Host ""
    if (-not (([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator))) {
        Write-Host "  Requiere PowerShell como Administrador." -ForegroundColor Red
        Write-Host "  Ejecuta en una consola admin:" -ForegroundColor Yellow
        Write-Host "    Install-PackageProvider -Name NuGet -Force" -ForegroundColor White
        Write-Host "    Install-Module Microsoft.WinGet.Client -Force -Repository PSGallery" -ForegroundColor White
        Write-Host "    Repair-WinGetPackageManager -AllUsers" -ForegroundColor White
    } else {
        Write-Host "  Instalando el módulo de WinGet (puede tardar) ..." -ForegroundColor Cyan
        Install-PackageProvider -Name NuGet -Force | Out-Null
        Install-Module -Name Microsoft.WinGet.Client -Force -Repository PSGallery | Out-Null
        Repair-WinGetPackageManager -AllUsers
        Write-Host "  Listo." -ForegroundColor Green
    }
    Read-Host "  Pulsa Enter para continuar" | Out-Null
}

function Show-FixedVersionGuide {
    Clear-Host
    Write-Host "╔════════════════════════════════════════════════════╗" -ForegroundColor Yellow
    Write-Host "║   WebView2 Fixed Version (para equipos sin red)   ║" -ForegroundColor Yellow
    Write-Host "╚════════════════════════════════════════════════════╝" -ForegroundColor Yellow
    Write-Host @"

  1. Descarga el .cab desde la página oficial de Microsoft Edge
     WebView2 Developer → sección "Fixed Version"
     (ej. versión 158.0.4370.61, arquitectura x64).

  2. PowerShell COMO ADMINISTRADOR, en la carpeta del .cab:

     New-Item -ItemType Directory -Path "C:\WebView2Global" -Force | Out-Null
     `$cabFile = Get-ChildItem -Filter "Microsoft.WebView2.FixedVersionRuntime*.cab" | Select-Object -First 1
     expand `$cabFile.FullName -F:* "C:\WebView2Global"
     `$ruta = (Get-ChildItem "C:\WebView2Global" -Filter "msedgewebview2.exe" -Recurse | Select-Object -First 1).DirectoryName
     [Environment]::SetEnvironmentVariable("WEBVIEW2_BROWSER_EXECUTABLE_FOLDER", `$ruta, "Machine")

  3. Verifica antes de abrir el Bridge:

     [Environment]::GetEnvironmentVariable("WEBVIEW2_BROWSER_EXECUTABLE_FOLDER", "Machine")

  El script detecta cualquier Microsoft.WebView2.FixedVersionRuntime*.cab,
  así que sirve para cualquier versión futura.

"@ -ForegroundColor White
    Read-Host "  Pulsa Enter para volver" | Out-Null
}

# ---------- Modo silencioso (arranque del Bridge) ----------
if ($Check) {
    $st = Get-Status
    if ($st.Node -and $st.WebView2 -and $st.Install) { exit 0 }
    exit 1
}

# ---------- TUI interactivo ----------
while ($true) {
    Show-Status
    $st = Get-Status
    if ($st.Node -and $st.WebView2 -and $st.Install) {
        $tcp = $st.TcpReceiver
        if ($tcp.Installed) {
            Write-Host "  Todo listo: el Bridge arrancará normalmente." -ForegroundColor Green
            if ($tcp.Running) { Write-Host "  tcpReceiverServer está activo." -ForegroundColor Green }
            else { Write-Host "  tcpReceiverServer está instalado (inícialo manualmente)." -ForegroundColor DarkYellow }
        } else {
            Write-Host "  Todo listo: el Bridge arrancará normalmente." -ForegroundColor Green
            Write-Host "  tcpReceiverServer no está instalado (opcional)." -ForegroundColor DarkYellow
        }
        Write-Host ""
        Read-Host "  Pulsa Enter para salir" | Out-Null
        exit 0
    }
    Write-Host "  Menú:" -ForegroundColor Yellow
    Write-Host "    1) Instalar Node.js LTS (winget)"
    Write-Host "    2) Instalar Microsoft Edge WebView2 Runtime (winget)"
    Write-Host "    3) Instalar/reparar winget (PowerShell)"
    Write-Host "    4) Re-verificar"
    Write-Host "    5) Guía WebView2 Fixed Version (sin red)"
    Write-Host "    6) Instalar tcpReceiverServer (opcional, desde GitHub)"
    Write-Host "    0) Salir"
    Write-Host ""
    $opt = Read-Host "  Opción"
    switch ($opt) {
        "1" { Install-WithWinget "OpenJS.NodeJS.LTS" "Node.js LTS" }
        "2" { Install-WithWinget "Microsoft.EdgeWebView2Runtime" "WebView2 Runtime" }
        "3" { Install-WingetModule }
        "4" { }
        "5" { Show-FixedVersionGuide }
        "6" { Install-TcpReceiverServer }
        "0" {
            Clear-Host
            Write-Host "Faltan requisitos: el Bridge no podrá iniciar el puente." -ForegroundColor Red
            Write-Host "Vuelve a abrir multiLector Bridge cuando termines de instalarlos." -ForegroundColor Yellow
            Read-Host "  Pulsa Enter para salir" | Out-Null
            exit 1
        }
    }
}
