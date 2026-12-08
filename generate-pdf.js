/* Genera GUIA-USUARIO.pdf y GUIA-DESARROLLADOR.pdf desde sus .md (pdfkit, sin red).
   Uso: node generate-pdf.js */
"use strict";

const fs = require("fs");
const path = require("path");
const PDFDocument = require("pdfkit");

const DOCS = ["GUIA-USUARIO", "GUIA-DESARROLLADOR"];

for (const name of DOCS) {
  build(name);
}

function build(name) {
const MD = path.join(__dirname, name + ".md");
const OUT = path.join(__dirname, name + ".pdf");

const doc = new PDFDocument({ margin: 54, size: "A4" });
doc.pipe(fs.createWriteStream(OUT));

const W = doc.page.width - 108; // ancho util
const FONT = "Helvetica";

const lines = fs.readFileSync(MD, "utf8").split(/\r?\n/);
let y = 54;

function ensure(space) {
  if (y + space > doc.page.height - 54) {
    doc.addPage();
    y = 54;
  }
}

for (const raw of lines) {
  const line = raw.trimEnd();

  if (!line.trim()) { y += 8; continue; }

  if (line.startsWith("### ")) {
    ensure(24);
    doc.font(FONT).fontSize(12).fillColor("#000").text(line.slice(4), 54, y, { width: W });
    y = doc.y + 4;
  } else if (line.startsWith("## ")) {
    ensure(30);
    y += 8;
    doc.font(FONT).fontSize(15).fillColor("#000").text(line.slice(3), 54, y, { width: W });
    y = doc.y + 6;
  } else if (line.startsWith("# ")) {
    ensure(40);
    doc.font(FONT).fontSize(22).fillColor("#000").text(line.slice(2), 54, y, { width: W, align: "center" });
    y = doc.y + 8;
  } else if (line.startsWith("- ")) {
    ensure(16);
    doc.font(FONT).fontSize(11).fillColor("#000").text("\u2022  " + line.slice(2), 66, y, { width: W - 12, align: "left" });
    y = doc.y + 3;
  } else {
    ensure(16);
    doc.font(FONT).fontSize(11).fillColor("#000").text(line, 54, y, { width: W, align: "left" });
    y = doc.y + 3;
  }
}

doc.end();
console.log("OK ->", OUT);
}
