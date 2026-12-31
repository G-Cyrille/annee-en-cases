// Trois sorties pour un même dessin : SVG à l'écran, PDF vectoriel, image PNG.
import { FONTS } from "./feuille.js";

const NS = "http://www.w3.org/2000/svg";
const meter = document.createElement("canvas").getContext("2d");
meter.textRendering = "geometricPrecision";
const widths = new Map();
export function measure(text, font, size) {
  const key = font + text;
  if (!widths.has(key)) {
    if (widths.size > 5000) widths.clear();
    meter.font = `${FONTS[font].weight} 100px "${FONTS[font].family}"`;
    widths.set(key, meter.measureText(text).width / 100);
  }
  return widths.get(key) * size;
}
export const fontsReady = () => Promise.all(Object.values(FONTS).map(f => document.fonts.load(`${f.weight} 20px "${f.family}"`, "aé1")));

const node = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const k in attrs) if (attrs[k] !== undefined) e.setAttribute(k, attrs[k]); return e; };
/** Un élément touche-t-il le morceau montré ? Large, pour ne jamais perdre un trait ou une lettre. */
function inside(i, { fromX, fromY, w, h }) {
  let [x1, y1, x2, y2] = i.t === "line" ? [i.x1, i.y1, i.x2, i.y2] : i.t === "rect" ? [i.x, i.y, i.x + i.w, i.y + i.h] : i.t === "circle" ? [i.x - i.r, i.y - i.r, i.x + i.r, i.y + i.r] : [];
  if (i.t === "text") { const long = measure(i.text, i.font, i.size); [x1, y1, x2, y2] = i.turn ? [i.x - i.size, i.y - long, i.x + i.size, i.y] : [i.x, i.y - i.size, i.x + long, i.y + i.size]; }
  return Math.max(x1, x2) >= fromX - 1 && Math.min(x1, x2) <= fromX + w + 1 && Math.max(y1, y2) >= fromY - 1 && Math.min(y1, y2) <= fromY + h + 1;
}
const r3 = v => Math.round(v * 1000) / 1000;

/** `view` : morceau d'un dessin plus grand, posé dans la page. */
export function toSvg({ w, h, items, view }) {
  // geometricPrecision : sans lui, les petites lettres se calent sur les pixels et débordent des largeurs mesurées.
  const svg = node("svg", { viewBox: `0 0 ${r3(w)} ${r3(h)}`, "text-rendering": "geometricPrecision" });
  if (view) {
    const part = toSvg({ w: view.w, h: view.h, items: view.items.filter(i => inside(i, view)) });
    for (const [k, v] of Object.entries({ x: view.x, y: view.y, width: view.w, height: view.h, viewBox: `${r3(view.fromX)} ${r3(view.fromY)} ${view.w} ${view.h}` })) part.setAttribute(k, v);
    svg.append(part);
  }
  for (const i of items) {
    if (i.t === "rect") svg.append(node("rect", { x: r3(i.x), y: r3(i.y), width: r3(i.w), height: r3(i.h), rx: i.r || undefined, fill: i.fill ?? "none", stroke: i.stroke, "stroke-width": i.sw, "shape-rendering": i.crisp ? "crispEdges" : undefined }));
    else if (i.t === "line") svg.append(node("line", { x1: r3(i.x1), y1: r3(i.y1), x2: r3(i.x2), y2: r3(i.y2), stroke: i.stroke, "stroke-width": r3(i.sw) }));
    else if (i.t === "circle") svg.append(node("circle", { cx: r3(i.x), cy: r3(i.y), r: r3(i.r), fill: i.fill }));
    else {
      const f = FONTS[i.font], t = node("text", { x: r3(i.x), y: r3(i.y), "font-family": f.family, "font-weight": f.weight, "font-size": r3(i.size), fill: i.fill, transform: i.turn ? `rotate(-90 ${r3(i.x)} ${r3(i.y)})` : undefined });
      t.textContent = i.text; svg.append(t);
    }
  }
  return svg;
}

function script(src) {
  return new Promise((ok, ko) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); ko(new Error("Le module PDF n’a pas pu être chargé.")); }; document.head.append(s); });
}
const base64 = buffer => { let s = ""; for (const c of new Uint8Array(buffer)) s += String.fromCharCode(c); return btoa(s); };

