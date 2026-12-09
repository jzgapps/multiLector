# multiLector

Guia de usuario - version 2.0.0

## 1. Que hace

Lee codigos de barras con la camara del movil y envia cada lectura por TCP a una IP y puerto que tu
configuras. Cada envio termina con un salto de linea (\n). Incluye un simulador de bascula.

## 2. Iniciar el servidor

### Opcion A: multiLector Bridge (Windows, recomendada)

Descarga e instala el MSI desde la pagina de Releases, abre multiLector Bridge y pulsa **Iniciar
puente**. Muestra la URL y un codigo QR para abrir la app desde el celular.

- El menu **Archivo** (y el clic derecho en el icono de la bandeja del sistema) ofrece **Minimizar a
  bandeja** y **Salir**. El boton **X** de la barra de titulo tambien minimiza a bandeja: el puente
  sigue corriendo hasta que elijas Salir.
- Requisitos: Windows 10/11, Node.js 18 o superior y Microsoft Edge WebView2 Runtime (Windows 11 ya lo trae; para instalarlo: `winget install --id Microsoft.EdgeWebView2Runtime --source winget -e --silent --accept-package-agreements --accept-source-agreements`). No hace falta clonar el repo: el instalador trae todo lo necesario.
- Si al abrir el Bridge falta algun requisito, aparece una consola que comprueba todo y permite instalar Node.js o WebView2 desde esa misma ventana; cuando esta todo en verde, el Bridge arranca normalmente. Si todo esta bien, no se abre ninguna consola.

### Opcion B: manual

```
git clone https://github.com/jzgapps/multiLector.git
cd multiLector
npm install
node server/local-bridge.js
```

La consola muestra las direcciones, por ejemplo https://192.168.1.29:8443. Requiere Node.js 18 o
superior. El parametro --cooldown cambia la espera entre lecturas (ms).

## 3. Abrir la app en el movil

Conecta el movil a la misma red WiFi y abre la direccion HTTPS que mostro la consola (o escanea el
codigo QR del Bridge). El navegador avisara que el certificado no es de confianza: pulsa Avanzado /
Continuar. Es necesario para que la camara funcione.

## 4. Configurar el destino

Al primer inicio aparece la ventana Conexion de salida. Escribe la IP y el puerto TCP del equipo que
recibira los datos (ej. 192.168.1.29 y 57892) y pulsa Guardar. Se guarda en el navegador. La IP se
precarga con la de la URL actual. Para cambiarlo usa el icono de engranaje; el boton Reset
configuracion borra los datos guardados.

## 5. Leer codigos (boton Leer)

El navegador pide permiso de camara: aceptalo. Apunta el codigo al marco amarillo; al detectarlo se
envia por TCP y aparece una confirmacion. Tipos: Code 128, 39, 93, EAN-13, EAN-8, UPC-A, UPC-E,
ITF, Codabar, QR, Data Matrix y PDF417. Si el dispositivo lo permite aparece el boton de flash; en
algunos navegadores puede no estar disponible.

## 6. Espera entre lecturas (anti duplicados)

Para que no se envie el mismo codigo dos veces seguidas, el puente aplica una espera entre lecturas
(por defecto 800 ms): si llega el mismo codigo antes de que termine la espera, se omite y solo se
envia una vez.

- En multiLector Bridge: campo **Espera entre lecturas (ms)** antes de pulsar Iniciar puente (0 a
  60000; se guarda en el equipo).
- En modo manual: argumento `--cooldown <ms>` al lanzar `node server/local-bridge.js`.

## 7. Simular bascula

Pulsa Simular bascula, indica el peso maximo en kg (ej. 1) y pulsa Enviar peso: se muestra un numero
aleatorio entre 0 y el maximo con 3 decimales (ej. 0.847) y se envia con \n al final.

## 8. Sonido (beep)

Al leer un codigo de barras o al enviar un peso de bascula simulada se reproduce un breve beep
(agudo, sin archivos externos: se genera con la Web Audio API del navegador).

- En la barra superior aparece un boton **Sonido** para activarlo/desactivarlo.
- La eleccion se recuerda en el navegador (localStorage).
- Los navegadores bloquean el audio hasta que el usuario interactue con la pagina; el primer clic
  en Leer o Simular bascula activa el audio.

## 9. tcpReceiverServer (opcional)

tcpReceiverServer es una app de Windows que recibe los datos por TCP y los pega en el destino
(finalmente simula Enter tras pegar cuando el mensaje termina en \n). Es opcional: el Bridge
funciona sin ella.

- El TUI del Bridge (verificacion de requisitos al iniciar) puede instalar tcpReceiverServer
  desde https://github.com/jzgapps/tcpReceiverServer (ultimo release, MSI x64).
- Se instala en `C:\Program Files\tcpReceiverServer\tcpReceiverServer.exe`.
- Tras la instalacion, el Bridge lo ejecuta automaticamente; debes activarlo manualmente en su
  interfaz.

## 10. Version

La version en uso se muestra junto al logo, arriba a la izquierda, y en la ventana de configuracion.

## 11. Problemas frecuentes

- No pide camara: abre la direccion https:// (no http://) y acepta el certificado.

- No se pudo conectar: revisa que el equipo destino este encendido, la IP/puerto sean correctos y el
  puerto este accesible en la red.

- No abre desde el movil: movil y equipo deben estar en la misma red; revisa el firewall para el
  puerto 8443.

- Llegan codigos repetidos: aumenta la espera entre lecturas en el Bridge (o --cooldown) y revisa
  que no haya dos celulares leyendo a la vez.

- Datos viejos: usa Reset configuracion.
