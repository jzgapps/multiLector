# multiLector — Guia del Desarrollador

Version 1.9.4 · Bridge 1.3.4

## 1. Requisitos del sistema

Para CORRER los ejecutables (sin compilar nada):

- Windows 10/11 x64.
- **Node.js 18 o superior** en el PATH (multiLector Bridge lanza `node server/local-bridge.js`; si `node` no esta en el PATH, el puente falla con "No se pudo iniciar el puente"). Instalacion directa con winget:

  ```
  winget install --id OpenJS.NodeJS.LTS --source winget -e --silent --accept-package-agreements --accept-source-agreements
  ```

- **Microsoft Edge WebView2 Runtime** (es el motor de la ventana del Bridge; Windows 11 ya lo trae, Windows 10 puede no tenerlo). Instalar con winget:

  ```
  winget install --id Microsoft.EdgeWebView2Runtime --source winget -e --silent --accept-package-agreements --accept-source-agreements
  ```

  Si la maquina no tiene winget, instalar el modulo primero con PowerShell:

  ```powershell
  $progressPreference = 'silentlyContinue'
  Write-Host "Instalando el modulo de WinGet..."
  Install-PackageProvider -Name NuGet -Force | Out-Null
  Install-Module -Name Microsoft.WinGet.Client -Force -Repository PSGallery | Out-Null
  Write-Host "Configurando WinGet..."
  Repair-WinGetPackageManager -AllUsers
  Write-Host "Listo."
  ```

  El MSI descarga WebView2 automaticamente durante la instalacion si falta y hay red. Si no hay red (entornos aislados), ver la seccion 8 (instalacion manual con el paquete .cab).

- **tcpReceiverServer (opcional)**: app de Windows que recibe datos por TCP y los pega en el destino (simula Enter tras pegar cuando el mensaje termina en `\n`). El TUI del Bridge puede instalarla desde https://github.com/jzgapps/tcpReceiverServer (ultimo release, MSI `tcpReceiverServer_x.y.z_x64_en-US.msi`). Se instala en `C:\Program Files\tcpReceiverServer\tcpReceiverServer.exe`. Tras la instalacion, el Bridge lo ejecuta automaticamente; debes activarlo manualmente en su interfaz. **No es necesario para usar multiLector**.

- Red local (WiFi/Ethernet) con IP privada (192.x / 10.x / 172.x) y el equipo destino (receptor TCP) encendido en la misma red.
- Firewall de Windows: permite trafico entrante en el puerto HTTPS efimero del puente y salida TCP al puerto destino (ej. 57892).

No hace falta: Visual Studio, Rust, ni cuenta de Vercel/GitHub para usar el sistema. **Tampoco hace falta clonar el repo en una maquina con el MSI instalado**: el instalador lleva `server/local-bridge.js`, `static/` y `node_modules/` junto al .exe (ver seccion 5).

**Verificacion automatica al abrir el Bridge**: `main.rs` comprueba en silencio Node.js 18+, WebView2 y la instalacion completa antes de crear la ventana. Si falta algo, se abre una consola con el TUI `setup/req-check.ps1` (PowerShell, no necesita Node) que permite instalar Node LTS o WebView2 con winget, repairar winget, consultar la guia Fixed Version (seccion 8), instalar tcpReceiverServer (opcional) y re-verificar; el Bridge solo continua cuando todo este en verde. Modo script: `req-check.ps1 -Check` (silencioso, exit 0 = OK). tcpReceiverServer es opcional: no bloquea el arranque si falta.

## 2. Correr el sistema (modo usuario)

1. Instalar el MSI desde la release de GitHub (`multiLector Bridge_x.y.z_x64_en-US.msi`).
2. Abrir multiLector Bridge, ajustar **Espera entre lecturas (ms)** si hace falta (por defecto 800) y pulsar **Iniciar puente**.
3. Escanear el QR con el celular (misma WiFi), aceptar el certificado.
4. Configurar IP/puerto del destino TCP en el modal (se guarda en localStorage).
5. Boton **Leer** para escanear, o **Simular bascula**. Al enviar se reproduce un breve beep (activable/desactivable con el boton **Sonido** en la barra superior).

## 3. Correr el sistema (modo manual / desarrollo)

```bash
git clone https://github.com/jzgapps/multiLector.git
cd multiLector
npm install
node server/local-bridge.js --port 8443 --cooldown 800
```

Abrir `https://<IP-local>:8443` en el navegador (aceptar certificado).

