/* multiLector — logica de la consola */

"use strict";

const $ = (id) => document.getElementById(id);

const store = {
  get cfg() {
    try {
      const raw = localStorage.getItem("multilector.cfg");
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  },
  set cfg(v) {
    localStorage.setItem("multilector.cfg", JSON.stringify(v));
  },
};

const APP_VERSION = "1.3.7";

/* ---------------- toasts ---------------- */
let toastTimer;
function toast(msg, kind = "") {
  const el = $("global-toast");
  el.textContent = msg;
  el.className = `global-toast ${kind}`;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 3200);
}

/* ---------------- actividad ---------------- */
function logLine(text, ok) {
  const list = $("log-list");
  const empty = list.querySelector(".log-empty");
  if (empty) empty.remove();
  const li = document.createElement("li");
  if (!ok) li.classList.add("fail");
  const now = new Date();
  const time = now.toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  li.innerHTML = `<span></span><span class="meta"></span>`;
  li.firstChild.textContent = text;
  li.lastChild.textContent = `${ok ? "enviado" : "error"} · ${time}`;
  list.prepend(li);
  while (list.children.length > 8) list.lastChild.remove();
}

function setConn(state, label) {
  $("conn-dot").className = `conn-dot ${state}`;
  $("conn-label").textContent = label;
}

function refreshConn() {
  const cfg = store.cfg;
  if (cfg) setConn("ok", `Destino ${cfg.ip}:${cfg.port}`);
  else setConn("", "Sin configurar · define IP y puerto");
}

function setVersionLabels() {
  const el = $("cfg-version");
  if (el) el.textContent = `Version ${APP_VERSION}`;
}

/* ---------------- envio TCP via servidor puente / API ---------------- */
async function sendTcp(data) {
  const cfg = store.cfg;
  if (!cfg) {
    openConfig(false);
    throw new Error("Falta configurar IP y puerto");
  }
  const res = await fetch("/api/tcp", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ip: cfg.ip, port: cfg.port, data }),
  });
  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try { detail = (await res.text()) || detail; } catch { /* cuerpo no legible */ }
    throw new Error(detail);
  }
  return cfg;
}

/* ---------------- modal configuracion ---------------- */
const cfgInitial = !store.cfg;

function openConfig(firstRun) {
  const cfg = store.cfg;
  $("cfg-ip").value = cfg ? cfg.ip : "";
  $("cfg-port").value = cfg ? String(cfg.port) : "";
  $("cfg-error").hidden = true;
  $("cfg-cancel").hidden = firstRun;
  $("modal-config").hidden = false;
  setTimeout(() => $("cfg-ip").focus(), 60);
  setVersionLabels();
}

function validIp(ip) {
  if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(ip)) return false;
  return ip.split(".").every((o) => Number(o) <= 255);
}

