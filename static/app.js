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

const APP_VERSION = "2.0.0";
const EOLS = { lf: "\n", crlf: "\r\n", cr: "\r" };

/* ---------------- sonido (beep sin archivos externos) ---------------- */
let soundEnabled = true;
function loadSoundPref() {
  try {
    const v = localStorage.getItem("multilector.sound");
    soundEnabled = v !== null ? JSON.parse(v) : true;
  } catch { soundEnabled = true; }
}
function saveSoundPref() {
  try { localStorage.setItem("multilector.sound", JSON.stringify(soundEnabled)); } catch { /* no persistente */ }
}
function playBeep() {
  if (!soundEnabled) return;
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1760, ctx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.1, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.15);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.15);
  } catch { /* audio no disponible o bloqueado por el navegador */ }
}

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
  if (el) el.textContent = `Versión ${APP_VERSION}`;
}

/* ---------------- envío TCP vía servidor puente / API ---------------- */
async function sendTcp(data) {
  const cfg = store.cfg;
  if (!cfg) {
    openConfig(false);
    throw new Error("Falta configurar IP y puerto");
  }
  const res = await fetch("/api/tcp", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ip: cfg.ip, port: cfg.port, data: data.replace(/[\r\n]+$/, "") + (EOLS[cfg.eol] || "\n") }),
  });
  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try { detail = (await res.text()) || detail; } catch { /* cuerpo no legible */ }
    throw new Error(detail);
  }
  return cfg;
}

/* ---------------- modal configuración ---------------- */
const cfgInitial = !store.cfg;

function openConfig(firstRun) {
  const cfg = store.cfg;
  // IP por defecto: la de la URL (la IP local del puente) si no hay config guardada
  const defaultIp = validIp(location.hostname) ? location.hostname : "";
  $("cfg-ip").value = cfg ? cfg.ip : defaultIp;
  $("cfg-port").value = cfg ? String(cfg.port) : "";
  $("cfg-eol").value = (cfg && cfg.eol) || "lf";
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

$("btn-config").addEventListener("click", () => openConfig(false));\n\n$("btn-sound").addEventListener("click", () => {\n  soundEnabled = !soundEnabled;\n  saveSoundPref();\n  const label = $("sound-label");\n  const btn = $("btn-sound");\n  if (soundEnabled) {\n    label.textContent = "Sonido: ON";\n    btn.setAttribute("aria-pressed", "true");\n    btn.setAttribute("title", "Sonido: activado");\n    playBeep();\n  } else {\n    label.textContent = "Sonido: OFF";\n    btn.setAttribute("aria-pressed", "false");\n    btn.setAttribute("title", "Sonido: desactivado");\n  }\n});
$("cfg-cancel").addEventListener("click", () => {
  if (store.cfg) $("modal-config").hidden = true;
});

$("cfg-reset").addEventListener("click", () => {
  localStorage.removeItem("multilector.cfg");
  localStorage.removeItem("multilector.apiUrl");
  $("modal-config").hidden = true;
  toast("Configuración reseteada. Configura nuevamente.", "ok");
  setTimeout(() => openConfig(true), 500);
});

$("cfg-save").addEventListener("click", () => {
  const ip = $("cfg-ip").value.trim();
  const port = Number($("cfg-port").value.trim());
  const err = $("cfg-error");
  if (!validIp(ip)) {
    err.textContent = "Escribe una IP válida, por ejemplo 192.168.1.100";
    err.hidden = false;
    return;
  }
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    err.textContent = "El puerto debe ser un número entre 1 y 65535";
    err.hidden = false;
    return;
  }
  store.cfg = { ip, port, eol: $("cfg-eol").value };
  err.hidden = true;
  $("modal-config").hidden = true;
  refreshConn();
  toast("Conexión guardada", "ok");
});

/* ---------------- cámara / lectura ---------------- */
const readerEl = $("reader");
const videoEl = $("video");
const stillEl = $("reader-still");
let stream = null;
let detector = null;
let scanTimer = null;
let zxingMulti = null;
let lastCode = "";
let lastCodeAt = 0;
let flashOn = false;
let busy = false;

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = src;
    s.onload = resolve;
    s.onerror = () => reject(new Error("no se pudo cargar " + src));
    document.head.appendChild(s);
  });
}

async function loadZxing() {
  if (!window.ZXing) await loadScript("vendor/zxing.min.js");
  if (!window.ZXing) throw new Error("ZXing no disponible");
}

function getZxing() {
  if (zxingMulti) return zxingMulti;
  const F = ZXing.BarcodeFormat;
  const hints = new Map();
  hints.set(ZXing.DecodeHintType.POSSIBLE_FORMATS, [
    F.CODE_128, F.CODE_39, F.CODE_93, F.EAN_13, F.EAN_8, F.UPC_A, F.UPC_E,
    F.ITF, F.CODABAR, F.QR_CODE, F.DATA_MATRIX, F.PDF_417,
  ]);
  hints.set(ZXing.DecodeHintType.TRY_HARDER, true);
  zxingMulti = new ZXing.MultiFormatReader();
  zxingMulti.setHints(hints);
  return zxingMulti;
}

