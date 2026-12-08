/* multiLector — servidor puente local TCP
   Ejecutar en la maquina local que tiene acceso a la red (ej. 192.168.1.29:57892).
   Recibe HTTP POST desde Vercel y reenvia por TCP real al destino configurado.
   Tambien acepta WebSocket para envio de datos en tiempo real.
*/

import { createServer } from "http";
import { Socket } from "net";
import { WebSocketServer } from "ws";

const PORT = process.env.PORT || 57892;
const HOST = "0.0.0.0";

// Conexiones TCP activas por destino (ip:port -> socket)
const tcpConnections = new Map();

function getTcpConnKey(ip, port) {
  return `${ip}:${port}`;
}

function ensureTcpConnection(ip, port) {
  const key = getTcpConnKey(ip, port);
  let sock = tcpConnections.get(key);
  if (sock && !sock.destroyed) {
    return Promise.resolve(sock);
  }
  return new Promise((resolve, reject) => {
    const s = new Socket();
    s.connect(parseInt(port, 10), ip, () => {
      tcpConnections.set(key, s);
      resolve(s);
    });
    s.on("error", (err) => {
      tcpConnections.delete(key);
      reject(err);
    });
    s.on("close", () => {
      tcpConnections.delete(key);
    });
  });
}

function closeTcpConnection(ip, port) {
  const key = getTcpConnKey(ip, port);
  const sock = tcpConnections.get(key);
  if (sock && !sock.destroyed) {
    sock.destroy();
  }
  tcpConnections.delete(key);
}

const httpServer = createServer(async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }

  const url = new URL(req.url || "", `http://${req.headers.host}`);

  // Health check
  if (url.pathname === "/health" && req.method === "GET") {
    res.status(200).json({ status: "ok", port: PORT });
    return;
  }

  // TCP send endpoint
  if (url.pathname === "/api/tcp" && req.method === "POST") {
    let body = "";
    for await (const chunk of req) {
      body += chunk;
    }
    let payload;
    try {
      payload = JSON.parse(body);
    } catch {
      res.status(400).json({ error: "Cuerpo JSON invalido" });
      return;
    }
    const { ip, port, data } = payload;
    if (!ip || !port || !data) {
      res.status(400).json({ error: "Faltan campos: ip, port, data" });
      return;
    }
    try {
      const sock = await ensureTcpConnection(ip.trim(), parseInt(port, 10));
      sock.write(data + "\n");
      res.status(200).json({ sent: Buffer.byteLength(data + "\n") });
    } catch (err) {
      res.status(502).json({ error: `No se pudo conectar a ${ip}:${port}: ${err.message}` });
    }
    return;
  }

  // Close TCP connection endpoint
  if (url.pathname === "/api/tcp/close" && req.method === "POST") {
    let body = "";
    for await (const chunk of req) {
      body += chunk;
    }
    let payload;
    try {
      payload = JSON.parse(body);
    } catch {
      res.status(400).json({ error: "Cuerpo JSON invalido" });
      return;
    }
    const { ip, port } = payload;
    closeTcpConnection(ip, port);
    res.status(200).json({ closed: true });
    return;
  }

  res.status(404).json({ error: "No encontrado" });
});

// WebSocket server para envio de datos en tiempo real
const wss = new WebSocketServer({ server: httpServer, path: "/ws" });

wss.on("connection", (ws) => {
  let currentIp = null;
  let currentPort = null;
  let tcpSocket = null;

  ws.on("message", (message) => {
    try {
      const data = JSON.parse(message.toString());
      if (data.type === "connect") {
        // Conectar TCP al destino
        currentIp = data.ip;
        currentPort = data.port;
        ensureTcpConnection(currentIp, parseInt(currentPort, 10))
          .then((sock) => {
            tcpSocket = sock;
            tcpSocket.on("data", (chunk) => {
              ws.send(JSON.stringify({ type: "tcp-data", data: chunk.toString() }));
            });
            tcpSocket.on("close", () => {
              tcpSocket = null;
              ws.send(JSON.stringify({ type: "tcp-disconnected" }));
            });
            tcpSocket.on("error", (err) => {
              ws.send(JSON.stringify({ type: "tcp-error", error: err.message }));
            });
          })
          .catch((err) => {
            ws.send(JSON.stringify({ type: "tcp-connect-error", error: err.message }));
          });
      } else if (data.type === "send" && tcpSocket) {
        tcpSocket.write(data.data + "\n");
        ws.send(JSON.stringify({ type: "sent", bytes: Buffer.byteLength(data.data + "\n") }));
      } else if (data.type === "disconnect") {
        if (tcpSocket) {
          tcpSocket.destroy();
          tcpSocket = null;
        }
      }
    } catch (e) {
      ws.send(JSON.stringify({ type: "error", error: e.message }));
    }
  });

  ws.on("close", () => {
    if (tcpSocket) {
      tcpSocket.destroy();
    }
  });
});

httpServer.listen(PORT, HOST, () => {
  console.log(`multiLector servidor puente escuchando en http://${HOST}:${PORT}`);
  console.log(`WebSocket disponible en ws://${HOST}:${PORT}/ws`);
});
