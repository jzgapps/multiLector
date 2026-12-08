# MEMORY — multiLector

## Que es
Aplicacion web responsive para leer codigos de barras con la camara del dispositivo y enviarlos por TCP a una IP/puerto configurados. Incluye simulador de bascula (peso aleatorio con 3 decimales). Frontend en Vercel + servidor puente local Node.js (ejecuta en 192.168.1.29:57892).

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
- 2026-12-08: reconstruccion completa sin Rust. Node.js puro. Arquitectura frontend(Vercel) + puente local(Node.js).
- 2026-12-08: vercel.json, api/tcp.js, server/local-bridge.js creados.
- Pendiente: inicializar git, crear repo github.com/jzgapps/multiLector, hacer push, crear release v1.2.0 con GUIA-USUARIO.pdf.

## Decisiones / trampas
- Una Funcion serverless de Vercel NO puede conectar a IPs privadas locales (192.168.x.x). Por eso se necesita un servidor puente local que traduzca HTTP/WS -> TCP real.
- El frontend POSTea a /api/tcp en Vercel, que a su vez se conecta al puente local configurado en el modal.
- `data` ya incluye el `\n` final.
- Flash solo se muestra si `track.getCapabilities()` incluye `torch`.
- BarcodeDetector nativo primero; ZXing como fallback.

## Pendientes
1. `git init`, `git add`, `git commit`
2. `gh repo create jzgapps/multiLector` + `git push`
3. Desplegar en Vercel (vercel deploy --prod)
4. Crear release v1.2.0 con GUIA-USUARIO.pdf
5. Probar con servidor puente local en 192.168.1.29:57892
