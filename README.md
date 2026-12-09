# multiLector

Lector de códigos de barras por cámara que envía cada lectura por TCP (terminada en `\n`) a una IP y puerto configurables. Incluye simulador de báscula. Responsive para móvil y escritorio.

## Cómo funciona

Los navegadores no abren sockets TCP y la cámara exige HTTPS. Por eso `server/local-bridge.js` (Node.js) hace dos cosas en tu red local:

1. Sirve la app por HTTPS (certificado autofirmado) para que la cámara funcione.
2. Recibe `POST /api/tcp` y escribe los datos por TCP al destino configurado.

```
Móvil (https://IP-del-equipo:8443) --> puente Node.js --> TCP IP:puerto destino (ej. 192.168.1.29:57892)
```

## Uso

### Opción A: multiLector Bridge (Windows, recomendada)

Descarga e instala el MSI desde [Releases](https://github.com/jzgapps/multiLector/releases), ábrelo y pulsa **Iniciar puente**. Muestra la URL y un código QR para abrir la app desde el celular.

- El menú **Archivo** (y el clic derecho en el icono de la bandeja del sistema) ofrece **Minimizar a bandeja** y **Salir**; el botón **X** de la barra de título también minimiza a bandeja (el puente sigue corriendo hasta que elijas Salir).
- Campo **Espera entre lecturas (ms)** (por defecto 800): evita enviar el mismo código dos veces seguidas; se guarda en el equipo y se aplica al iniciar el puente.
- **Sonido (beep)**: al leer un código de barras o al enviar un peso de báscula simulada se reproduce un breve beep. Se puede activar/desactivar con el botón **Sonido** en la barra superior (se recuerda en el dispositivo).
- Requisitos: Node.js 18+ en el PATH y Microsoft Edge WebView2 Runtime (`winget install --id Microsoft.EdgeWebView2Runtime --source winget -e --silent --accept-package-agreements --accept-source-agreements`; en Windows 11 ya viene). El MSI trae `server/`, `static/` y `node_modules/` junto al .exe: **no hace falta clonar el repo**. Fallback opcional: `%USERPROFILE%\multiLector`. Si falta algo al abrir el Bridge, una consola (TUI) instala lo necesario con winget antes de arrancar.
- **tcpReceiverServer (opcional)**: el TUI del Bridge puede instalar tcpReceiverServer desde GitHub (`%ProgramFiles%\tcpReceiverServer\tcpReceiverServer.exe`). Es opcional: el Bridge funciona sin él.
- La desinstalacion elimina por completo `C:\Program Files\multiLector Bridge` (matando antes el proceso del puente); en un upgrade no se borra nada.

### Opción B: manual

```bash
git clone https://github.com/jzgapps/multiLector.git
cd multiLector
npm install
node server/local-bridge.js
```

1. La consola muestra la URL, por ejemplo `https://192.168.1.29:8443`.
2. Ábrela en el móvil (misma WiFi) y acepta el aviso del certificado.
3. Al primer inicio se pide la IP y el puerto del destino TCP (se guardan en localStorage; la IP se precarga con la de la URL).
4. **Leer**: pide permiso de cámara, escanea y envía el código + `\n`. Botón de flash si el dispositivo lo permite.
5. **Simular báscula**: peso máximo configurable, número aleatorio entre 0 y el máximo con 3 decimales, enviado + `\n`.

Variable `PORT` cambia el puerto HTTPS (por defecto 8443). Argumento `--cooldown <ms>` fija la espera entre lecturas del mismo código (por defecto 800, 0 lo desactiva).

## Documentación

- Guía de usuario (PDF) y **Guía del Desarrollador** (requisitos para correr los ejecutables, compilar el Bridge y hacer releases) en [Releases](https://github.com/jzgapps/multiLector/releases). Fuentes editables: `GUIA-USUARIO.md` y `GUIA-DESARROLLADOR.md`; se regeneran los PDF con `node generate-pdf.js`.

## Licencia

MIT
