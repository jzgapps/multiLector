**multiLector**

Guia de usuario - version 1.3.0

## 1. Que hace

Lee codigos de barras con la camara del movil y envia cada lectura por TCP a una IP y puerto que tu 
configuras. Cada envio termina con un salto de linea (\n). Incluye un simulador de bascula.

## 2. Iniciar el servidor (una vez, en el equipo de la red local)

git clone https://github.com/jzgapps/multiLector.git
cd multiLector
npm install
node server/local-bridge.js

La consola muestra las direcciones, por ejemplo https://192.168.1.29:8443. Requiere Node.js 18 o 
superior.

## 3. Abrir la app en el movil

Conecta el movil a la misma red WiFi y abre la direccion HTTPS que mostro la consola. El navegador 
avisara que el certificado no es de confianza: pulsa Avanzado / Continuar. Es necesario para que la 
camara funcione.

## 4. Configurar el destino

Al primer inicio aparece la ventana Conexion de salida. Escribe la IP y el puerto TCP del equipo que 
recibira los datos (ej. 192.168.1.29 y 57892) y pulsa Guardar. Se guarda en el movil. Para cambiarlo 
usa el icono de engranaje; el boton Reset configuracion borra los datos guardados.

## 5. Leer codigos (boton Leer)

El navegador pide permiso de camara: aceptalo. Apunta el codigo al marco amarillo; al detectarlo se 
envia por TCP y aparece una confirmacion. Tipos: Code 128, 39, 93, EAN-13, EAN-8, UPC-A, UPC-E, 
ITF, Codabar, QR, Data Matrix y PDF417. Si el dispositivo lo permite aparece el boton de flash; en 
iPhone/Safari puede no estar disponible.

## 6. Simular bascula

Pulsa Simular bascula, indica el peso maximo en kg (ej. 1) y pulsa Enviar peso: se muestra un numero 
aleatorio entre 0 y el maximo con 3 decimales (ej. 0.847) y se envia con \n al final.

## 7. Version

La version en uso se muestra junto al logo, arriba a la izquierda, y en la ventana de configuracion.

## 8. Problemas frecuentes

- No pide camara: abre la direccion https:// (no http://) y acepta el certificado.

- No se pudo conectar: revisa que el equipo destino este encendido, la IP/puerto sean correctos y el 
puerto este accesible en la red.

- No abre desde el movil: movil y equipo deben estar en la misma red; revisa el firewall para el puerto 
8443.

- Datos viejos: usa Reset configuracion.