# multiLector

Lector de codigos de barras por camara con envio por TCP. Diseñado para usarse desde dispositivos moviles (iPhone 12 Pro Max y pantallas similares) de forma totalmente responsive.

Servidor en Rust (axum) que actúa de puente: el navegador envía los datos por HTTP y Rust los reenvía al destino TCP configurado (los navegadores no pueden abrir sockets TCP crudos).

## Funciones

1. **Leer (lector de codigos)** — Abre la camara trasera y escanea codigos de barras (Code 128, 39, 93, EAN-13, EAN-8, UPC-A, UPC-E, ITF, Codabar, QR, Data Matrix, PDF417). Cada código leído se envía por TCP con un salto de línea final (`\n`).
2. **Flash** — Botón en pantalla para encender/apagar el flash si el dispositivo lo permite.
3. **Simular báscula** — Configura el peso máximo (kg), genera un número aleatorio entre 0 y ese valor con 3 decimales y lo envía automáticamente por TCP con `\n`.
4. **Configuración** — IP y puerto de destino guardados en `localStorage` del dispositivo. Si no están definidos, aparece un modal obligatorio al iniciar.

## Requisitos

- Navegador moderno con acceso a la cámara (Chrome, Edge, Safari en iOS 15+ recomendado para `BarcodeDetector`).
- Permiso de cámara concedido.
- Un destino TCP escuchando en la IP y puerto configurados.

## Instalación y ejecución

### Opción A: descargar binario (release)

1. Ve a [Releases](https://github.com/jzgapps/multiLector/releases) y descarga el binario para tu sistema.
2. Ejecútalo: `./multiLector` (o `multiLector.exe`).
3. Abre el navegador en `http://localhost:8080` (o el puerto que use `PORT`).

### Opción B: desde código fuente

```bash
git clone https://github.com/jzgapps/multiLector.git
cd multiLector
cargo run --release
```

Luego abre `http://localhost:8080`.

### Variables de entorno

| Variable | Valor por defecto | Descripción |
|----------|-------------------|-------------|
| `PORT` | `8080` | Puerto del servidor web multiLector |

## Despliegue en GitHub Pages

El frontend estático está desplegado en GitHub Pages:

**URL:** https://jzgapps.github.io/multiLector/

### ⚠️ Arquitectura: frontend en Pages + backend por separado

GitHub Pages solo puede servir archivos estáticos (HTML/CSS/JS). **No puede ejecutar el servidor Rust.** Por eso el despliegue en Pages tiene dos partes:

1. **Frontend (en GitHub Pages):** la interfaz de usuario (lector, báscula, configuración).
2. **Backend Rust (`/api/tcp`):** debe desplegarse por separado en cualquier plataforma que soporte Rust (Vercel, Railway, Render, Fly.io, un servidor propio, etc.). Es el endpoint que recibe el POST del navegador y reenvía los datos al destino TCP real.

### Configurar la URL del backend

Cuando abras la app en GitHub Pages, el modal de configuración incluye un campo opcional **"URL del servidor backend"**. Rellenalo con la URL donde desplegaste el servidor Rust (ej. `https://multilector-backend.vercel.app`). Si lo dejas vacio, la app intentara usar `/api/tcp` en el mismo dominio (solo funciona si frontend y backend estan juntos).

Luego configura la **IP del destino** y **Puerto** (el equipo real que recibira los datos TCP, ej. una báscula o impresora).

### Desplegar el backend Rust en Render

Render soporta despliegue directo desde Docker. El repositorio incluye `Dockerfile` y `render.yaml`.

1. Conecta tu cuenta de Render con este repositorio de GitHub.
2. Crea un **Web Service** usando el `Dockerfile` en la raíz del proyecto.
3. Render construirá la imagen y desplegará el backend.
4. Anota la URL que Render te asigne (ej. `https://multilector-backend.onrender.com`).

### Conectar el frontend (GitHub Pages) con el backend (Render)

Cuando abras la app en GitHub Pages:

1. Se abrirá el modal de configuración (si no hay IP/puerto guardados).
2. Rellena:
   - **URL del servidor backend**: la URL de tu backend en Render (ej. `https://multilector-backend.onrender.com`). Deja vacía solo si frontend y backend están en el mismo dominio.
   - **IP del destino**: la IP del equipo que recibirá los datos TCP (ej. una báscula, impresora o servidor local).
   - **Puerto**: el puerto TCP de destino (ej. `9100`).
3. Guarda. Ahora puedes usar el lector y el simulador.

### Variables de entorno del backend

| Variable | Valor por defecto | Descripción |
|----------|-------------------|-------------|
| `PORT` | `8080` | Puerto del servidor web multiLector |
| `RUST_LOG` | `info` | Nivel de logs de Rust |

## Despliegue completo (arquitectura recomendada)

```
Usuario (iPhone)
    |
    v
GitHub Pages (frontend estático, HTTPS)
    |  POST /api/tcp  (configurado con URL del backend)
    v
Render (backend Rust, puente TCP)
    |  TCP socket (ip:puerto configurados)
    v
Dispositivo destino (báscula, impresora, servidor)
```

## Uso desde el dispositivo móvil

1. Abre la URL del servidor (ej. `http://192.168.1.x:8080`).
2. Si es la primera vez, rellena **IP del destino** y **Puerto** en el modal y guarda.
3. Pulsa **Leer** para escanear códigos de barras con la cámara.
4. Pulsa **Simular báscula**, indica el peso máximo y envía el peso aleatorio.
5. Usa el botón **flash** dentro del lector si necesitas iluminación.

## Envío TCP

Todo lo enviado incluye un carácter de fin de línea (`\n`) al final, listo para ser leído por una báscula, balanza o sistema receptor línea a línea.

## Documentación de usuario

La documentación completa de uso está disponible en los [Releases](https://github.com/jzgapps/multiLector/releases) del repositorio.

## Licencia

MIT
