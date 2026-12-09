# multiLector — reglas del proyecto

Lector de codigos de barras por camara con envio por TCP. Todo local: frontend servido por el puente local Node.js (HTTPS) o por la app de escritorio multiLector Bridge. Publicado en https://github.com/jzgapps/multiLector.

## Antes de actuar
1. Leer `MEMORY.md` completo.
2. Cualquier cambio: actualizar `MEMORY.md` con una entrada fechada al final.
3. Responder en espanol.
4. El envio TCP real lo hace el servidor puente local (Node.js) porque una Funcion serverless no puede conectar a IPs privadas locales (192.168.x.x). El frontend POSTea a /api/tcp en el puente local, que traduce HTTP -> TCP.

## Alcance acordado (no agregar sin pedir)
- Lector de camara (BarcodeDetector nativo + ZXing fallback) con flash si el dispositivo lo permite.
- Simulador de bascula: peso maximo configurable, numero aleatorio 0..maximo con 3 decimales, envio por TCP con `\n`.
- Config URL puente + IP/puerto en localStorage; modal obligatorio al inicio.
- **Sonido (beep)**: al leer codigo de barras o enviar peso de bascula simulada, se reproduce un breve beep via Web Audio API (sin archivos externos). Interruptor activar/desactivar en la barra superior (se recuerda en localStorage `multilector.sound`).
- **tcpReceiverServer (opcional)**: el TUI del Bridge puede instalar tcpReceiverServer desde https://github.com/jzgapps/tcpReceiverServer (ultimo release, MSI `tcpReceiverServer_x.y.z_x64_en-US.msi`). Se instala en `C:\Program Files\tcpReceiverServer\tcpReceiverServer.exe`. Tras la instalacion, el Bridge lo ejecuta automaticamente; el usuario lo activa manualmente.
- Responsive (móvil y escritorio). Logo e iconos propios.
- Documentacion: README.md + release con GUIA-USUARIO.pdf.

## Regla del lector (IMPORTANTE)
La version v1.4.1 (tag v1.4.1-funcional) es la referencia funcional del lector por camara en iOS y Android. Si un cambio daña el lector, volver a esa logica: git checkout v1.4.1-funcional -- static/app.js static/index.html static/style.css static/vendor


## tcpReceiverServer v0.1.4 (receptor)
App instalada en C:\Program Files\tcpReceiverServer. Ahora simula Enter tras pegar cuando el mensaje termina en \n. Reinstalar con MSI 0.1.4 para aplicar.

## Despliegue local - puente Tauri v1.6.0
- Nueva app de escritorio Windows: multiLector Bridge (Tauri 2)
- Carpeta bridge-app/ contiene el launcher Tauri que inicia el servidor puente Node.js local
- server/local-bridge.js acepta --port y --host para ejecutar en puerto libre
- Build: cd bridge-app && cargo tauri build genera MSI en src-tauri/target/release/bundle/msi/
- MSI instalado: multiLector Bridge_1.2.2_x64_en-US.msi (bridge-app v1.2.2, version estable v1.8.2)
- Espera entre lecturas (anti-duplicados): `--cooldown <ms>` en server/local-bridge.js (por defecto 800); parametrizable desde el campo de la UI del Bridge (localStorage `bridge.cooldown`)
- El puente sirve la app estatica por HTTPS local; desde el celular se escanea el codigo QR o se abre la URL mostrada por la app de escritorio
- Todo queda en local (sin GitHub Pages ni Vercel)
- GitHub Pages desactivado
- Proyecto Vercel multiLector eliminado


## bridge-app (launcher Tauri) - fixes 2026-12-08
- tauri.conf.json requiere "build.frontendDist": "../src" y "app.withGlobalTauri": true (sin frontendDist el exe compila pero arranca con "asset not found: index.html")
- invoke: window.__TAURI__.core.invoke; QR: vendor local src/vendor/qrcode.js (qrcode-generator) - NO usar CDN de qrcode@1.5.3 (no publica bundle UMD, da 404)
- node se lanza con creation_flags CREATE_NO_WINDOW; kill_child en RunEvent::Exit cierra el puente al salir de la app
- find_multilector_dir() busca server/local-bridge.js desde exe, cwd y fallback %USERPROFILE%\multiLector (sin rutas D:\)
- target/ ignorado en git; rebuild: cd bridge-app && cargo tauri build (MSI en src-tauri/target/release/bundle/msi/)
