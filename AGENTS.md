# multiLector — reglas del proyecto

Lector de codigos de barras por camara con envio por TCP. Frontend web (HTML/JS/CSS) servido por un servidor Rust (axum). Publicado en https://github.com/jzgapps/multiLector.

## Antes de actuar
1. Leer `MEMORY.md` completo.
2. Cualquier cambio: actualizar `MEMORY.md` con una entrada fechada al final.
3. Responder en espanol.
4. El envio TCP real lo hace el servidor Rust (`/api/tcp`), porque el navegador no abre sockets crudos. El frontend solo POSTea `{ ip, port, data }` y el servidor reenvia al destino TCP con salto de linea final.

## Alcance acordado (no agregar sin pedir)
- Lector de camara (BarcodeDetector nativo + ZXing fallback) con flash si el dispositivo lo permite.
- Simulador de bascula: peso maximo configurable, numero aleatorio 0..maximo con 3 decimales, envio automatico por TCP con `\n`.
- Config IP/puerto en localStorage; modal obligatorio al inicio si falta.
- Responsive (iPhone 12 Pro Max y similares). Logo e iconos propios.
- Documentacion: README.md + release en GitHub.
