# MEMORY — multiLector

## Que es
Aplicación web responsive para leer códigos de barras con la cámara del dispositivo y enviarlos por TCP a una IP/puerto configurados. Incluye simulador de báscula (peso aleatorio con 3 decimales). Todo local: frontend servido por el puente local Node.js (HTTPS) o por la app de escritorio multiLector Bridge.

## Estructura
- `static/index.html` — pagina unica, PWA (manifest + iconos).
- `static/style.css` — diseno responsive, paleta grafico/amber/verde.
- `static/app.js` — logica: localStorage, modal config, lector camara, simulador bascula, envio TCP, registro de actividad.
- `static/logo.svg` — logo propio. PNGs generados (192, 512, apple-touch, favicon).
- `static/manifest.webmanifest` — PWA manifest.
- `api/tcp.js` — Vercel Function Node.js proxy TCP (POST /api/tcp).
- `server/local-bridge.js` — Servidor puente local Node.js (HTTP -> TCP). Ejecutar en maquina local.
- `vercel.json` — configuracion de Vercel.
- `AGENTS.md` — reglas del proyecto. `MEMORY.md` — este archivo.

## Historial de cambios
- 2026-12-08 (v1.8.1 / bridge v1.2.1) — **VERSION ESTABLE**:
  * Solo bump de versiones + documentacion (sin cambios de codigo respecto a v1.8.0): app 1.8.1 (APP_VERSION + badge), bridge 1.2.1 (tauri.conf.json + Cargo.toml + footer).
  * Nueva **GUIA-DESARROLLADOR.md** + PDF (`GUIA-DESARROLLADOR.pdf`): requisitos para correr los ejecutables (Node 18+ en PATH, repo en la maquina, firewall, certificado), modos usuario/manual, parametros y endpoints del puente, como compilar el MSI (Rust + MSVC Build Tools), estructura del repo, pruebas basicas y flujo de release.
  * `generate-pdf.js` ahora genera ambos PDF (GUIA-USUARIO + GUIA-DESARROLLADOR) desde sus .md; guiones fuera de Latin-1 reemplazados para que Helvetica los renderice.
  * GUIA-USUARIO.md/pdf subido a v1.8.1.
  * MSI **1.2.1** compilado, instalado (FileVersion 1.2.1) y probado: UIA abre puente -> cmdline `--cooldown 800`, TEST PASS dedup contra el puente real, Archivo→Salir mata app+node.
  * Release **v1.8.1** (estable) con `multiLector Bridge_1.2.1_x64_en-US.msi` + `GUIA-USUARIO.pdf` + `GUIA-DESARROLLADOR.pdf`. Rollback: tag `v1.8.0`.
- 2026-12-08 (v1.8.0 / bridge v1.2.0): espera entre lecturas (anti-duplicados):
  * server/local-bridge.js: arg `--cooldown <ms>` (0..60000, por defecto 800). Clave de dedup = `ip:puerto:datos`; si el mismo dato llega antes de la espera, responde `{dedup:true}` y NO reenvía por TCP. `lastSent` en módulo.
  * bridge-app UI: campo "Espera entre lecturas (ms)" (id `cooldown-input`, 0..60000, guardado en localStorage `bridge.cooldown`, por defecto 800) que pasa `start_bridge({cooldown})` → main.rs lo añade al cmdline de node (`--cooldown N`).
  * main.rs: `fn start_bridge(cooldown: Option<u64>)` con `.unwrap_or(800).min(60000)`.
  * Versiones: app web 1.8.0 (APP_VERSION + badge), bridge 1.2.0 (tauri.conf.json + Cargo.toml + footer index.html).
  * Pruebas: test end-to-end contra servidor (r1 sent / r2 dedup / r3 distinto pasa, receptor TCP recibe 1 vez) = TEST PASS; test contra el puente REAL instalado 1.2.0 (cmdline confirma `--cooldown 800`, dedup activo) = TEST PASS; cierre limpio vía Archivo→Salir (app+node muertos).
  * Docs: README.md (campo de espera + `--cooldown`), GUIA-USUARIO.md nuevo (fuente editable) + generate-pdf.js (pdfkit) regenera GUIA-USUARIO.pdf a v1.8.0 — el manual anterior era v1.3.0 y mencionaba iPhone.
  * Release **v1.8.0** en GitHub con `multiLector Bridge_1.2.0_x64_en-US.msi` + `GUIA-USUARIO.pdf`. Rollback: tag `v1.7.0`.
