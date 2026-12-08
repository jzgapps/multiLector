/* Genera GUIA-USUARIO.pdf y GUIA-DESARROLLADOR.pdf desde sus .md (pdfkit, sin red).
   Soporta: #/##/###, listas "- ", bloques ```codigo```, y en linea **negrita**, *cursilla*, `codigo`.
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
  const lines = fs.readFileSync(MD, "utf8").split(/\r?\n/);
  let y = MARGIN;
  let inFence = false;

  function ensure(space) {
    if (y + space > doc.page.height - MARGIN) {
      doc.addPage();
      y = MARGIN;
    }
  }

  // Divide **negrita** / *cursilla* / `codigo` en runs con estilo
  function parseRuns(text) {
    const runs = [];
    const re = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
    let last = 0, m;
    while ((m = re.exec(text))) {
      if (m.index > last) runs.push({ t: text.slice(last, m.index) });
      const tok = m[0];
      if (tok.startsWith("**")) runs.push({ t: tok.slice(2, -2), b: true });
      else if (tok.startsWith("`")) runs.push({ t: tok.slice(1, -1), c: true });
      else runs.push({ t: tok.slice(1, -1), i: true });
      last = m.index + tok.length;
    }
    if (last < text.length) runs.push({ t: text.slice(last) });
    return runs.filter((r) => r.t.length > 0);
  }

  function fontFor(r, size) {
    if (r.c) return size >= 15 ? "Courier-Bold" : "Courier";
    if (r.b && r.i) return "Helvetica-BoldOblique";
    if (r.b) return "Helvetica-Bold";
    if (r.i) return "Helvetica-Oblique";
    return "Helvetica";
  }

  // Renderiza runs en una linea con saltos de linea (continued conserva el ancho)
  function renderRuns(runs, x, y0, width, size, align) {
    ensure(size + 6);
    runs.forEach((r, i) => {
      const opts = { width, continued: i < runs.length - 1 };
      if (align) opts.align = align;
      doc.font(fontFor(r, size)).fontSize(size);
      if (i === 0) doc.text(r.t, x, y0, opts);
      else doc.text(r.t, opts);
    });
    y = doc.y + 3;
  }

  for (const raw of lines) {
    const line = raw.trimEnd();

    // bloques de codigo
    if (line.trim().startsWith("```")) { inFence = !inFence; continue; }
    if (inFence) {
      ensure(14);
      doc.font("Courier").fontSize(9.5).fillColor("#000")
        .text(line || " ", MARGIN + 10, y, { width: W - 20 });
      y = doc.y + 2;
      continue;
    }

    if (!line.trim()) { y += 8; continue; }

    if (line.startsWith("### ")) {
      renderRuns(parseRuns(line.slice(4)), MARGIN, y, W, 12);
      y += 4;
    } else if (line.startsWith("## ")) {
      ensure(30);
      y += 8;
      renderRuns(parseRuns(line.slice(3)), MARGIN, y, W, 15);
      y += 6;
    } else if (line.startsWith("# ")) {
      renderRuns(parseRuns(line.slice(2)), MARGIN, y, W, 22, "center");
      y += 8;
    } else if (line.startsWith("- ")) {
      ensure(17);
      const y0 = y; // la viñeta se dibuja en la linea base del texto
      renderRuns(parseRuns(line.slice(2)), MARGIN + 12, y, W - 12, 11);
      doc.font("Helvetica").fontSize(11).fillColor("#000").text("\u2022", MARGIN, y0);
    } else {
      renderRuns(parseRuns(line), MARGIN, y, W, 11);
    }
  }

  doc.end();
  console.log("OK ->", OUT);
}
