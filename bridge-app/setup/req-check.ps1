# req-check.ps1
# Verificacion de requisitos de multiLector Bridge.
# -Check: modo silencioso (exit 0 = OK, exit 1 = faltan requisitos).
# Sin argumentos: menu interactivo para revisar e instalar dependencias.

[CmdletBinding()]
param(
    [switch]$Check
)

$ErrorActionPreference = "Continue"

$WebView2Id = "{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}"
$TcpReceiverServerDir = Join-Path $env:ProgramFiles "tcpReceiverServer"
$TcpReceiverServerExe = Join-Path $TcpReceiverServerDir "tcp_receiver_server.exe"

# ---------------------------------------------------------------------------
# Utilidades
# ---------------------------------------------------------------------------

function Refresh-Path {
    $machinePath = [Environment]::GetEnvironmentVariable("Path", "Machine")
    $userPath = [Environment]::GetEnvironmentVariable("Path", "User")

    $parts = @($machinePath, $userPath) | Where-Object { -not [string]::IsNullOrWhiteSpace($_) }
    $env:Path = $parts -join ";"
}

function Get-NodeExecutable {
    Refresh-Path

    $command = Get-Command "node.exe" -CommandType Application -ErrorAction SilentlyContinue |
        Select-Object -First 1

    if ($command) {
        return $command.Source
    }

    $paths = @(
        (Join-Path $env:ProgramFiles "nodejs\node.exe"),
        (Join-Path ${env:ProgramFiles(x86)} "nodejs\node.exe"),
        (Join-Path $env:LOCALAPPDATA "Programs\nodejs\node.exe"),
        (Join-Path $env:APPDATA "npm\node.exe")
    )

    foreach ($path in $paths) {
        if ($path -and (Test-Path -LiteralPath $path -PathType Leaf)) {
            return $path
        }
    }

    return $null
}

function Test-Node {
    $nodePath = Get-NodeExecutable
    if (-not $nodePath) {
        return $false
    }

    try {
        $versionOutput = & $nodePath --version 2>$null
        if ("$versionOutput" -match '^v(\d+)\.') {
            return ([int]$Matches[1] -ge 18)
        }
    }
    catch {
        return $false
    }

    return $false
}