function validUrl(url) {
  if (!url || url.trim() === "") return false;
  try {
    const u = new URL(url);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

$("btn-config").addEventListener("click", () => openConfig(false));
$("cfg-cancel").addEventListener("click", () => {
  if (store.cfg) $("modal-config").hidden = true;
});

$("cfg-reset").addEventListener("click", () => {
  localStorage.removeItem("multilector.cfg");
  localStorage.removeItem("multilector.apiUrl");
  $("modal-config").hidden = true;
  toast("Configuracion reseteada. Configura nuevamente.", "ok");
  setTimeout(() => openConfig(true), 500);
});

$("cfg-save").addEventListener("click", () => {
  const ip = $("cfg-ip").value.trim();
  const port = Number($("cfg-port").value.trim());
  const err = $("cfg-error");
  if (!validIp(ip)) {
    err.textContent = "Escribe una IP valida, por ejemplo 192.168.1.100";
    err.hidden = false;
    return;
  }
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    err.textContent = "El puerto debe ser un numero entre 1 y 65535";
    err.hidden = false;
    return;
  }
  store.cfg = { ip, port };
  err.hidden = true;
  $("modal-config").hidden = true;
  refreshConn();
  toast("Conexion guardada", "ok");
});

/* ---------------- camara / lectura ---------------- */
const readerEl = $("reader");
const videoEl = $("video");
let stream = null;
let detector = null;
let scanTimer = null;
let canvasScanInterval = null;
let zxingCanvas = null;
let zxingReader = null;
let lastCode = "";
let lastCodeAt = 0;
let flashOn = false;

async function startReader() {
  if (!store.cfg) {
    openConfig(true);
    return;
  }
  readerEl.hidden = false;
  $("reader-toast").hidden = true;
  $("reader-hint").textContent = "Solicitando permiso de camara…";
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false,
    });
  } catch (e) {
    stopReader();
    if (e.name === "NotAllowedError") {
      toast("Permiso de camara denegado. Activalo en los ajustes del sitio.", "err");
    } else {
      toast(`No se pudo abrir la camara: ${e.message}`, "err");
    }
    return;
  }
  videoEl.srcObject = stream;
  try { await videoEl.play(); } catch { /* iOS puede bloquear autoplay sin interaccion */ }

  const track = stream.getVideoTracks()[0];
  const caps = track.getCapabilities ? track.getCapabilities() : {};
  const hasTorch = "torch" in caps;
  $("reader-flash").hidden = !hasTorch;
  if (!hasTorch) {
    toast("Este dispositivo no permite controlar el flash desde el navegador.", "err");
  }

  // Esperar a que el video tenga datos antes de iniciar el lector
  await new Promise((resolve) => {
    if (videoEl.readyState >= 2) return resolve();
    videoEl.addEventListener("loadeddata", () => resolve(), { once: true });
    setTimeout(() => resolve(), 3000);
  });

  if ("BarcodeDetector" in window) {
    try {
      detector = new BarcodeDetector({
        formats: [
          "code_128", "code_39", "code_93", "ean_13", "ean_8", "upc_a", "upc_e",
          "itf", "codabar", "qr_code", "data_matrix", "pdf417",
        ],
      });
      pollNative();
      return;
    } catch { detector = null; }
  }
  await startZxing();
}

function pollNative() {
  scanTimer = setInterval(async () => {
    if (!detector || videoEl.readyState < 2) return;
    try {
      const codes = await detector.detect(videoEl);
      if (codes.length) onDetected(codes[0].rawValue);
    } catch { /* frame no analizable, se reintenta */ }
  }, 300);
}

async function startZxing() {
  $("reader-hint").textContent = "Cargando lector…";
  try {
    if (!window.ZXing) {
      const cdnUrls = [
        "/vendor/zxing.min.js",
      ];
      let loaded = false;
      for (const cdn of cdnUrls) {
        try {
          await loadScript(cdn);
          if (window.ZXing) { loaded = true; break; }
        } catch { /* probar siguiente CDN */ }
      }
      if (!loaded) throw new Error("ZXing no se cargo desde ningun CDN");
    }
    if (!window.ZXing) throw new Error("ZXing no disponible");

    zxingReader = new ZXing.BrowserMultiFormatReader();
    const hints = new Map();
    hints.set(ZXing.DecodeHintType.POSSIBLE_FORMATS, [
      ZXing.BarcodeFormat.CODE_128, ZXing.BarcodeFormat.CODE_39,
      ZXing.BarcodeFormat.CODE_93, ZXing.BarcodeFormat.EAN_13,
      ZXing.BarcodeFormat.EAN_8, ZXing.BarcodeFormat.UPC_A,
      ZXing.BarcodeFormat.UPC_E, ZXing.BarcodeFormat.ITF,
      ZXing.BarcodeFormat.CODABAR, ZXing.BarcodeFormat.QR_CODE,
      ZXing.BarcodeFormat.DATA_MATRIX, ZXing.BarcodeFormat.PDF_417,
    ]);

    // En iOS (Safari) decodeFromStream y decodeFromVideoElement fallan.
    // Solucion: tomar capturas del video en un canvas y usar decodeFromImage.
    // El canvas debe estar en el DOM para que drawImage funcione en iOS.
    const canvas = document.createElement("canvas");
    zxingCanvas = canvas;
    canvas.style.position = "absolute";
    canvas.style.opacity = "0";
    canvas.style.pointerEvents = "none";
    canvas.width = videoEl.videoWidth || 640;
    canvas.height = videoEl.videoHeight || 480;
    document.body.appendChild(canvas);
    const ctx = canvas.getContext("2d");

    console.log("ZXing iniciado, canvas creado:", canvas.width, "x", canvas.height);

    let scanning = true;
    canvasScanInterval = setInterval(async () => {
      if (!scanning || !videoEl || videoEl.readyState < 2) return;
      try {
        ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
        const result = await zxingReader.decodeFromImage(canvas, { hints });
        if (result) {
          scanning = false;
          clearInterval(canvasScanInterval);
          console.log("Codigo detectado:", result.getText());
          onDetected(result.getText());
        }
      } catch (err) {
        console.log("ZXing frame error:", err.message);
      }
    }, 500);

    $("reader-hint").textContent = "Apunta al codigo de barras";
  } catch (e) {
    console.error("ZXing fallo:", e);
    $("reader-hint").textContent = "Lector no disponible: " + (e?.message || "error desconocido");
    toast("Lector no disponible en este navegador", "err");
  }
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = src;
    s.onload = resolve;
    s.onerror = () => reject(new Error("no se pudo cargar el lector"));
    document.head.appendChild(s);
  });
}