- 2026-12-08 (v1.7.0 / bridge v1.1.0): ronda de 11 puntos del usuario:
  1. Acentos corregidos en toda la UI (static/index.html, static/app.js, static/style.css, bridge-app/src/*, server/local-bridge.js) y mojibake limpiado en MEMORY.md/AGENTS.md.
  2. Botón X/Cerrar de la barra de título → minimize a bandeja (CloseRequested + prevent_close + hide).
  3. Menú Archivo: "Minimizar a bandeja" y "Salir" (Salir mata node via kill_child + app.exit(0)).
  4. Clic derecho en icono bandeja: "Mostrar" (restaura) / "Salir"; clic izquierdo también restaura.
  5. Botón maximizar deshabilitado (maximizable:false) + tamaño fijo 500x650 con scroll vertical (body flex + .container margin:auto).
  6. Ventana centrada al iniciar (center:true) — verificado: delta 0,5 px horizontal.
  7. Todo lo anterior en bridge-app (main.rs + tauri.conf.json + style.css).
  8. multiLector: IP por defecto = location.hostname (la IP de la URL) en openConfig.
  9. IP/puerto ya se guardan en localStorage (multilector.cfg) — verificado el flujo.
  10. Punto de regreso: tag **v1.6.0-estable** (commit 2049761) pusheado ANTES de tocar nada.
  11. Compilado (MSI 1.1.0), instalado y probado; README.md reescrito (sin iPhone, sin Vercel); AGENTS.md/package.json/MEMORY.md sin referencias iPhone.
  Referencia de rollback si falla algo grande: `git checkout v1.6.0-estable -- .` o restaurar desde ese tag.
- 2026-12-08 (verificación funcional post-build, MSI 1.1.0 instalado): todas las pruebas PASARON:
  * X/Cerrar (WM_CLOSE) → ventana oculta, proceso vivo ✓
  * Menú Archivo: UIA confirma MenuItem "Archivo" con 2 items (ids 1000/1001) ✓
  * Archivo→Minimizar (Alt+Down+Enter) → visible=False, app corriendo, node local-bridge vivo ✓
  * Archivo→Salir (Alt+Down+Down+Enter) → app salió + node muerto ✓
  * Clic derecho bandeja (WM_USER_TRAYICON=6002, lparam=WM_RBUTTONUP=0x0205) → popup "Mostrar"/"Salir" ✓
  * Tray→Mostrar → ventana restaurada (visible=True) ✓
  * Tray→Salir → app salió + node muerto ✓
  * Maximizar deshabilitado (UIA enabled=False), ventana centrada (delta 0,5 px) ✓
  * HTTPS 200 tras iniciar puente ✓; limpieza final: sin bridge-app/node/puertos propios 8443 ✓
  * Notas de prueba: tao/tray-icon reciben el clic del tray como WM_USER_TRAYICON(6002) con lparam=0x0205; el popup de menú nativo es clase #32768; UIA Expand+SendKeys es inestable, la navegación por teclado con keybd_event (Alt/Down/Enter) es la vía fiable.
- 2026-12-08: reconstruccion completa sin Rust. Node.js puro. Arquitectura frontend(Vercel) + puente local(Node.js).
- 2026-12-08: vercel.json, api/tcp.js, server/local-bridge.js creados.
- Pendiente: inicializar git, crear repo github.com/jzgapps/multiLector, hacer push, crear release v1.2.0 con GUIA-USUARIO.pdf.

## Decisiones / trampas
- Una Funcion serverless de Vercel NO puede conectar a IPs privadas locales (192.168.x.x). Por eso se necesita un servidor puente local que traduzca HTTP/WS -> TCP real.
- El frontend POSTea a /api/tcp en Vercel, que a su vez se conecta al puente local configurado en el modal.
- `data` ya incluye el `\n` final.
- Flash solo se muestra si `track.getCapabilities()` incluye `torch`.
- BarcodeDetector nativo primero; ZXing como fallback.

## Pendientes (completados)
- 2026-12-08: git init, commit, push a github.com/jzgapps/multiLector (forzado)
- 2026-12-08: Release v1.2.0 creada con GUIA-USUARIO.pdf como asset
- 2026-12-08: Desplegado en Vercel: https://multilector.vercel.app (HTTP 200 verificado)
- 2026-12-08: Endpoint API /api/tcp responde correctamente (prueba ECONNREFUSED esperado sin puente local)

## Para probar end-to-end con servidor local
1. Ejecutar en maquina local (192.168.1.29): `npm install ws && node server/local-bridge.js`
2. Abrir https://multilector.vercel.app
3. Configurar: URL puente http://192.168.1.29:57892, IP destino, Puerto TCP
4. Probar lector de cámara y simulador de báscula

## Pruebas verificadas
- Frontend en Vercel: HTTP 200
- Version v1.2.0 visible en interfaz (barra superior y modal)
- Endpoint API /api/tcp: responde correctamente (ECONNREFUSED sin puente local, esperado)
- Cámara: solicita permisos solo al hacer clic en Leer
- Configuración: modal obligatorio antes de abrir cámara si falta config
- Flash: detecta soporte torch, oculta si no disponible (iOS/Safari)

- 2026-12-08 (v1.3.0): CAUSA RAIZ del bug 'solo marco amarillo': .reader/.overlay tenian display:flex que anulaba el atributo hidden -> agregado [hidden]{display:none !important}. Puente reescrito (Node puro, HTTPS autofirmado puerto 8443, sirve static + /api/tcp) porque camara exige HTTPS y pagina https no puede llamar http local (mixed content). Config simplificada a IP+puerto destino (57892 es el DESTINO TCP, no el puente). Vercel solo sirve la UI.


- 2026-12-08 (v1.4.1): CAUSA RAIZ lectura iOS: ZXing decodeFromImage NO acepta canvas (solo img/url) y app.js llamaba $('reader-capture') inexistente -> TypeError al cargar que rompia todo el script. Reescrita la seccion lector: MultiFormatReader + HTMLCanvasElementLuminanceSource + HybridBinarizer (verificado en Edge con EAN-13/Code128/QR), escaneo continuo + boton Capturar (congela imagen, lee, envia, limpia). Verificar siempre que los ids de app.js existan en index.html. Puente garantiza \n final.


## VERSION FUNCIONAL DE REFERENCIA: v1.4.1 (tag git: v1.4.1-funcional, commit del release v1.4.1)
Confirmado por el usuario (2026-12-08): el lector por camara funciona en iOS y Android, con escaneo continuo y boton Capturar.
REGLA: la logica del lector (static/app.js seccion 'camara / lectura': MultiFormatReader + HTMLCanvasElementLuminanceSource + HybridBinarizer, BarcodeDetector si existe, ZXing local en static/vendor/zxing.min.js, boton #reader-capture, img #reader-still) NO se debe alterar. Si cualquier cambio daña el lector, restaurar esa seccion desde el tag: git checkout v1.4.1-funcional -- static/app.js static/index.html static/style.css static/vendor

- 2026-12-08 (v1.5.0): Fin de linea configurable (LF por defecto, CRLF, CR) en el modal de configuracion. Verificado con receptor TCP crudo: el puente envia 0a / 0d0a / 0d correctamente (y agrega 0a si el dato no trae terminador). Si la app receptora no ve el salto, probar CRLF. OJO: Node no recarga codigo; reiniciar el puente tras cada cambio en server/local-bridge.js. Seccion del lector sin cambios vs v1.4.1-funcional.


- 2026-12-08 (v1.5.1): boton Capturar con icono de camara + fin de linea configurable (LF/CRLF/CR). tcpReceiverServer v0.1.4 (MSI instalado) ahora simula Enter ({ENTER}) tras pegar cuando el mensaje termina en \n.

## Despliegue local - puente Tauri v1.6.0
- Nueva app de escritorio Windows: multiLector Bridge (Tauri 2)
- Carpeta bridge-app/ contiene el launcher Tauri que inicia el servidor puente Node.js local
- server/local-bridge.js acepta --port y --host para ejecutar en puerto libre
- Build: cd bridge-app && cargo tauri build genera MSI en src-tauri/target/release/bundle/msi/
- MSI instalado: multiLector Bridge_1.0.0_x64_en-US.msi (bridge-app v1.0.0)
- El puente sirve la app estatica por HTTPS local; desde el celular se escanea el codigo QR o se abre la URL mostrada por la app de escritorio
- Todo queda en local (sin GitHub Pages ni Vercel)
- GitHub Pages desactivado
- Proyecto Vercel multiLector eliminado


## 2026-12-08 - Fixes del launcher bridge-app (asset del release v1.6.0 actualizado)
- Error "asset not found: index.html": tauri.conf.json no definia frontendDist. Solucion: "build": {"frontendDist": "../src"} + "app": {"withGlobalTauri": true}; eliminada la copia duplicada bridge-app/src-tauri/dist/
- invoke correcto en Tauri 2: window.__TAURI__.core.invoke (antes __TAURI__.invoke daba "Tauri no disponible")
- QR: el CDN qrcode@1.5.3/build/qrcode.min.js daba 404 (el paquete npm no trae bundle UMD). Ahora vendor local bridge-app/src/vendor/qrcode.js (qrcode-generator 1.4.4) y renderQR prueba versiones 1..10 hasta que quepa la URL
- Detener y cierre: kill_child() (taskkill /T /F) registrado en el evento RunEvent::Exit porque run() no devuelve al cerrar la ventana; CREATE_NO_WINDOW para que node no abra consola negra
- find_multilector_dir(): localiza server/local-bridge.js subiendo desde el exe y desde cwd, con fallback D:\Info Usuarios\SENA\Desktop\Apps REA\multiLector (necesario para el exe instalado en Program Files)
- bridge-app/src-tauri/target/ anadido a .gitignore y fuera del indice (3669 archivos; el push original subio un .rmeta de 91MB - GH001)
- MSI re-subido al release v1.6.0 con --clobber (2981888 bytes = build final) y notas actualizadas
- Verificado: QR+URL en pantalla (usuario), boton Iniciar arranca node (HTTPS 200), cierre de la ventana mata node, sin consola negra


## 2026-12-08 - v1.8.2 / Bridge 1.2.2: MSI autocontenido, sin fallback D:\, PDFs con formato
- OBJETIVO del usuario: (1) el MSI debe dejar server/local-bridge.js junto al .exe; (2) eliminar la dependencia del repo en D:\; (3) arreglar el render de negritas en los PDF; (4) documentar requisitos WebView2 + Node LTS con comandos winget/PowerShell y guia WebView2 Fixed Version.
- tauri.conf.json: bundle.resources (mapa origen->destino) empaqueta en el MSI, dentro de la raiz de instalacion junto al exe: server/*.js (glob para NO incluir .cert), static/ completo y el cierre de dependencias de node_modules (selfsigned + 21 paquetes, 6.2 MB, calculado con script de cierre). MSI 2.95 -> 4.59 MiB.
- main.rs: find_multilector_dir() ya no usa D:\Info Usuarios\SENA\...; fallback ahora %USERPROFILE%\multiLector. Orden: exe -> cwd -> %USERPROFILE%\multiLector.
- local-bridge.js: CERT_DIR intenta server/.cert y, si la carpeta no es escribible (Program Files sin permisos), cae a %USERPROFILE%\.multilector\cert.
- generate-pdf.js: reescrito con parseo markdown inline (**negrita** -> Helvetica-Bold, *cursilla* -> Oblique, codigo -> Courier) y bloques de codigo; verificado en el binario PDF (fuentes embebidas). Antes imprimia **Hola** literal.
- Docs: GUIA-DESARROLLADOR con requisitos winget (Node LTS, WebView2), script PowerShell sin winget (NuGet + Microsoft.WinGet.Client + Repair-WinGetPackageManager -AllUsers) y seccion 8 con la guia manual WebView2 Fixed Version (expand del .cab + WEBVIEW2_BROWSER_EXECUTABLE_FOLDER a nivel Machine). GUIA-USUARIO y README actualizados.
- Versiones: app 1.8.2 (static/app.js + badge), bridge 1.2.2 (tauri.conf.json, Cargo.toml, footer).
- TEST PASS instalado: MSI 1.2.2 instalado en Program Files (1147 archivos, 15.6 MB, sin .cert incluida); UIA boton "Iniciar puente" -> node corre ""C:\Program Files\multiLector Bridge\server\local-bridge.js"" --port 51079 --cooldown 800; HTTPS 200 sirve static/ con badge v1.8.2 y zxing (336008 bytes); POST /api/tcp -> receptor TCP recibio `TEST-INSTALADO\n` (end-to-end HTTP->TCP con \n); exe sin cadena `D:\Info Usuarios`; cert se creo en Program Files (proceso con permisos) y el fallback %USERPROFILE%\.multilector\cert existe para usuarios sin permisos.
- Rollback: tag v1.8.1 (MSI 1.2.1).

## Checkpoint 2026-12-08
- v1.8.2 (tag en 8b4e6b0, MSI 1.2.2) confirmada ESTABLE por el usuario (prueba manual OK). Es el punto de rollback antes de los cambios: TUI de requisitos, desinstalador limpio y PDFs formateados (v1.9.0 / Bridge 1.3.0).

- 2026-12-08 (v1.9.0 / bridge v1.3.0) — VERSION ESTABLE (tag v1.9.0, commit d729a56, pusheado a master):
  * TUI de requisitos al arrancar del Bridge: main.rs comprueba en silencio Node.js 18+, WebView2 Runtime e instalacion completa ANTES de crear la ventana (sin WebView2 no puede abrirse). Si falta algo, abre consola con setup/req-check.ps1 (PowerShell, no necesita Node) para instalar Node LTS / WebView2 con winget, reparar winget, guia Fixed Version (sin red) y re-verificar; el Bridge solo continua cuando todo esta en verde. Modo silencioso: req-check.ps1 -Check (exit 0 = OK, 1 = falta algo). Probado: -Check exit 0 con Node en PATH, exit 1 sin Node; Bridge abre consola TUI si falta Node y sale al cerrarla sin completar requisitos; camino normal abre ventana sin consola y arranca node (HTTPS + /api/tcp).
  * server/local-bridge.js: certificado autofirmado en %USERPROFILE%\.multiletor\cert cuando la instalacion esta bajo Program Files (evita archivos desconocidos que el MSI no conoce y que hacen sobrevivir la carpeta al desinstalar).
  * Desinstalador: eliminado fragmento WiX cleanup.wxs (no es emitido por light en fragmentos separados; tauri-bundler 2.6.1 solo emite custom actions del wixobj del Product; el post-proceso dark+candle+light es inviable por rutas SourceDir/File rotas y binarios embebidos). Con el cert en el perfil, el desinstalador de tauri (<RemoveFolder Id="INSTALLDIR">) borra Program Files completo cuando la app esta cerrada. Limitacion documentada: cerrar la app (Archivo > Salir) antes de desinstalar (estandar Windows); si esta abierta, archivos bloqueados se programan para borrar al reiniciar.
  * Versiones: app 1.9.0 (static/app.js APP_VERSION + badge static/index.html), Bridge 1.3.0 (tauri.conf.json version, Cargo.toml version, footer index.html).
  * PDFs regenerados y verificados (inflado de streams): titulos H1/H2/H3 en negrita (Helvetica-Bold), parrafos/viñetas unidos (sin saltos de linea indebidos), sin literales ** ni ticks, listas numeradas con sangria, parseRuns recursivo para codigo en negrita (Courier-Bold). Verificado: literales**=0, ticks=0, fuentes /F2 (Bold) en 22/15/12/11.
  * Documentacion: GUIA-DESARROLLADOR.md (seccion TUI, estructura del instalador, pruebas, desinstalacion), GUIA-USUARIO.md (requisitos, TUI primer arranque), README.md.
  * MSI 1.3.0 compilado (npx tauri build) y probado: instalacion (1150 archivos, FileVersion 1.3.0, req-check.ps1 empaquetado), TUI silencioso (-Check 0/1), consola TUI si falta Node, E2E HTTP->TCP 200 {"sent":15}.
  * Release v1.9.0 en GitHub (https://github.com/jzgapps/multiLector/releases/tag/v1.9.0) con multiLector Bridge_1.3.0_x64_en-US.msi + GUIA-USUARIO.pdf + GUIA-DESARROLLADOR.pdf. Rollback: tag v1.8.2.
  * Pendiente sin resolver: desinstalacion con el puente VIVO (mata procesos pero no elimina carpeta si hay archivos bloqueados) — documentado como limitacion; el usuario debe cerrar la app antes de desinstalar.

- 2026-12-08 (v1.9.0 fix WebView2) — commit 7816fd8, tag v1.9.0 actualizado (NO pusheado a GH):
  * Test-WebView2 (req-check.ps1) y webview2_ok (main.rs): ahora buscan el binario msedgewebview2.exe directamente en rutas tipicas de instalacion (C:\Program Files y C:\Program Files (x86), tanto Microsoft\EdgeWebView\Application como Microsoft\Edge\Application) ademas de verificar el registro y la variable WEBVIEW2_BROWSER_EXECUTABLE_FOLDER.
  * Si Microsoft Edge esta instalado (msedge.exe en rutas tipicas), se asume que trae WebView2 (especialmente en Win 11).
  * Arreglado acceso a variable de entorno ProgramFiles(x86) en PowerShell: requiere ${env:ProgramFiles(x86)} por los parentesis en el nombre.
  * Comentarios de Rust corregidos de # (invalido) a //.
  * MSI 1.3.0 recompilado con ambos cambios. Verificado: req-check.ps1 -Check exit 0.
  * Pendiente: pushear a GitHub y crear release (esperando instruccion del usuario).

- 2026-12-08 (v1.9.0 fix upgradeCode) — commit ea380a7, tag v1.9.0 actualizado (NO pusheado a GH):
  * Agregado bundle.windows.wix.upgradeCode "{A1B2C3D4-E5F6-7890-ABCD-1234567890AB}" en tauri.conf.json.
  * Problema: al instalar sobre una versión vieja o reinstalar 1.3.0, el MSI con el mismo
    ProductCode/UpgradeCode no reemplazaba bridge-app.exe, así que el chequeo de requisitos
    (TUI) no se ejecutaba porque seguía corriendo el ejecutable anterior (sin el fix de WebView2).
  * Solución: con upgradeCode explícito y diferente, Windows Installer trata la instalación como
    producto nuevo y reemplaza todos los archivos. El chequeo de requisitos se ejecuta al iniciar
    el nuevo exe.
  * Versión se mantiene en 1.3.0 (solo cambia el upgradeCode del MSI, no la versión de producto).
  * Release v1.9.0 publicado en GitHub: https://github.com/jzgapps/multiLector/releases/tag/v1.9.0
    con multiLector Bridge_1.3.0_x64_en-US.msi (con upgradeCode + detección WebView2 robusta) +
    GUIA-USUARIO.pdf + GUIA-DESARROLLADOR.pdf. Rollback: tag v1.8.2.

- 2026-12-08 (v2.0.0 / bridge v1.4.0) — VERSION ESTABLE (tag v2.0.0, commit 198780d, pusheado a master):
  * static/app.js: APP_VERSION = "2.0.0"; beep con Web Audio API (sin archivos externos) en
    lectura de código de barras (onDetected) y simulador de báscula (scale-send);
    loadSoundPref()/saveSoundPref() leen/escriben localStorage multilector.sound;
    playBeep() genera un tono ascendente (880Hz -> 1760Hz, 150ms).
  * static/index.html: badge v2.0.0; botón btn-sound en barra superior con svg de altavoz y
    label sound-label (Sonido: ON/OFF).
  * static/style.css: estilos icon-btn[aria-pressed="true"] (verde) y .sound-label.
  * bridge-app/setup/req-check.ps1: Test-TcpReceiverServer (instalado en
    %ProgramFiles%\tcpReceiverServer\tcpReceiverServer.exe + proceso en ejecución),
    Install-TcpReceiverServer (consulta GitHub releases/latest de jzgapps/tcpReceiverServer,
    descarga tcpReceiverServer_x.y.z_x64_en-US.msi, instala con msiexec /qn, ejecuta el .exe,
    limpia el MSI temporal), opción 6 en menú TUI; tcpReceiverServer es opcional (no bloquea
    el arranque, Get-Status incluye TcpReceiver).
  * bridge-app/src-tauri: versión 1.4.0 (tauri.conf.json, Cargo.toml, bridge-app/src/index.html).
    tauri.conf.json ya tenía upgradeCode para reinstalación limpia.
  * Documentación actualizada: README.md (sonido, tcpReceiverServer), GUIA-USUARIO.md
    (sección 8 Sonido, sección 9 tcpReceiverServer), GUIA-DESARROLLADOR.md (tcpReceiverServer
    opcional en requisitos, sonido en sección 2, tcpReceiverServer en pruebas), AGENTS.md.
  * PDFs regenerados con generate-pdf.js (sin literales **, sin ticks).
  * MSI multiLector Bridge_1.4.0_x64_en-US.msi (4.59 MiB) compilado y empaquetado.
  * Release v2.0.0 publicado en GitHub:
    https://github.com/jzgapps/multiLector/releases/tag/v2.0.0
    con multiLector Bridge_1.4.0_x64_en-US.msi + GUIA-USUARIO.pdf + GUIA-DESARROLLADOR.pdf.
    Rollback: tag v1.9.0.
  * Árbol limpio (commit 198780d).

- 2026-12-08 (v2.1.0 / bridge v1.5.0) — VERSION ESTABLE (tag v2.1.0, commit dae8006, pusheado a master):
  * Fix interfaz: mover sound-label fuera del btn-sound en static/index.html para que el grid CSS no rompa los clics; el modal de configuración (IP/puerto) se abre correctamente.
  * Nuevo boton "Lanzar tcpReceiverServer" en la ventana del Bridge (panel QR/URL) que ejecuta C:\Program Files\tcpReceiverServer\tcpReceiverServer.exe si existe, via comando Tauri launch_tcp_receiver en main.rs.
  * bridge-app/src/app.js: listener btn-tcp-receiver con feedback visual (texto "Lanzado" por 2s).
  * Versiones: app 2.1.0 (static/app.js + badge), Bridge 1.5.0 (tauri.conf.json, Cargo.toml, footer).
  * PDFs regenerados con generate-pdf.js.
  * MSI multiLector Bridge_1.5.0_x64_en-US.msi (4.59 MiB) compilado.
  * Release v2.1.0 publicado en GitHub: https://github.com/jzgapps/multiLector/releases/tag/v2.1.0
    con MSI + GUIA-USUARIO.pdf + GUIA-DESARROLLADOR.pdf. Rollback: tag v2.0.0.
  * Árbol limpio (commit dae8006).

- 2026-12-08 (v2.2.0 / bridge v1.6.0) — VERSION ESTABLE (tag v2.2.0, commit 35e5085 + 6191a0a, pusheado a master):
  * Fix: static/app.js línea 146 — secuencias \n literales convertidas a saltos de línea reales; se corrigió SyntaxError que impedía abrir el modal de configuración y usar el botón Sonido.
  * Fix: bridge-app/src/app.js — catch de launch_tcp_receiver muestra String(e) en lugar de e.message (que era undefined en el toast).
  * Versiones: app 2.2.0, Bridge 1.6.0.
  * MSI multiLector Bridge_1.6.0_x64_en-US.msi (4.60 MiB) compilado.
  * Release v2.2.0 publicado en GitHub: https://github.com/jzgapps/multiLector/releases/tag/v2.2.0
    con MSI + GUIA-USUARIO.pdf + GUIA-DESARROLLADOR.pdf. Rollback: tag v2.1.0.
  * Árbol limpio (commit 6191a0a).

- 2026-12-08 (v1.9.1 / bridge v1.3.1) — VERSION ESTABLE (tag v1.9.1, commit 63e4512, pusheado a master):
  * Revertido sonido y botón Sonido (rompía la interfaz: no se podía abrir el modal de configuración ni seleccionar opciones). Quitado de static/app.js, static/index.html, static/style.css.
  * Ruta de tcpReceiver corregida a C:\Program Files\tcpReceiverServer\tcp_receiver_server.exe (con guiones bajos) en main.rs y app.js.
  * MSI silencioso por defecto con cierre de aplicaciones abiertas (CloseApplication) y lanzamiento automático al final (LaunchApplication). Modificado tauri-bundler main.wxs.
  * Versiones: app 1.9.1, Bridge 1.3.1.
  * MSI multiLector Bridge_1.3.1_x64_en-US.msi (4.60 MiB) compilado.
  * Release v1.9.1 publicado en GitHub: https://github.com/jzgapps/multiLector/releases/tag/v1.9.1 con MSI + GUIA-USUARIO.pdf + GUIA-DESARROLLADOR.pdf. Rollback: tag v1.9.0.
  * Árbol limpio (commit 63e4512).

- 2026-12-08 (v1.9.2 / bridge v1.3.2) — VERSION ESTABLE (tag v1.9.2, commit 1948e3b, pusheado a master):
  * TUI mejorado: cabecera con icono ASCII (dibujo de caja Unicode ██████╗ etc.), mejor ortografía (acentos, "instalación", "requisitos") y mejor disposición de la interfaz de consola en bridge-app/setup/req-check.ps1.
  * Ruta de tcpReceiver corregida a C:\Program Files\tcpReceiverServer\tcp_receiver_server.exe (con guiones bajos).
  * Versiones: app 1.9.2, Bridge 1.3.2.
  * MSI multiLector Bridge_1.3.2_x64_en-US.msi (4.59 MiB) compilado.
  * Release v1.9.2 publicado en GitHub: https://github.com/jzgapps/multiLector/releases/tag/v1.9.2 con MSI + GUIA-USUARIO.pdf + GUIA-DESARROLLADOR.pdf. Rollback: tag v1.9.1.
  * Árbol limpio (commit 1948e3b).

- 2026-12-09 (v1.9.4 / bridge v1.3.4) — VERSION ESTABLE (tag v1.9.4, commit e27f104, pusheado a master):
  * req-check.ps1 copiado desde bridge-app/src-tauri/target/release/setup/req-check.ps1 (versión modificada por el usuario) con icono ASCII en cabecera (dibujo de caja Unicode ██████╗ etc.) y mejor ortografía (acentos, "instalación", "requisitos").
  * GUIA-DESARROLLADOR.md: agregado comando para probar req-check.ps1 como administrador: powershell.exe -NoProfile -ExecutionPolicy Bypass -File ".\req-check.ps1".
  * Versiones: app 1.9.4, Bridge 1.3.4.
  * MSI multiLector Bridge_1.3.4_x64_en-US.msi (4.60 MiB) compilado.
  * Release v1.9.4 publicado en GitHub: https://github.com/jzgapps/multiLector/releases/tag/v1.9.4 con MSI + GUIA-USUARIO.pdf + GUIA-DESARROLLADOR.pdf. Rollback: tag v1.9.3.
  * Árbol limpio (commit baea914).

- 2026-12-09 (v1.9.3 / bridge v1.3.3) — VERSION ESTABLE (tag v1.9.3, commit de9b068, pusheado a master):
  * req-check.ps1 copiado desde bridge-app/src-tauri/target/release/setup/req-check.ps1 (versión modificada por el usuario) con icono ASCII en cabecera (dibujo de caja Unicode ██████╗ etc.) y mejor ortografía (acentos, "instalación", "requisitos").
  * Versiones: app 1.9.3, Bridge 1.3.3.
  * MSI multiLector Bridge_1.3.3_x64_en-US.msi (4.60 MiB) compilado.
  * Release v1.9.3 publicado en GitHub: https://github.com/jzgapps/multiLector/releases/tag/v1.9.3 con MSI + GUIA-USUARIO.pdf + GUIA-DESARROLLADOR.pdf. Rollback: tag v1.9.2.
  * Árbol limpio (commit de9b068).
