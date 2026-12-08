// multiLector API — proxy TCP para Vercel Function
// Recibe POST { ip, port, data } y reenvía por TCP real con salto de línea final

import { Socket } from "net";

export default async function handler(req, res) {
  // CORS
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    res.status(200).end();
    return;
  }

  if (req.method !== "POST") {
    res.status(405).json({ error: "Método no permitido" });
    return;
  }

  let body = "";
  for await (const chunk of req) {
    body += chunk;
  }

  let payload;
  try {
    payload = JSON.parse(body);
  } catch {
    res.status(400).json({ error: "Cuerpo JSON inválido" });
    return;
  }

  const { ip, port, data } = payload;

  if (!ip || !port || !data) {
    res.status(400).json({ error: "Faltan campos: ip, port, data" });
    return;
  }

  const addr = `${ip.trim()}:${port}`;

  try {
    const result = await new Promise((resolve, reject) => {
      const socket = new Socket();
      const timeout = setTimeout(() => {
        socket.destroy();
        reject(new Error("Tiempo de espera agotado"));
      }, 5000);

      socket.on("connect", () => {
        socket.write(data);
        socket.end();
      });

      socket.on("close", (hadError) => {
        clearTimeout(timeout);
        if (hadError) {
          reject(new Error("Conexión cerrada con error"));
        } else {
          resolve({ sent: Buffer.byteLength(data) });
        }
      });

      socket.on("error", (err) => {
        clearTimeout(timeout);
        reject(err);
      });

      socket.connect(parseInt(port, 10), ip.trim());
    });

    res.status(200).json(result);
  } catch (err) {
    res.status(502).json({ error: `No se pudo conectar a ${addr}: ${err.message}` });
  }
}