async function onDetected(code) {
  const now = Date.now();
  if (!code || (code === lastCode && now - lastCodeAt < 2500)) return;
  lastCode = code;
  lastCodeAt = now;

  const toastEl = $("reader-toast");
  try {
    await sendTcp(code + "\n");
    toastEl.textContent = `Enviado: ${code}`;
    toastEl.className = "reader-toast";
    logLine(code, true);
    setConn("ok", `Destino ${store.cfg.ip}:${store.cfg.port}`);
  } catch (e) {
    toastEl.textContent = `Error: ${e.message}`;
    toastEl.className = "reader-toast fail";
    logLine(code, false);
    setConn("err", e.message);
  }
  toastEl.hidden = false;
  setTimeout(() => { toastEl.hidden = true; }, 2600);
}

function stopReader() {
  clearInterval(scanTimer);
  clearInterval(canvasScanInterval);
  scanTimer = null;
  canvasScanInterval = null;
  if (zxingCanvas && zxingCanvas.parentNode) {
    zxingCanvas.parentNode.removeChild(zxingCanvas);
    zxingCanvas = null;
  }
  if (zxingReader) {
    try { zxingReader.reset(); } catch { /* ya detenido */ }
    zxingReader = null;
  }
  detector = null;
  if (stream) {
    stream.getTracks().forEach((t) => t.stop());
    stream = null;
  }
  videoEl.srcObject = null;
  flashOn = false;
  readerEl.hidden = true;
}

$("btn-read").addEventListener("click", startReader);
$("reader-close").addEventListener("click", stopReader);

$("reader-flash").addEventListener("click", async () => {
  if (!stream) return;
  const track = stream.getVideoTracks()[0];
  flashOn = !flashOn;
  try {
    await track.applyConstraints({ advanced: [{ torch: flashOn }] });
    $("reader-flash").setAttribute("aria-pressed", String(flashOn));
  } catch {
    flashOn = false;
    toast("Este dispositivo no permite controlar el flash", "err");
  }
});

/* ---------------- simulador de bascula ---------------- */
let scaleTimer = null;

function stopScale() {
  clearInterval(scaleTimer);
  scaleTimer = null;
  $("modal-scale").hidden = true;
}

$("btn-scale").addEventListener("click", () => {
  if (!store.cfg) {
    openConfig(true);
    return;
  }
  $("scale-error").hidden = true;
  $("scale-value").textContent = "0.000";
  $("modal-scale").hidden = false;
});

$("scale-send").addEventListener("click", async () => {
  const max = Number($("scale-max").value);
  const err = $("scale-error");
  if (!Number.isFinite(max) || max <= 0) {
    err.textContent = "Pon un peso maximo mayor que cero";
    err.hidden = false;
    return;
  }
  err.hidden = true;
  const value = (Math.random() * max).toFixed(3);
  $("scale-value").textContent = value;
  try {
    await sendTcp(`${value}\n`);
    logLine(`${value} kg`, true);
    refreshConn();
    toast(`${value} kg enviado`, "ok");
  } catch (e) {
    logLine(`${value} kg`, false);
    setConn("err", e.message);
    toast(e.message, "err");
  }
});

$("scale-stop").addEventListener("click", stopScale);

/* ---------------- arranque ---------------- */
function init() {
  try {
    refreshConn();
    setVersionLabels();
    const cfg = store.cfg;
    const cfgInitial = !cfg || !cfg.ip || !cfg.port;
    if (cfgInitial) {
      openConfig(true);
    }
  } catch (e) {
    console.error("Error en inicializacion:", e);
    toast("Error al iniciar la aplicacion. Refresca la pagina.", "err");
  }
}

init();
