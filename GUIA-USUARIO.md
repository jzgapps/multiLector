# Guía de usuario — multiLector

## ¿Qué hace multiLector?

multiLector es una aplicación web para leer códigos de barras con la cámara del dispositivo y enviar los datos por TCP a una IP y puerto que tú configuras. Incluye un simulador de báscula que genera un peso aleatorio y lo envía también por TCP.

Diseñado para usarse desde móviles (iPhone 12 Pro Max y similares) de forma totalmente responsive.

---

## 1. Primera vez que abres la app

Al iniciar, si no hay una conexión guardada, se abrirá automáticamente un **modal de configuración**. Debes rellenar:

- **IP del destino**: dirección IP del equipo o dispositivo que recibirá los datos (ej. `192.168.1.100`).
- **Puerto**: puerto TCP de destino (ej. `9100`).

Pulsa **Guardar**. Los valores se guardan en el almacenamiento local del dispositivo (`localStorage`) y no salen de él.

Para cambiar la conexión más tarde, pulsa el botón de engranaje (⚙) de la barra superior.

---

## 2. Leer códigos de barras

Pulsa el botón **Leer** (naranja). Se abrirá la cámara trasera:

1. Apunta el código de barras dentro del marco de lectura.
2. Cuando el código sea detectado, se enviará por TCP con un salto de línea final (`\n`).
3. Aparecerá un aviso en pantalla confirmando el envío y se registrará en el historial de actividad.

Si quieres repetir la lectura del mismo código, espera unos segundos o apunta a otro código.

### Tipos de códigos soportados
Code 128, Code 39, Code 93, EAN-13, EAN-8, UPC-A, UPC-E, ITF, Codabar, QR Code, Data Matrix y PDF417.

---

## 3. Flash (iluminación)

Dentro del lector de cámara aparece un botón de **flash**. Pulsa para encender o apagar la luz si el dispositivo lo permite. Si el botón no aparece, significa que tu dispositivo no permite controlar el flash desde el navegador.

---

## 4. Simular báscula

Pulsa el botón **Simular báscula**:

1. Escribe el **peso máximo** en kg (ej. `1` para 1 kg).
2. Se mostrará un número aleatorio entre 0 y ese valor con **3 decimales** (ej. `0.847`).
3. Pulsa **Enviar peso**: se envía automáticamente por TCP a la IP/puerto configurados con un salto de línea (`\n`) al final.
4. Puedes pulsar **Detener** para cerrar la ventana sin enviar.

---

## 5. Historial de actividad

Abajo de los botones principales aparece un registro con los últimos envíos (código leído o peso enviado), la hora y si el envío tuvo éxito o falló.

---

## 6. ¿Cómo se envían los datos?

Todo lo enviado por TCP termina con un carácter de fin de línea (`\n`), listo para ser leído línea por línea por una báscula, balanza o sistema receptor.

Ejemplo de lo que viaja por la red:

```
75012345678905
0.847
```

---

## 7. Instalación y ejecución

### Desde Release (recomendado)

Descarga el binario para tu sistema desde [Releases](https://github.com/jzgapps/multiLector/releases), ejecútalo y abre el navegador en `http://localhost:8080` (o el puerto indicado).

### Desde código fuente

```bash
git clone https://github.com/jzgapps/multiLector.git
cd multiLector
cargo run --release
```

El servidor web escucha en el puerto `8080` por defecto. Cambialo con la variable de entorno `PORT`:

```bash
PORT=3000 cargo run --release
```

---

## 8. Requisitos

- Navegador moderno con acceso a cámara (Chrome, Edge o Safari en iOS 15+).
- Permiso de cámara concedido al sitio.
- Un destino TCP escuchando en la IP y puerto configurados.

---

## 9. Solución de problemas

| Problema | Posible causa y solución |
|----------|--------------------------|
| No se abre el lector de cámara | Concede permiso de cámara. Prueba en Chrome/Edge o Safari. |
| El botón de flash no aparece | Tu dispositivo no permite controlar el flash desde el navegador. |
| "No se pudo conectar" | Verifica que la IP y puerto estén correctos y que haya un equipo escuchando en ese puerto. |
| No se guarda la configuración | Asegúrate de que el navegador permita `localStorage` (no modo privado/incógnito). |
| El código no se detecta | Mejora la iluminación, usa el flash, acerca el código o imprime con mejor contraste. |

---

## Soporte

Reporta problemas o sugerencias en [Issues](https://github.com/jzgapps/multiLector/issues) del repositorio.