Parametros de `server/local-bridge.js`:

- `--port <n>` - puerto HTTPS (defecto 8443 o variable `PORT`).
- `--host <ip>` - interfaz de escucha (defecto 0.0.0.0).
- `--cooldown <ms>` - espera entre envios del mismo codigo (defecto 800, 0 desactiva).

Endpoints que expone:

- `GET /` y archivos estaticos de `static/` (la app).
- `GET /api/config` - estado del puente (para la UI del Bridge).
- `POST /api/tcp` con `{ip, port, data}` - reenvia `data` por TCP al destino; responde `{sent: n}` o `{dedup: true}` si el mismo dato llego dentro del cooldown.

## 4. Compilar el Bridge (MSI)

```bash
cd bridge-app
npm install          # una vez: instala @tauri-apps/cli
npx tauri build      # genera exe + MSI
```

Salidas:

- Exe: `bridge-app/src-tauri/target/release/bridge-app.exe`
- MSI: `bridge-app/src-tauri/target/release/bundle/msi/multiLector Bridge_<version>_x64_en-US.msi`

La version sale de `bridge-app/src-tauri/tauri.conf.json` (`version`) que debe coincidir con `Cargo.toml` (`version`). Actualizar ambas al hacer release.

Requisitos de compilacion: Rust stable (`rustup`), MSVC Build Tools de Visual Studio (componentes "C++ build tools" y Windows SDK). `npx tauri build` compila en modo release y empaqueta con WiX (candle/light, que el CLI de Tauri descarga solo).

Desarrollo con recarga en vivo: `npx tauri dev` (abre la ventana con el frontend de `../src`).

## 5. Estructura del repo y del instalador

- `static/` - frontend de la app (index.html, app.js, style.css, vendor/zxing.min.js). **La seccion lector de camara de `static/app.js` no se toca**: es la referencia v1.4.1-funcional (ver AGENTS.md).
- `server/local-bridge.js` - puente HTTPS + TCP (Node.js; su unica dependencia externa es `selfsigned` + su arbol: 22 paquetes, ~6 MB).
- `bridge-app/` - launcher Tauri 2 (Rust) que arranca/detiene el puente, bandeja del sistema y menues.
  - `src/` - UI del launcher (index.html, app.js, style.css, vendor/qrcode.js).
  - `setup/req-check.ps1` - verificacion de requisitos + TUI de consola (se abre si falta Node/WebView2).
  - `src-tauri/src/main.rs` - comandos `start_bridge`/`stop_bridge`/`get_config`, tray, menu y la verificacion de requisitos previa al arranque.
  - `src-tauri/tauri.conf.json` - `bundle.resources` empaqueta en el MSI: `server/*.js`, `static/`, `setup/req-check.ps1` y los 22 paquetes de `node_modules/`.
- `api/tcp.js` - proxy TCP (legado Vercel; el sistema corre local, no se usa en produccion).
- `GUIA-USUARIO.md` / `GUIA-DESARROLLADOR.md` - fuentes de los PDF (generados con `node generate-pdf.js`).
- `MEMORY.md` - memoria y historial. `AGENTS.md` - reglas del proyecto.

Layout que deja el MSI en la raiz de instalacion (junto al .exe):

```
C:\Program Files\multiLector Bridge\
  bridge-app.exe
  server\local-bridge.js
  setup\req-check.ps1
  static\...
  node_modules\... (selfsigned + arbol)
```

Orden de busqueda de `find_multilector_dir()` en `main.rs` (primero que encuentre `server/local-bridge.js` gana):

1. Carpeta del exe (la instalacion; siempre existe con el MSI completo).
2. Directorio de trabajo del proceso.
3. `%USERPROFILE%\multiLector` (copia manual del repo, si existe).

Certificados: en el repo/desarrollo usa `server/.cert/`; **nunca** en Program Files (aunque haya permisos de escritura): ahi el puente usa `%USERPROFILE%\.multilector\cert` para que la desinstalacion no deje archivos sueltos. Se genera en el primer arranque y se reutiliza.

Desinstalacion: el MSI borra todo lo que instala. Como el certificado se guarda en %USERPROFILE%\.multilector\cert (no en Program Files), no quedan archivos desconocidos y la carpeta C:\Program Files\multiLector Bridge se elimina por completo. **Cerrar la app (Archivo > Salir) antes de desinstalar** para que ningún archivo quede bloqueado; si la app esta abierta, los archivos bloqueados se programan para borrar al reiniciar (comportamiento estandar de Windows).

