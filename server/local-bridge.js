/* multiLector — servidor local: sirve la app por HTTPS y envía por TCP.
   Uso: node server/local-bridge.js   (puerto HTTPS por defecto 8443)
   Abrir desde el móvil: https://<IP-de-este-equipo>:8443  (aceptar el aviso del certificado) */

const https = require("https");
const http = require("http");
const net = require("net");
const fs = require("fs");
const os = require("os");
const path = require("path");
const selfsigned = require("selfsigned");

const args = process.argv.slice(2);
let PORT = Number(process.env.PORT) || 8443;
let HOST = "0.0.0.0";
let COOLDOWN = 800; // ms mínimos entre envíos del mismo código (evita duplicados)
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--port" && args[i + 1]) PORT = Number(args[i + 1]);
  if (args[i] === "--host" && args[i + 1]) HOST = args[i + 1];
  if (args[i] === "--cooldown" && args[i + 1]) {
    COOLDOWN = Math.min(60000, Math.max(0, Number(args[i + 1]) || 0));
  }
}

// Último código enviado (clave ip:puerto:datos) y cuándo, para el cooldown
let lastSent = { key: "", at: 0 };
const STATIC_DIR = path.join(__dirname, "..", "static");
// .cert junto al servidor en modo repo; NUNCA en Program Files (dejaría archivos
// que el MSI no conoce y la carpeta sobreviviría a la desinstalación) → perfil
const CERT_DIR = (() => {
  const underProgramFiles = ["ProgramFiles", "ProgramFiles(x86)"].some((v) => {
    const base = process.env[v];
    return base && __dirname.toLowerCase().startsWith(base.toLowerCase());
  });
  if (underProgramFiles) return path.join(os.homedir(), ".multilector", "cert");
  const local = path.join(__dirname, ".cert");
  try {
    fs.mkdirSync(local, { recursive: true });
    fs.accessSync(local, fs.constants.W_OK);
    return local;
  } catch {
    return path.join(os.homedir(), ".multilector", "cert");
  }
})();
const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png",
  ".webmanifest": "application/manifest+json",
};

function json(res, code, obj) {
  res.writeHead(code, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" });
  res.end(JSON.stringify(obj));
}

function sendTcp(ip, port, data) {
  return new Promise((resolve, reject) => {
    const finalData = /[\r\n]$/.test(data) ? data : data + "\n";
    const s = net.connect({ host: ip, port }, () => s.end(finalData, () => resolve(Buffer.byteLength(finalData))));
    s.setTimeout(5000, () => { s.destroy(); reject(new Error("tiempo de espera agotado")); });
    s.on("error", reject);
  });
}

async function handler(req, res) {
  const url = new URL(req.url, "http://x");
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    });
    return res.end();
  }
  if (url.pathname === "/api/tcp" && req.method === "POST") {
    let body = "";
    for await (const c of req) body += c;
    let p;
    try { p = JSON.parse(body); } catch { return json(res, 400, { error: "JSON inválido" }); }
    const port = Number(p.port);
    if (!p.ip || !Number.isInteger(port) || typeof p.data !== "string" || !p.data) {
      return json(res, 400, { error: "Faltan campos: ip, port, data" });
    }
    // Cooldown: si es el mismo código y aún no pasó la espera, no se reenvía
    const key = `${String(p.ip).trim()}:${port}:${p.data}`;
    const now = Date.now();
    if (COOLDOWN > 0 && key === lastSent.key && now - lastSent.at < COOLDOWN) {
      console.log(`TCP DUP omitido (espera ${COOLDOWN} ms): ${JSON.stringify(p.data)}`);
      return json(res, 200, { dedup: true });
    }
    lastSent = { key, at: now };
    try {
      const sent = await sendTcp(String(p.ip).trim(), port, p.data);
      console.log(`TCP -> ${p.ip}:${port} ${JSON.stringify(p.data)}`);
      return json(res, 200, { sent });
    } catch (e) {
      console.log(`TCP ERROR ${p.ip}:${port} ${e.message}`);
      return json(res, 502, { error: `No se pudo conectar a ${p.ip}:${port}: ${e.message}` });
    }
  }
  if (req.method === "GET") {
    const rel = url.pathname === "/" ? "index.html" : decodeURIComponent(url.pathname).replace(/^\/+/, "");
    const file = path.join(STATIC_DIR, rel);
    if (file.startsWith(STATIC_DIR) && fs.existsSync(file) && fs.statSync(file).isFile()) {
      res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-cache" });
      return fs.createReadStream(file).pipe(res);
    }
  }
  json(res, 404, { error: "No encontrado" });
}

async function loadCert() {
  const key = path.join(CERT_DIR, "key.pem"), crt = path.join(CERT_DIR, "cert.pem");
  if (fs.existsSync(key) && fs.existsSync(crt)) return { key: fs.readFileSync(key), cert: fs.readFileSync(crt) };
  const ips = Object.values(os.networkInterfaces()).flat().filter((i) => i.family === "IPv4").map((i) => i.address);
  const pems = await selfsigned.generate([{ name: "commonName", value: "multilector" }], {
    days: 825, keySize: 2048,
    extensions: [{ name: "subjectAltName", altNames: [
      { type: 2, value: "localhost" }, ...ips.map((ip) => ({ type: 7, ip })),
    ] }],
  });
  fs.mkdirSync(CERT_DIR, { recursive: true });
  fs.writeFileSync(key, pems.private);
  fs.writeFileSync(crt, pems.cert);
  return { key: pems.private, cert: pems.cert };
}

loadCert().then((creds) => {
  https.createServer(creds, handler).listen(PORT, "0.0.0.0", () => {
    console.log("multiLector listo. Abre desde el móvil (misma red) y acepta el certificado:");
    for (const i of Object.values(os.networkInterfaces()).flat()) {
      if (i.family === "IPv4" && !i.internal) console.log(`  https://${i.address}:${PORT}`);
    }
  });
});
