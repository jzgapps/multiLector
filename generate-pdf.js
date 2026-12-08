/* Genera GUIA-USUARIO.pdf y GUIA-DESARROLLADOR.pdf desde sus .md (pdfkit, sin red).
   Soporta: #/##/### (en negrita), listas "- " y "1. ", bloques ```codigo```,
   y en linea **negrita**, *cursiva*, `codigo`.
   Los saltos de linea de los .md (envoltura a ~100 col) se unen antes de renderizar:
   el parrafo fluye al ancho de pagina y los ** partidos entre lineas se parsean bien.
   Uso: node generate-pdf.js */
"use strict";

const fs = require("fs");
const path = require("path");
const PDFDocument = require("pdfkit");

const DOCS = ["GUIA-USUARIO", "GUIA-DESARROLLADOR"];
const MARGIN = 54;

for (const name of DOCS) build(name);

function build(name) {
  const MD = path.join(__dirname, name + ".md");
  const OUT = path.join(__dirname, name + ".pdf");

  const doc = new PDFDocument({ margin: MARGIN, size: "A4" });
  doc.pipe(fs.createWriteStream(OUT));

  const W = doc.page.width - MARGIN * 2;

  // --- Parseo en bloques: une los saltos de linea de los parrafos ---
  const blocks = [];
  let inFence = false;
  for (const rawLine of fs.readFileSync(MD, "utf8").split(/\r?\n/)) {
    const line = rawLine.replace(/\s+$/, "");
    if (line.trim().startsWith("```")) { inFence = !inFence; blocks.push({ type: "fence" }); continue; }
    if (inFence) { blocks.push({ type: "code", text: line }); continue; }
    if (!line.trim()) { blocks.push({ type: "blank" }); continue; }
    const h = /^(#{1,3})\s+(.*)$/.exec(line);
    if (h) { blocks.push({ type: "h" + h[1].length, text: h[2] }); continue; }
    const item = /^(\s*)(-\s+|\d+\.\s+)(.*)$/.exec(line);
    if (item) { blocks.push({ type: "item", text: item[2] + item[3] }); continue; }
    // linea de continuacion: se une al parrafo o viñeta anterior
    const last = blocks[blocks.length - 1];
    if (last && (last.type === "p" || last.type === "item")) last.text += " " + line.trim();
    else blocks.push({ type: "p", text: line.trim() });
  }

  let y = MARGIN;
  function ensure(space) {
    if (y + space > doc.page.height - MARGIN) {
      doc.addPage();
      y = MARGIN;
    }
  }

  // Divide **negrita** / *cursiva* / `codigo` en runs con estilo (recursivo: anida
  // codigo dentro de negrita, p.ej. **La seccion de `fichero`**)
  function parseRuns(text) {
    const runs = [];
    const re = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
    let last = 0, m;
    while ((m = re.exec(text))) {
      if (m.index > last) runs.push({ t: text.slice(last, m.index) });
      const tok = m[0];
      if (tok.startsWith("**")) {
        for (const r of parseRuns(tok.slice(2, -2))) runs.push({ ...r, b: true });
      } else if (tok.startsWith("`")) {
        runs.push({ t: tok.slice(1, -1), c: true });
      } else {
        for (const r of parseRuns(tok.slice(1, -1))) runs.push({ ...r, i: true });
      }
      last = m.index + tok.length;
    }
    if (last < text.length) runs.push({ t: text.slice(last) });
    return runs.filter((r) => r.t.length > 0);
  }

  function fontFor(r, size, heading) {
    if (r.c) return r.b || heading || size >= 15 ? "Courier-Bold" : "Courier";
    const b = r.b || heading;
    if (b && r.i) return "Helvetica-BoldOblique";
    if (b) return "Helvetica-Bold";
    if (r.i) return "Helvetica-Oblique";
    return "Helvetica";
  }

  // Renderiza runs en una linea con saltos de linea (continued conserva el ancho)
  function renderRuns(runs, x, y0, width, size, align, heading) {
    if (!runs.length) return;
    ensure(size + 6);
    runs.forEach((r, i) => {
      const opts = { width, continued: i < runs.length - 1 };
      if (align) opts.align = align;
      doc.font(fontFor(r, size, heading)).fontSize(size);
      if (i === 0) doc.text(r.t, x, y0, opts);
      else doc.text(r.t, opts);
    });
    y = doc.y + 3;
  }

  for (const b of blocks) {
    if (b.type === "blank") { y += 8; continue; }
    if (b.type === "fence") continue;

    if (b.type === "code") {
      ensure(14);
      doc.font("Courier").fontSize(9.5).fillColor("#000")
        .text(b.text || " ", MARGIN + 10, y, { width: W - 20 });
      y = doc.y + 2;
      continue;
    }

    if (b.type === "h1") {
      renderRuns(parseRuns(b.text), MARGIN, y, W, 22, "center", true);
      y += 8;
    } else if (b.type === "h2") {
      ensure(32);
      y += 8;
      renderRuns(parseRuns(b.text), MARGIN, y, W, 15, null, true);
      y += 6;
    } else if (b.type === "h3") {
      renderRuns(parseRuns(b.text), MARGIN, y, W, 12, null, true);
      y += 4;
    } else if (b.type === "item") {
      ensure(17);
      const y0 = y; // la viñeta se dibuja en la linea base del texto
      if (/^\d+\.\s/.test(b.text)) {
        renderRuns(parseRuns(b.text), MARGIN + 16, y, W - 16, 11);
      } else {
        renderRuns(parseRuns(b.text.slice(2)), MARGIN + 12, y, W - 12, 11);
        doc.font("Helvetica").fontSize(11).fillColor("#000").text("\u2022", MARGIN, y0);
      }
    } else {
      renderRuns(parseRuns(b.text), MARGIN, y, W, 11);
    }
  }

  doc.end();
  console.log("OK ->", OUT);
}