## 6. Pruebas basicas

- Cooldown: arrancar el puente y POSTear dos veces el mismo `{ip, port, data}` a `/api/tcp`; la segunda debe responder `{"dedup":true}` y el receptor TCP debe recibir el dato una sola vez.
- Lector: servir por HTTPS y escanear un EAN-13/Code128/QR reales.
- Bandeja: X -> la app sigue viva y el puerto HTTPS responde; Archivo -> Salir mata app y node (`taskkill /T /F`).
- Version: comprobar `FileVersion` del exe instalado y el badge en la UI.
- Requisitos: `powershell -File setup\req-check.ps1 -Check` debe salir 0; con un PATH sin `node` debe salir 1 y el Bridge debe abrir la consola del TUI. Para probarlo manualmente, ejecuta PowerShell como Administrador:
  `powershell.exe -NoProfile -ExecutionPolicy Bypass -File ".\req-check.ps1"`
- tcpReceiverServer (opcional): en el TUI, opcion 6, descarga e instala el ultimo release de https://github.com/jzgapps/tcpReceiverServer y ejecuta `tcpReceiverServer.exe`; el usuario lo activa manualmente.
- Desinstalar: con el puente en marcha, desinstalar desde Programas y características; al terminar no debe quedar `C:\Program Files\multiLector Bridge` ni registro de desinstalacion.
- Upgrade: instalar la version nueva sobre la anterior; los archivos nuevos deben quedar intactos (no los borra la limpieza de la version anterior).

## 7. Release

1. Subir versiones: `static/app.js` (APP_VERSION) + `static/index.html` (badge) + `tauri.conf.json` + `Cargo.toml` + footer de `bridge-app/src/index.html`.
2. Regenerar PDFs: `node generate-pdf.js`.
3. Compilar: `cd bridge-app && npx tauri build`.
4. Commit + tag `v<app>` + push.
5. `gh release create v<app> "<MSI>" GUIA-USUARIO.pdf GUIA-DESARROLLADOR.pdf --title ... --notes ...`.

Rollback: el tag anterior de la release estable mas reciente (ver MEMORY.md).

## 8. Si falla la instalacion de WebView2 (guia manual, Fixed Version)

Para entornos aislados, sin red o sin winget, instalar WebView2 Runtime manualmente con el paquete portatil .cab:

**Paso 1 - Descargar el .cab**

1. Ir a la pagina oficial de descargas de Microsoft Edge WebView2 Developer.
2. Bajar hasta la seccion "Download the WebView2 Runtime -> Fixed Version".
3. Seleccionar la version deseada (ej. 158.0.4370.61) y la arquitectura (x64).
4. Pulsar Download para guardar el archivo `.cab` en Descargas.

**Paso 2 - Extraer y registrar la variable de entorno global** (PowerShell como Administrador):

```powershell
# 1. Crear carpeta destino y extraer el contenido del .cab
New-Item -ItemType Directory -Path "C:\WebView2Global" -Force | Out-Null
$cabFile = Get-ChildItem -Filter "Microsoft.WebView2.FixedVersionRuntime*.cab" | Select-Object -First 1
expand $cabFile.FullName -F:* "C:\WebView2Global"

# 2. Localizar la subcarpeta donde esta msedgewebview2.exe
$rutaBinarios = (Get-ChildItem -Path "C:\WebView2Global" -Filter "msedgewebview2.exe" -Recurse | Select-Object -First 1).DirectoryName

# 3. Registrar la variable de entorno a nivel global (Machine) y en la sesion actual (Process)
[Environment]::SetEnvironmentVariable("WEBVIEW2_BROWSER_EXECUTABLE_FOLDER", $rutaBinarios, "Machine")
[Environment]::SetEnvironmentVariable("WEBVIEW2_BROWSER_EXECUTABLE_FOLDER", $rutaBinarios, "Process")

Write-Host "WebView2 global configurado correctamente en: $rutaBinarios"
```

El script detecta automaticamente cualquier `Microsoft.WebView2.FixedVersionRuntime*.cab` de la carpeta, asi que sirve para cualquier version futura.

**Paso 3 - Verificar** antes de abrir la aplicacion:

```powershell
[Environment]::GetEnvironmentVariable("WEBVIEW2_BROWSER_EXECUTABLE_FOLDER", "Machine")
```

Resultado esperado: la ruta completa hacia la carpeta de binarios dentro de `C:\WebView2Global`.

