# multiLector

Lector de codigos de barras por camara con envio por TCP. Diseno totalmente responsive para dispositivos moviles (iPhone 12 Pro Max y similares).

## Arquitectura

multiLector tiene dos componentes:

1. **Frontend (Vercel)** — Interfaz web estática (HTML/CSS/JS) desplegada en Vercel. Lee codigos de barras con la camara del dispositivo y permite simular una bascula.

2. **Servidor puente local (Node.js)** — Ejecutado en la maquina local de la red (ej. `192.168.1.29:57892`). Recibe peticiones HTTP desde el frontend de Vercel y reenvia los datos por TCP real al dispositivo destino (bascula, impresora, servidor).

```
Usuario (iPhone)
    |
    v
Vercel (frontend estático, HTTPS)
    |  POST /api/tcp  (configurado con URL del puente local)
    v
Puente local Node.js (192.168.1.29:57892)
    |  TCP socket (ip:puerto configurados)
    v
Dispositivo destino (bascula, impresora, servidor)
```

## Funciones

1. **Leer (lector de codigos)** — Abre la camara trasera y escanea codigos de barras (Code 128, 39, 93, EAN-13, EAN-8, UPC-A, UPC-E, ITF, Codabar, QR, Data Matrix, PDF417). Cada código leído se envía por TCP con un salto de línea final (`\n`).

2. **Flash** — Botón en pantalla para encender/apagar el flash si el dispositivo lo permite.

3. **Simular báscula** — Configura el peso máximo (kg), genera un número aleatorio entre 0 y ese valor con 3 decimales y lo envía automáticamente por TCP con `\n`.

4. **Configuración** — URL del servidor puente, IP y puerto de destino TCP guardados en `localStorage`. Si no están definidos, aparece un modal obligatorio al iniciar.

## Despliegue en Vercel

1. Sube este repositorio a GitHub.
2. Conecta el repositorio en Vercel (Settings > Git).
3. Vercel desplegara automáticamente el frontend estático y la API Function `api/tcp.js`.
4. URL de producción: `https://multilector.vercel.app`

## Configurar el servidor puente local

En la maquina local que tiene acceso a la red (ej. `192.168.1.29`):

```bash
# Instalar dependencias
npm install ws

# Ejecutar el servidor puente
node server/local-bridge.js
```

El servidor escuchará en `http://0.0.0.0:57892` y WebSocket en `ws://0.0.0.0:57892/ws`.

## Configurar la aplicación

Cuando abras la app en Vercel:

1. Se abrirá el modal de configuración (si no hay datos guardados).
2. Rellena:
   - **URL del servidor puente**: `http://192.168.1.29:57892` (ajusta segun tu red local)
   - **IP del destino TCP**: IP del equipo que recibira los datos (ej. `192.168.1.100`)
   - **Puerto TCP**: Puerto del destino (ej. `57892` o cualquier otro)
3. Guarda. Ahora puedes usar el lector y el simulador.

## Envío TCP

Todo lo enviado incluye un carácter de fin de línea (`\n`) al final, listo para ser leído por una báscula, balanza o sistema receptor línea a línea.

## Documentación de usuario

La documentación completa de uso está disponible como PDF en los [Releases](https://github.com/jzgapps/multiLector/releases) del repositorio.

## Licencia

MIT
