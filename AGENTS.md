# multiLector — reglas del proyecto

Lector de codigos de barras por camara con envio por TCP. Frontend en Vercel + servidor puente local Node.js. Publicado en https://github.com/jzgapps/multiLector.

## Antes de actuar
1. Leer `MEMORY.md` completo.
2. Cualquier cambio: actualizar `MEMORY.md` con una entrada fechada al final.
3. Responder en espanol.
4. El envio TCP real lo hace el servidor puente local (Node.js) porque una Funcion serverless de Vercel no puede conectar a IPs privadas locales (192.168.x.x). El frontend POSTea a /api/tcp en Vercel, y el puente local traduce HTTP -> TCP.

## Alcance acordado (no agregar sin pedir)
- Lector de camara (BarcodeDetector nativo + ZXing fallback) con flash si el dispositivo lo permite.
- Simulador de bascula: peso maximo configurable, numero aleatorio 0..maximo con 3 decimales, envio por TCP con `\n`.
- Config URL puente + IP/puerto en localStorage; modal obligatorio al inicio.
- Responsive (iPhone 12 Pro Max y similares). Logo e iconos propios.
- Documentacion: README.md + release con GUIA-USUARIO.pdf.

## Regla del lector (IMPORTANTE)
La version v1.4.1 (tag v1.4.1-funcional) es la referencia funcional del lector por camara en iOS y Android. Si un cambio daña el lector, volver a esa logica: git checkout v1.4.1-funcional -- static/app.js static/index.html static/style.css static/vendor


## tcpReceiverServer v0.1.4 (receptor)
App instalada en C:\Program Files\tcpReceiverServer. Ahora simula Enter tras pegar cuando el mensaje termina en \n. Reinstalar con MSI 0.1.4 para aplicar.
