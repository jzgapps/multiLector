# multiLector

Lector de codigos de barras por camara que envia cada lectura por TCP (terminada en `\n`) a una IP y puerto configurables. Incluye simulador de bascula. Responsive (iPhone 12 Pro Max y similares).

## Como funciona

Los navegadores no abren sockets TCP y la camara exige HTTPS. Por eso `server/local-bridge.js` (Node.js) hace dos cosas en tu red local:

1. Sirve la app por HTTPS (certificado autofirmado) para que la camara funcione.
2. Recibe `POST /api/tcp` y escribe los datos por TCP al destino configurado.

```
Movil (https://IP-del-equipo:8443) --> puente Node.js --> TCP IP:puerto destino (ej. 192.168.1.29:57892)
```

## Uso

```bash
git clone https://github.com/jzgapps/multiLector.git
cd multiLector
npm install
node server/local-bridge.js
```

1. La consola muestra las URL, por ejemplo `https://192.168.1.29:8443`.
2. Abrela en el movil (misma WiFi) y acepta el aviso del certificado.
3. Al primer inicio se pide la IP y el puerto del destino TCP (se guardan en localStorage).
4. **Leer**: pide permiso de camara, escanea y envia el codigo + `\n`. Boton de flash si el dispositivo lo permite.
5. **Simular bascula**: peso maximo configurable, numero aleatorio entre 0 y el maximo con 3 decimales, enviado + `\n`.

Variable `PORT` cambia el puerto HTTPS (por defecto 8443).

## Despliegue en Vercel

`https://multilector.vercel.app` sirve la misma interfaz, pero Vercel esta en internet y no puede llegar a IPs privadas (192.168.x.x). Sirve para probar la interfaz; para enviar a una red local usa el puente.

## Documentacion

Guia de usuario en PDF en [Releases](https://github.com/jzgapps/multiLector/releases).

## Licencia

MIT