function Get-WebView2Executable {
    # 1. Variable de entorno de la sesion.
    $folders = @()

    if ($env:WEBVIEW2_BROWSER_EXECUTABLE_FOLDER) {
        $folders += $env:WEBVIEW2_BROWSER_EXECUTABLE_FOLDER
    }

    # 2. Variables persistentes de usuario y equipo.
    foreach ($scope in @("User", "Machine")) {
        $value = [Environment]::GetEnvironmentVariable(
            "WEBVIEW2_BROWSER_EXECUTABLE_FOLDER",
            $scope
        )
        if ($value) {
            $folders += $value
        }
    }

    foreach ($folder in ($folders | Select-Object -Unique)) {
        $exe = Join-Path $folder "msedgewebview2.exe"
        if (Test-Path -LiteralPath $exe -PathType Leaf) {
            return $exe
        }
    }

    # 3. Registro del runtime Evergreen.
    $registryKeys = @(
        "HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\$WebView2Id",
        "HKLM:\SOFTWARE\Microsoft\EdgeUpdate\Clients\$WebView2Id",
        "HKCU:\SOFTWARE\Microsoft\EdgeUpdate\Clients\$WebView2Id"
    )

    foreach ($key in $registryKeys) {
        $properties = Get-ItemProperty -LiteralPath $key -ErrorAction SilentlyContinue
        if ($properties -and $properties.pv -and $properties.pv -ne "0.0.0.0") {
            # El registro confirma la instalacion del runtime Evergreen.
            return "Registro WebView2 ($($properties.pv))"
        }
    }

    # 4. Rutas habituales del runtime. No se considera suficiente tener Edge.
    $programRoots = @($env:ProgramFiles, ${env:ProgramFiles(x86)}) |
        Where-Object { $_ } |
        Select-Object -Unique

    foreach ($root in $programRoots) {
        $runtimeRoot = Join-Path $root "Microsoft\EdgeWebView\Application"

        if (Test-Path -LiteralPath $runtimeRoot -PathType Container) {
            $runtimeExe = Get-ChildItem -LiteralPath $runtimeRoot `
                -Filter "msedgewebview2.exe" -File -Recurse -ErrorAction SilentlyContinue |
                Select-Object -First 1

            if ($runtimeExe) {
                return $runtimeExe.FullName
            }
        }
    }

    return $null
}

function Test-WebView2 {
    return [bool](Get-WebView2Executable)
}

function Test-TcpReceiverServer {
    $installed = Test-Path -LiteralPath $TcpReceiverServerExe -PathType Leaf
    $running = $false

    if ($installed) {
        $process = Get-Process -Name "tcp_receiver_server" -ErrorAction SilentlyContinue |
            Select-Object -First 1
        $running = [bool]$process
    }

    return @{
        Installed = $installed
        Running   = $running
    }
}

function Get-InstallRoot {
    $directory = $PSScriptRoot

    for ($i = 0; $i -lt 10 -and $directory; $i++) {
        $bridgeFile = Join-Path $directory "server\local-bridge.js"

        if (Test-Path -LiteralPath $bridgeFile -PathType Leaf) {
            return $directory
        }

        $parent = Split-Path -Path $directory -Parent
        if (-not $parent -or $parent -eq $directory) {
            break
        }

        $directory = $parent
    }

    return $null
}

function Test-Install {
    $root = Get-InstallRoot
    if (-not $root) {
        return $false
    }

    $requiredFiles = @(
        (Join-Path $root "server\local-bridge.js"),
        (Join-Path $root "static\index.html"),
        (Join-Path $root "node_modules\selfsigned\package.json")
    )

    foreach ($file in $requiredFiles) {
        if (-not (Test-Path -LiteralPath $file -PathType Leaf)) {
            return $false
        }
    }

    return $true
}

function Test-Winget {
    return [bool](Get-Command "winget.exe" -CommandType Application -ErrorAction SilentlyContinue)
}

function Get-Status {
    return @{
        Node        = Test-Node
        WebView2    = Test-WebView2
        Install     = Test-Install
        Winget      = Test-Winget
        TcpReceiver = Test-TcpReceiverServer
    }
}

# ---------------------------------------------------------------------------
# Instalacion de tcpReceiverServer desde el ultimo release de GitHub
# ---------------------------------------------------------------------------

function Get-TcpReceiverServerRelease {
    $uri = "https://api.github.com/repos/jzgapps/tcpReceiverServer/releases/latest"

    try {
        return Invoke-RestMethod -Uri $uri -Method Get -TimeoutSec 20 `
            -Headers @{ "User-Agent" = "multiLector-Bridge-req-check" } `
            -ErrorAction Stop
    }
    catch {
        Write-Host "No se pudo consultar GitHub: $($_.Exception.Message)" -ForegroundColor Red
        return $null
    }
}

function Install-TcpReceiverServer {
    Write-Host ""
    Write-Host "Consultando el ultimo release de tcpReceiverServer..." -ForegroundColor Cyan

    $release = Get-TcpReceiverServerRelease
    if (-not $release) {
        Read-Host "Pulsa Enter para continuar" | Out-Null
        return
    }

    # Se selecciona el MSI x64 publicado realmente en el release.
    $asset = $release.assets |
        Where-Object {
            $_.name -match '(?i)\.msi$' -and
            $_.name -match '(?i)(x64|amd64|64)'
        } |
        Select-Object -First 1

    if (-not $asset) {
        Write-Host "El release $($release.tag_name) no contiene un MSI x64 reconocible." -ForegroundColor Red
        Write-Host "Consulta los instaladores publicados en:" -ForegroundColor Yellow
        Write-Host $release.html_url -ForegroundColor Cyan
        Read-Host "Pulsa Enter para continuar" | Out-Null
        return
    }

    $msiPath = Join-Path $env:TEMP $asset.name

    Write-Host "Version: $($release.tag_name)" -ForegroundColor Cyan
    Write-Host "Descargando: $($asset.name)" -ForegroundColor Cyan

    try {
        Invoke-WebRequest -Uri $asset.browser_download_url -OutFile $msiPath `
            -TimeoutSec 180 -ErrorAction Stop
    }
    catch {
        Write-Host "Error al descargar el instalador: $($_.Exception.Message)" -ForegroundColor Red
        Read-Host "Pulsa Enter para continuar" | Out-Null
        return
    }

    if (-not (Test-Path -LiteralPath $msiPath -PathType Leaf)) {
        Write-Host "No se encontro el archivo descargado." -ForegroundColor Red
        Read-Host "Pulsa Enter para continuar" | Out-Null
        return
    }

    Write-Host "Instalando tcpReceiverServer..." -ForegroundColor Cyan
    Write-Host "Si Windows solicita permisos, acepta la elevacion correspondiente." -ForegroundColor Yellow

    try {
        $arguments = @("/i", "`"$msiPath`"", "/passive", "/norestart")
        $process = Start-Process -FilePath "msiexec.exe" `
            -ArgumentList $arguments -Wait -PassThru -ErrorAction Stop

        if ($process.ExitCode -notin @(0, 3010)) {
            throw "msiexec termino con el codigo $($process.ExitCode)."
        }

        Write-Host "Instalacion completada." -ForegroundColor Green

        if (Test-Path -LiteralPath $TcpReceiverServerExe -PathType Leaf) {
            Start-Process -FilePath $TcpReceiverServerExe -ErrorAction Stop
            Write-Host "tcpReceiverServer se ha iniciado." -ForegroundColor Green
        }
        else {
            Write-Host "No se encontro el ejecutable en la ruta esperada:" -ForegroundColor Yellow
            Write-Host $TcpReceiverServerExe
            Write-Host "Comprueba la carpeta de instalacion del producto." -ForegroundColor Yellow
        }
    }
    catch {
        Write-Host "Error durante la instalacion: $($_.Exception.Message)" -ForegroundColor Red
    }
    finally {
        if (Test-Path -LiteralPath $msiPath) {
            Remove-Item -LiteralPath $msiPath -Force -ErrorAction SilentlyContinue
        }
    }

    Read-Host "Pulsa Enter para continuar" | Out-Null
}

# ---------------------------------------------------------------------------
# Interfaz
# ---------------------------------------------------------------------------

function Show-Status {
    $status = Get-Status
    Clear-Host

    # Encabezado MULTILECTOR en arte de bloques, conservando el formato original.
    Write-Host "+----------------------------------------------------------+" -ForegroundColor Yellow
    Write-Host "|       █ █ █ █ █   ███ ███ █   ███ ███ ███ ███ ██         |" -ForegroundColor Yellow
    Write-Host "|       ███ █ █ █    █   █  █   █   █    █  █ █ █ █        |" -ForegroundColor Yellow
    Write-Host "|       ███ █ █ █    █   █  █   ██  █    █  █ █ ██         |" -ForegroundColor Yellow
    Write-Host "|       █ █ █ █ █    █   █  █   █   █    █  █ █ █ █        |" -ForegroundColor Yellow
    Write-Host "|       █ █ ███ ███  █  ███ ███ ███ ███  █  ███ █ █        |" -ForegroundColor Yellow
    Write-Host "|                    multiLector Bridge                    |" -ForegroundColor Yellow
    Write-Host "|                Verificacion de requisitos                |" -ForegroundColor Yellow
    Write-Host "+----------------------------------------------------------+" -ForegroundColor Yellow
    Write-Host ""
    $nodeExtra = ""
    $nodePath = Get-NodeExecutable
    if ($nodePath) {
        try {
            $nodeVersion = & $nodePath --version 2>$null
            $nodeExtra = "$nodePath ($nodeVersion)"
        }
        catch {
            $nodeExtra = $nodePath
        }
    }

    $webViewExtra = Get-WebView2Executable
    if (-not $webViewExtra -and $status.WebView2) {
        $webViewExtra = "Detectado"
    }

    function Write-StatusRow {
        param(
            [bool]$Ok,
            [string]$Label,
            [string]$Extra = ""
        )

        if ($Ok) {
            Write-Host " [ OK ] " -ForegroundColor Green -NoNewline
        }
        else {
            Write-Host " [FALTA] " -ForegroundColor Red -NoNewline
        }

        Write-Host $Label -NoNewline

        if ($Extra) {
            Write-Host " ($Extra)" -ForegroundColor DarkGray -NoNewline
        }

        Write-Host ""
    }

    Write-StatusRow -Ok $status.Node -Label "Node.js 18 o superior" -Extra $nodeExtra
    Write-StatusRow -Ok $status.WebView2 -Label "Microsoft Edge WebView2 Runtime" -Extra "$webViewExtra"
    Write-StatusRow -Ok $status.Install -Label "Instalacion completa (server, static y dependencias)"
    Write-Host ""

    $tcp = $status.TcpReceiver
    if ($tcp.Installed) {
        $tcpExtra = if ($tcp.Running) { "proceso activo" } else { "instalado, no activo" }
        Write-Host " [ OK ] tcpReceiverServer ($tcpExtra)" -ForegroundColor Green
    }
    else {
        Write-Host " [ -- ] tcpReceiverServer no instalado (opcional)" -ForegroundColor DarkYellow
    }

    if ($status.Winget) {
        Write-Host " [ OK ] winget disponible" -ForegroundColor Green
    }
    else {
        Write-Host " [ -- ] winget no disponible" -ForegroundColor DarkYellow
    }

    Write-Host ""
    return $status
}

function Install-WithWinget {
    param(
        [Parameter(Mandatory = $true)][string]$Id,
        [Parameter(Mandatory = $true)][string]$Name
    )

    if (-not (Test-Winget)) {
        Write-Host "WinGet no esta disponible. Usa la opcion 3 para intentar repararlo." -ForegroundColor Red
        Read-Host "Pulsa Enter para continuar" | Out-Null
        return
    }

    Write-Host ""
    Write-Host "Instalando $Name..." -ForegroundColor Cyan

    try {
        & winget.exe install --id $Id --source winget --exact --silent `
            --accept-package-agreements --accept-source-agreements

        $exitCode = $LASTEXITCODE

        if ($exitCode -eq 0) {
            Write-Host "$Name se instalo correctamente." -ForegroundColor Green
        }
        elseif ($exitCode -eq -1978335189) {
            Write-Host "$Name ya parece estar instalado." -ForegroundColor Yellow
        }
        else {
            Write-Host "WinGet termino con el codigo $exitCode." -ForegroundColor Red
        }
    }
    catch {
        Write-Host "No se pudo ejecutar WinGet: $($_.Exception.Message)" -ForegroundColor Red
    }

    Refresh-Path
    Read-Host "Pulsa Enter para continuar" | Out-Null
}

function Install-WingetModule {
    Write-Host ""

    $identity = [Security.Principal.WindowsIdentity]::GetCurrent()
    $principal = New-Object Security.Principal.WindowsPrincipal($identity)
    $isAdmin = $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)

    if (-not $isAdmin) {
        Write-Host "Esta operacion requiere PowerShell como Administrador." -ForegroundColor Red
        Write-Host "Abre PowerShell como administrador y ejecuta:" -ForegroundColor Yellow
        Write-Host "  Install-PackageProvider -Name NuGet -Force" -ForegroundColor White
        Write-Host "  Install-Module Microsoft.WinGet.Client -Force -Repository PSGallery" -ForegroundColor White
        Write-Host "  Repair-WinGetPackageManager -AllUsers" -ForegroundColor White
    }
    else {
        try {
            Write-Host "Instalando o reparando WinGet..." -ForegroundColor Cyan

            Install-PackageProvider -Name NuGet -Force -ErrorAction Stop | Out-Null
            Install-Module -Name Microsoft.WinGet.Client -Force `
                -Repository PSGallery -ErrorAction Stop

            Import-Module Microsoft.WinGet.Client -ErrorAction Stop

            if (Get-Command Repair-WinGetPackageManager -ErrorAction SilentlyContinue) {
                Repair-WinGetPackageManager -AllUsers -ErrorAction Stop
                Write-Host "Proceso de reparacion completado." -ForegroundColor Green
            }
            else {
                Write-Host "El modulo no proporciono Repair-WinGetPackageManager." -ForegroundColor Yellow
            }
        }
        catch {
            Write-Host "No se pudo reparar WinGet: $($_.Exception.Message)" -ForegroundColor Red
        }
    }

    Refresh-Path
    Read-Host "Pulsa Enter para continuar" | Out-Null
}

function Show-FixedVersionGuide {
    Clear-Host

    Write-Host "============================================================" -ForegroundColor Yellow
    Write-Host "       WebView2 Fixed Version (equipos sin internet)" -ForegroundColor Yellow
    Write-Host "============================================================" -ForegroundColor Yellow

    @"
1. Descarga el paquete Fixed Version desde la pagina oficial
   de Microsoft Edge WebView2, seleccionando la arquitectura x64.

2. Abre PowerShell como ADMINISTRADOR en la carpeta donde
   descargaste el paquete .cab.

3. Ejecuta:

   New-Item -ItemType Directory -Path 'C:\WebView2Global' -Force | Out-Null

   `$cabFile = Get-ChildItem -Filter 'Microsoft.WebView2.FixedVersionRuntime*.cab' |
       Select-Object -First 1

   if (-not `$cabFile) {
       throw 'No se encontro el paquete CAB.'
   }

   expand.exe `$cabFile.FullName -F:* 'C:\WebView2Global'

   `$exe = Get-ChildItem 'C:\WebView2Global' -Filter 'msedgewebview2.exe' -Recurse |
       Select-Object -First 1

   if (-not `$exe) {
       throw 'No se encontro msedgewebview2.exe.'
   }

   [Environment]::SetEnvironmentVariable(
       'WEBVIEW2_BROWSER_EXECUTABLE_FOLDER',
       `$exe.DirectoryName,
       'Machine'
   )

4. Cierra y vuelve a abrir el Bridge para que detecte la variable.

NOTA: la variable debe apuntar a la carpeta que contiene
msedgewebview2.exe, no al archivo ejecutable.
"@ | Write-Host -ForegroundColor White

    Read-Host "Pulsa Enter para volver" | Out-Null
}

