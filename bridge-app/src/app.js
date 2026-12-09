"use strict";

const $ = (id) => document.getElementById(id);

const btnStart = $("btn-start");
const btnStop = $("btn-stop");
const infoPanel = $("info-panel");
const statusTitle = $("status-title");
const statusText = $("status-text");
const urlValue = $("url-value");
const qrContainer = $("qr-code");
let qrCode = null;

let bridgeInfo = null;

const cooldownInput = $("cooldown-input");
cooldownInput.value = localStorage.getItem("bridge.cooldown") || "800";
cooldownInput.addEventListener("change", () => {
  const v = Math.min(60000, Math.max(0, Number(cooldownInput.value) || 0));
  cooldownInput.value = String(v);
  localStorage.setItem("bridge.cooldown", String(v));
});

async function fetchConfig() {
  try {
    const res = await fetch("http://127.0.0.1:1/api/config", { cache: "no-store" });
    if (!res.ok) return null;
    return await res.json();
  } catch { return null; }
}

async function invoke(cmd, args = {}) {
  // Tauri 2: window.__TAURI__.core.invoke (withGlobalTauri: true)
  const inv = window.__TAURI__?.core?.invoke || window.__TAURI_INTERNALS__?.invoke;
  if (!inv) throw new Error("Tauri no disponible");
  return await inv(cmd, args);
}

async function startBridge() {
  btnStart.disabled = true;
  statusText.textContent = "Iniciando puente…";
  try {
    const info = await invoke("start_bridge", { cooldown: Number(cooldownInput.value) || 0 });
    bridgeInfo = info;
    statusTitle.textContent = "Servidor puente";
    statusText.textContent = "El servidor est\u00e1 ejecut\u00e1ndose en red local.";
    btnStart.hidden = true;
    btnStop.hidden = false;
    infoPanel.hidden = false;
    urlValue.textContent = info.url;
    renderQR(info.url);
  } catch (e) {
    statusText.textContent = "Error: " + (e.message || String(e));
    btnStart.disabled = false;
  }
}

async function stopBridge() {
  try {
    await invoke("stop_bridge");
  } catch {}
  btnStart.hidden = false;
  btnStop.hidden = true;
  infoPanel.hidden = true;
  statusTitle.textContent = "Servidor puente";
  statusText.textContent = "Servidor detenido.";
  btnStart.disabled = false;
  urlValue.textContent = "";
  qrContainer.innerHTML = "";
}

function renderQR(url) {
  qrContainer.innerHTML = "";
  // qrcode-generator: probar versiones hasta que quepa la URL
  for (let t = 1; t <= 10; t++) {
    try {
      const qr = qrcode(t, "M");
      qr.addData(url);
      qr.make();
      qrContainer.innerHTML = qr.createImgTag(5, 4);
      return;
    } catch { /* version muy chica para la URL */ }
  }
  qrContainer.textContent = "No se pudo generar el código QR";
}

btnStart.addEventListener("click", startBridge);
btnStop.addEventListener("click", stopBridge);

document.getElementById("btn-copy").addEventListener("click", () => {
  const url = urlValue.textContent;
  navigator.clipboard.writeText(url).then(() => {
    const btn = document.getElementById("btn-copy");
    const old = btn.textContent;
    btn.textContent = "Copiado";
    setTimeout(() => { btn.textContent = old; }, 1500);
  });
});

document.getElementById("btn-tcp-receiver").addEventListener("click", async () => {
  try {
    await invoke("launch_tcp_receiver");
    const btn = document.getElementById("btn-tcp-receiver");
    const old = btn.textContent;
    btn.textContent = "Lanzado";
    setTimeout(() => { btn.textContent = old; }, 2000);
  } catch (e) {
    alert("No se pudo lanzar tcpReceiverServer: " + e.message);
  }
});

// Escuchar eventos de Tauri
window.__TAURI__?.event?.listen("bridge-started", (payload) => {
  const url = payload.payload || payload.message || "";
  urlValue.textContent = url;
  renderQR(url);
});

window.__TAURI__?.event?.listen("bridge-stopped", () => {
  btnStart.hidden = false;
  btnStop.hidden = true;
  infoPanel.hidden = true;
  statusTitle.textContent = "Servidor puente";
  statusText.textContent = "Servidor detenido.";
  btnStart.disabled = false;
  urlValue.textContent = "";
  qrContainer.innerHTML = "";
});

// Al cargar, verificar si ya hay un puente corriendo (config)
(async () => {
  try {
    const info = await fetchConfig();
    if (info && info.running) {
      bridgeInfo = info;
      statusTitle.textContent = "Servidor puente";
      statusText.textContent = "El servidor ya estaba ejecut\u00e1ndose.";
      btnStart.hidden = true;
      btnStop.hidden = false;
      infoPanel.hidden = false;
      urlValue.textContent = info.url;
      renderQR(info.url);
    }
  } catch {}
})();
