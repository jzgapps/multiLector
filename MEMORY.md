# MEMORY — multiLector

## Que es
Aplicacion web responsive para leer codigos de barras con la camara del dispositivo y enviarlos por TCP a una IP/puerto configurados. Incluye simulador de bascula (peso aleatorio con 3 decimales) que tambien envia por TCP con `\n`. Backend en Rust (axum) que hace de puente TCP desde el navegador.

## Estructura
- `Cargo.toml` — dependencias: axum, tokio, serde, serde_json, tower-http (ServeDir).
- `src/main.rs` — servidor Rust; endpoint POST `/api/tcp` reenvia el cuerpo al IP:puerto TCP configurados con timeout de 5s. Sirve archivos estaticos de `static/`.
- `static/index.html` — pagina unica, PWA (manifest + iconos).
- `static/style.css` — diseno responsive, paleta grafico/amber/verde.
- `static/app.js` — logica: localStorage, modal config, lector camara, simulador bascula, envio TCP, registro de actividad.
- `static/logo.svg` — logo propio. PNGs generados desde el SVG (192, 512, apple-touch, favicon).
- `AGENTS.md` — reglas del proyecto. `MEMORY.md` — este archivo.

## Historial de cambios
- 2026-12-07: proyecto inicial. Servidor Rust + frontend completo, iconos, `cargo build` OK. Pruebas TCP end-to-end OK (codigo y peso enviados, puerto inexistente -> 502, static 200).
- 2026-12-07: repo creado en https://github.com/jzgapps/multiLector y push hecho.
- 2026-12-07: README.md y GUIA-USUARIO.md creados y pusheados.
- 2026-12-07: release v1.0.0 creada con GUIA-USUARIO.md como asset.
- Todas las pruebas TCP end-to-end OK (codigo y peso recibidos con \n, puerto inexistente -> 502, static 200).

## Decisiones / trampas
- El navegador no abre sockets TCP crudos: el frontend POSTea a `/api/tcp` y Rust escribe al destino real. El `data` ya incluye el `\n` final.
- `cargo init` advierte que `multiLector` no es snake_case; se mantuvo el nombre tal cual la carpeta/objetivo.
- Flash solo se muestra si `track.getCapabilities()` incluye `torch`.
- BarcodeDetector nativo primero; ZXing (`unpkg.com/@zxing/library`) como fallback para navegadores sin el API nativo.

## Estado: COMPLETO
Objetivo cumplido: app web Rust + frontend responsive, lector camara con flash, simulador bascula, config IP/puerto en localStorage con modal inicial, logo/iconos propios, repo en github.com/jzgapps/multiLector, README.md y release con documentacion de usuario.

## Despliegue GitHub Pages (frontend)
- Sitio: https://jzgapps.github.io/multiLector/ (HTTP 200 verificado)
- Workflow: .github/workflows/deploy.yml (despliega static/ en push a master)
- Pagina pide permisos de camara solo al hacer clic en Leer (getUserMedia)
- Modal de configuracion IP/puerto se muestra ANTES de abrir camara si falta config
- Flash: detecta soporte torch; si no disponible (iOS/Safari), oculta botón y avisa con toast

## Backend Rust para Render
- Dockerfile multistage en raiz
- render.yaml para despliegue automatizado
- Endpoint POST /api/tcp reenvia al destino TCP con timeout 5s

## Pruebas TCP end-to-end (ok)
- Codigo y peso recibidos con \n final
- Puerto inexistente -> 502
- Sitio estatico -> 200
