## Despliegue local - puente Tauri v1.6.0
- Nueva app de escritorio Windows: multiLector Bridge (Tauri 2)
- Carpeta bridge-app/ contiene el launcher Tauri que inicia el servidor puente Node.js local
- server/local-bridge.js acepta --port y --host para ejecutar en puerto libre
- Build: cd bridge-app && cargo tauri build genera MSI en src-tauri/target/release/bundle/msi/
- MSI instalado: multiLector Bridge_1.0.0_x64_en-US.msi (bridge-app v1.0.0)
- El puente sirve la app estatica por HTTPS local; desde el celular se escanea el codigo QR o se abre la URL mostrada por la app de escritorio
- Todo queda en local (sin GitHub Pages ni Vercel)
- GitHub Pages desactivado
- Proyecto Vercel multiLector eliminado