# ---------------------------------------------------------------------------
# Modo silencioso
# ---------------------------------------------------------------------------

if ($Check) {
    $status = Get-Status

    if ($status.Node -and $status.WebView2 -and $status.Install) {
        exit 0
    }

    exit 1
}

# ---------------------------------------------------------------------------
# Menu interactivo
# ---------------------------------------------------------------------------

while ($true) {
    $status = Show-Status

    if ($status.Node -and $status.WebView2 -and $status.Install) {
        Write-Host "Todos los requisitos obligatorios estan listos." -ForegroundColor Green

        if ($status.TcpReceiver.Installed) {
            if ($status.TcpReceiver.Running) {
                Write-Host "tcpReceiverServer esta activo." -ForegroundColor Green
            }
            else {
                Write-Host "tcpReceiverServer esta instalado, pero no esta activo." -ForegroundColor Yellow
            }
        }
        else {
            Write-Host "tcpReceiverServer no esta instalado (opcional)." -ForegroundColor DarkYellow
        }

        Write-Host ""
        Read-Host "Pulsa Enter para salir" | Out-Null
        exit 0
    }

    Write-Host "Menu:" -ForegroundColor Yellow
    Write-Host "  1) Instalar Node.js LTS"
    Write-Host "  2) Instalar Microsoft Edge WebView2 Runtime"
    Write-Host "  3) Instalar o reparar WinGet"
    Write-Host "  4) Volver a verificar"
    Write-Host "  5) Guia WebView2 Fixed Version (sin internet)"
    Write-Host "  6) Instalar tcpReceiverServer (opcional)"
    Write-Host "  0) Salir"
    Write-Host ""

    $option = Read-Host "Opcion"

    switch ($option) {
        "1" {
            Install-WithWinget -Id "OpenJS.NodeJS.LTS" -Name "Node.js LTS"
        }
        "2" {
            Install-WithWinget -Id "Microsoft.EdgeWebView2Runtime" -Name "WebView2 Runtime"
        }
        "3" {
            Install-WingetModule
        }
        "4" {
            # El bucle vuelve a comprobar los requisitos.
        }
        "5" {
            Show-FixedVersionGuide
        }
        "6" {
            Install-TcpReceiverServer
        }
        "0" {
            Write-Host "Faltan requisitos. El Bridge podria no iniciar correctamente." -ForegroundColor Red
            Read-Host "Pulsa Enter para salir" | Out-Null
            exit 1
        }
        default {
            Write-Host "Opcion no valida." -ForegroundColor Yellow
            Start-Sleep -Seconds 1
        }
    }
}
