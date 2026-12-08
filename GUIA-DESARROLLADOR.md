# multiLector - Guia del Desarrollador

Version 1.8.1 · Bridge 1.2.1

## 1. Requisitos del sistema

Para CORRER los ejecutables (sin compilar nada):

- Windows 10/11 x64.
- **Node.js 18 o superior** en el PATH (multiLector Bridge lanza `node server/local-bridge.js`; si `node` no esta en el PATH, el puente falla con "No se pudo iniciar el puente").
- El **repo multiLector** en la maquina: Bridge busca `server/local-bridge.js` subiendo desde la carpeta del exe, despues desde el directorio de trabajo, y por ultimo usa el fallback `D:\Info Usuarios\SENA\Desktop\Apps REA\multiLector`.
- Red local (WiFi/Ethernet) con IP privada (192.x / 10.x / 172.x) y el equipo destino (receptor TCP) encendido en la misma red.
- Firewall de Windows: permite trafico entrante en el puerto HTTPS efimero del puente y salida TCP al puerto destino (ej. 57892).
- Certificado autofirmado generado en `server/.cert/` (se crea solo en el primer arranque; aceptar el aviso en el navegador).

No hace falta: Visual Studio, Rust, ni cuenta de Vercel/GitHub para usar el sistema.

## 2. Correr el sistema (modo usuario)

1. Instalar el MSI desde la release de GitHub (`multiLector Bridge_x.y.z_x64_en-US.msi`).
2. Abrir multiLector Bridge, ajustar **Espera entre lecturas (ms)** si hace falta (por defecto 800) y pulsar **Iniciar puente**.
3. Escanear el QR con el celular (misma WiFi), aceptar el certificado.
4. Configurar IP/puerto del destino TCP en el modal (se guarda en localStorage).
5. Boton **Leer** para escanear, o **Simular bascula**.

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

## 5. Estructura del repo

- `static/` - frontend de la app (index.html, app.js, style.css, vendor/zxing.min.js). **La seccion lector de camara de `static/app.js` no se toca**: es la referencia v1.4.1-funcional (ver AGENTS.md).
- `server/local-bridge.js` - puente HTTPS + TCP (Node.js, sin dependencias salvo `selfsigned`).
- `bridge-app/` - launcher Tauri 2 (Rust) que arranca/detiene el puente, bandeja del sistema y menues.
  - `src/` - UI del launcher (index.html, app.js, style.css, vendor/qrcode.js).
  - `src-tauri/src/main.rs` - comandos `start_bridge`/`stop_bridge`/`get_config`, tray y menu.
- `api/tcp.js` - proxy TCP (legado Vercel; el sistema corre local, no se usa en produccion).
- `GUIA-USUARIO.md` / `GUIA-DESARROLLADOR.md` - fuentes de los PDF (generados con `node generate-pdf.js`).
- `MEMORY.md` - memoria y historial. `AGENTS.md` - reglas del proyecto.

## 6. Pruebas basicas

- Cooldown: arrancar el puente y POSTear dos veces el mismo `{ip, port, data}` a `/api/tcp`; la segunda debe responder `{"dedup":true}` y el receptor TCP debe recibir el dato una sola vez.
- Lector: servir por HTTPS y escanear un EAN-13/Code128/QR reales.
- Bandeja: X -> la app sigue viva y el puerto HTTPS responde; Archivo -> Salir mata app y node (`taskkill /T /F`).
- Version: comprobar `FileVersion` del exe instalado y el badge en la UI.

## 7. Release

1. Subir versiones: `static/app.js` (APP_VERSION) + `static/index.html` (badge) + `tauri.conf.json` + `Cargo.toml` + footer de `bridge-app/src/index.html`.
2. Regenerar PDFs: `node generate-pdf.js`.
3. Compilar: `cd bridge-app && npx tauri build`.
4. Commit + tag `v<app>` + push.
5. `gh release create v<app> "<MSI>" GUIA-USUARIO.pdf GUIA-DESARROLLADOR.pdf --title ... --notes ...`.

Rollback: el tag anterior de la release estable mas reciente (ver MEMORY.md).