/** Emoji ou alphabet absents des polices du PDF : le texte est posé en image, tel que l'écran le montre. */
function picture(doc, i, x, y) {
  const long = measure(i.text, i.font, i.size) + i.size * 0.1, up = i.size * 1.1, tall = i.size * 1.5, k = 600 / 25.4, canvas = document.createElement("canvas");
  canvas.width = Math.ceil((i.turn ? tall : long) * k); canvas.height = Math.ceil((i.turn ? long : tall) * k);
  const c = canvas.getContext("2d"); c.scale(k, k); i.turn ? c.translate(up, long) : c.translate(0, up);
  letters(c, i);
  doc.addImage(canvas.toDataURL("image/png"), "PNG", i.turn ? x - up : x, i.turn ? y - long : y - up, i.turn ? tall : long, i.turn ? long : tall);
}
function letters(c, i) {
  if (i.turn) c.rotate(-Math.PI / 2);
  // Dessin à 100 px puis réduction : certains navigateurs arrondissent les très petites tailles.
  c.scale(i.size / 100, i.size / 100); c.fillStyle = i.fill; c.font = `${FONTS[i.font].weight} 100px "${FONTS[i.font].family}"`; c.fillText(i.text, 0, 0);
}

export async function toPdf(pages, title) {
  if (!window.jspdf) await script("vendor/jspdf.umd.min.js");
  const side = p => p.w > p.h ? "landscape" : "portrait";
  const doc = new window.jspdf.jsPDF({ unit: "mm", format: [pages[0].w, pages[0].h], orientation: side(pages[0]), compress: true });
  doc.setProperties({ title, creator: "L’année en cases" });
  await Promise.all(Object.entries(FONTS).map(async ([id, f]) => {
    const r = await fetch(`fonts/${f.file}`);
    if (!r.ok) throw new Error("Une police n’a pas pu être chargée.");
    doc.addFileToVFS(f.file, base64(await r.arrayBuffer())); doc.addFont(f.file, id, "normal");
  }));
  const put = (i, dx, dy) => {
    if (i.stroke) { doc.setDrawColor(i.stroke); doc.setLineWidth(i.sw); }
    if (i.t === "rect") { if (i.fill) doc.setFillColor(i.fill); const s = i.fill ? "F" : "S"; i.r ? doc.roundedRect(i.x + dx, i.y + dy, i.w, i.h, i.r, i.r, s) : doc.rect(i.x + dx, i.y + dy, i.w, i.h, s); }
    else if (i.t === "line") doc.line(i.x1 + dx, i.y1 + dy, i.x2 + dx, i.y2 + dy);
    else if (i.t === "circle") { doc.setFillColor(i.fill); doc.circle(i.x + dx, i.y + dy, i.r, "F"); }
    else {
      doc.setFont(i.font, "normal");
      const known = doc.getFont().metadata;
      if ([...i.text].some(c => !known.characterToGlyph(c.codePointAt(0)))) return picture(doc, i, i.x + dx, i.y + dy);
      doc.setFontSize(i.size * 72 / 25.4); doc.setTextColor(i.fill); doc.text(i.text, i.x + dx, i.y + dy, i.turn ? { angle: 90 } : undefined);
    }
  };
  pages.forEach((p, n) => {
    if (n) doc.addPage([p.w, p.h], side(p));
    if (p.view) {
      const v = p.view;
      doc.saveGraphicsState(); doc.rect(v.x, v.y, v.w, v.h, null); doc.clip(); doc.discardPath();
      for (const i of v.items) if (inside(i, v)) put(i, v.x - v.fromX, v.y - v.fromY);
      doc.restoreGraphicsState();
    }
    for (const i of p.items) put(i, 0, 0);
  });
  return doc.output("blob");
}

export async function toPng({ w, h, items }) {
  // 300 points par pouce. Au-delà de la taille qu'accepte le navigateur (iPhone surtout), on réduit.
  for (const max of [75e6, 16e6]) {
    const k = Math.min(300 / 25.4, Math.sqrt(max / (w * h))), canvas = document.createElement("canvas");
    canvas.width = Math.round(w * k); canvas.height = Math.round(h * k);
    const c = canvas.getContext("2d");
    if (!c) continue;
    c.scale(k, k); c.fillStyle = "#fff"; c.fillRect(0, 0, w, h);
    for (const i of items) {
      if (i.fill) c.fillStyle = i.fill;
      if (i.stroke) { c.strokeStyle = i.stroke; c.lineWidth = i.sw; }
      c.beginPath();
      if (i.t === "rect") { i.r ? c.roundRect(i.x, i.y, i.w, i.h, i.r) : c.rect(i.x, i.y, i.w, i.h); i.fill ? c.fill() : c.stroke(); }
      else if (i.t === "line") { c.moveTo(i.x1, i.y1); c.lineTo(i.x2, i.y2); c.stroke(); }
      else if (i.t === "circle") { c.arc(i.x, i.y, i.r, 0, 7); c.fill(); }
      else {
        c.save(); c.translate(i.x, i.y); letters(c, i); c.restore();
      }
    }
    const blob = await new Promise(ok => canvas.toBlob(ok, "image/png"));
    if (blob) return blob;
  }
  throw new Error("Image trop grande pour cet appareil. Choisir un format plus petit ou le PDF.");
}