function grabFrame() {
  const w = videoEl.videoWidth;
  const h = videoEl.videoHeight;
  if (!w || !h) return null;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d").drawImage(videoEl, 0, 0, w, h);
  return canvas;
}

async function decodeCanvas(canvas) {
  if (detector) {
    try {
      const r = await detector.detect(canvas);
      if (r.length) return r[0].rawValue;
    } catch { /* se prueba con ZXing */ }
  }
  await loadZxing();
  const bitmap = new ZXing.BinaryBitmap(
    new ZXing.HybridBinarizer(new ZXing.HTMLCanvasElementLuminanceSource(canvas))
  );
  try {
    return getZxing().decode(bitmap).getText();
  } catch {
    return null; // NotFoundException: no hay codigo en este cuadro
  }
}

async function startReader() {
  if (!store.cfg) {
    openConfig(true);
    return;
  }
  readerEl.hidden = false;
  stillEl.hidden = true;
  busy = false;
  $("reader-toast").hidden = true;
  $("reader-hint").textContent = "Solicitando permiso de cámara…";
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false,
    });
  } catch (e) {
    stopReader();
    if (e.name === "NotAllowedError") {
      toast("Permiso de cámara denegado. Actívalo en los ajustes del sitio.", "err");
    } else {
      toast(`No se pudo abrir la cámara: ${e.message}`, "err");
    }
    return;
  }
  videoEl.srcObject = stream;
  try { await videoEl.play(); } catch { /* iOS puede bloquear autoplay */ }

  const track = stream.getVideoTracks()[0];
  const caps = track.getCapabilities ? track.getCapabilities() : {};
  $("reader-flash").hidden = !("torch" in caps);

  await new Promise((resolve) => {
    if (videoEl.readyState >= 2) return resolve();
    videoEl.addEventListener("loadeddata", () => resolve(), { once: true });
    setTimeout(resolve, 3000);
  });

  if ("BarcodeDetector" in window) {
    try {
      detector = new BarcodeDetector({
        formats: ["code_128", "code_39", "code_93", "ean_13", "ean_8", "upc_a", "upc_e",
          "itf", "codabar", "qr_code", "data_matrix", "pdf417"],
      });
    } catch { detector = null; }
  }
  try { await loadZxing(); } catch (e) { console.error(e); }
  $("reader-hint").textContent = "Apunta al código (o pulsa Capturar)";

  scanTimer = setInterval(async () => {
    if (busy || videoEl.readyState < 2) return;
    const frame = grabFrame();
    if (!frame) return;
    busy = true;
    try {
      const code = await decodeCanvas(frame);
      if (code) await onDetected(code);
    } finally {
      busy = false;
    }
  }, 350);
}

async function onDetected(code, force = false) {
  const now = Date.now();
  if (!code || (!force && code === lastCode && now - lastCodeAt < 2500)) return;
  lastCode = code;
  lastCodeAt = now;

  const toastEl = $("reader-toast");
  try {
    await sendTcp(code + "\n");\n    playBeep();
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
  scanTimer = null;
  detector = null;
  busy = false;
  if (stream) {
    stream.getTracks().forEach((t) => t.stop());
    stream = null;
  }
  videoEl.srcObject = null;
  stillEl.hidden = true;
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

$("reader-capture").addEventListener("click", async () => {
  if (!stream || busy) return;
  const frame = grabFrame();
  if (!frame) {
    toast("La cámara aún no está lista", "err");
    return;
  }
  busy = true;
  const btn = $("reader-capture");
  btn.disabled = true;
  stillEl.src = frame.toDataURL("image/jpeg", 0.8);
  stillEl.hidden = false;
  $("reader-hint").textContent = "Leyendo imagen…";
  try {
    const code = await decodeCanvas(frame);
    if (code) {
      await onDetected(code, true);
    } else {
      $("reader-toast").textContent = "No se detectó ningún código. Intenta de nuevo.";
      $("reader-toast").className = "reader-toast fail";
      $("reader-toast").hidden = false;
      setTimeout(() => { $("reader-toast").hidden = true; }, 2600);
    }
  } catch (e) {
    toast(`Error al leer la imagen: ${e.message}`, "err");
  }
  await new Promise((r) => setTimeout(r, 1200));
  stillEl.hidden = true;
  stillEl.removeAttribute("src");
  $("reader-hint").textContent = "Apunta al código (o pulsa Capturar)";
  btn.disabled = false;
  busy = false;
});

/* ---------------- simulador de báscula ---------------- */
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
    err.textContent = "Pon un peso máximo mayor que cero";
    err.hidden = false;
    return;
  }
  err.hidden = true;
  const value = (Math.random() * max).toFixed(3);
  $("scale-value").textContent = value;
  try {
    await sendTcp(`${value}\n`);
    playBeep();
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
    loadSoundPref();
    refreshConn();
    setVersionLabels();
    const cfg = store.cfg;
    const cfgInitial = !cfg || !cfg.ip || !cfg.port;
    if (cfgInitial) {
      openConfig(true);
    }
  } catch (e) {
    console.error("Error en inicializacion:", e);
    toast("Error al iniciar la aplicación. Refresca la página.", "err");
  }
}

init();


