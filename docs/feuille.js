// Compose la feuille en millimètres. Le même dessin sert à l'aperçu, au PDF, au PNG et à l'impression.
import { BUILTIN, FORMATS, isLeave, MONTHS, parts, POSTERS, readYear, WEEKDAYS, weekNumber, yearLabel } from "./dates.js";
import { distance, mix, ribbon, themeOf } from "./themes.js";

export const FONTS = {
  R: { family: "Radio Canada", weight: 400, file: "regular.ttf" },
  B: { family: "Radio Canada", weight: 700, file: "bold.ttf" },
  C: { family: "Radio Canada Condensed", weight: 500, file: "condensed.ttf" },
};
const CAP = 0.69;
const INK = "#1B2130", STRONG = "#8892A3";
const PLAIN = { paper: "#FFFFFF", ink: INK, dark: INK, soft: "#6A7385", line: "#C9D0DA", strong: STRONG, empty: "#F3F5F8" };
/** Papier, texte et traits d'un thème : les gris sont pris entre le papier et le texte. */
function tones({ paper, ink }) {
  if (paper === PLAIN.paper && ink === PLAIN.ink) return PLAIN;
  return { paper, ink, dark: luminance(ink) < 0.18 ? ink : INK, soft: mix(paper, ink, 0.66), line: mix(paper, ink, 0.2), strong: mix(paper, ink, 0.52), empty: mix(paper, ink, 0.05) };
}
const INITIALS = WEEKDAYS.map(w => w[0].toUpperCase());
const SHORT = ["janv.", "févr.", "mars", "avril", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

// Formes courtes, quand le nom complet ne tient pas dans la case.
const BRIEF = {
  "Lundi de Pâques": "Pâques", "Lundi de Pentecôte": "Pentecôte", "Vendredi saint": "Vend. saint", "Saint-Étienne": "St-Étienne", "Victoire 1945": "Victoire",
  "Fête du Travail": "Travail", "Fête nationale": "Nationale", "Saint-Valentin": "St-Valentin", "Saint-Nicolas": "St-Nicolas", "Fête des grands-mères": "Grands-mères", "Fête des mères": "Mères", "Fête des pères": "Pères", "Fête de la musique": "Musique",
  "Vacances d’été": "Été", "Vacances d’hiver": "Hiver", "Vacances de printemps": "Printemps", "Vacances de la Toussaint": "Toussaint", "Vacances de Noël": "Noël",
};

export const colorOf = (layer, theme) => typeof layer.color === "number" ? theme.colors[layer.color] : layer.color;
export const nameOf = layer => BUILTIN[layer.id]?.name ?? layer.name;

// Chaque A4 d'un poster garde un bord blanc que l'imprimante n'atteint pas, et recouvre un peu sa voisine.
const EDGE = 10, OVER = 6;
/** Découpe d'un poster : taille des A4 (`w`, `h`), partie imprimée (`uw`, `uh`), et ce que chaque feuille montre. */
export function poster(state) {
  if (!POSTERS[state.format]) return null;
  let [cols, rows, flat] = POSTERS[state.format];
  if (!state.landscape) [cols, rows, flat] = [rows, cols, !flat];
  const [w, h] = flat ? [297, 210] : [210, 297], uw = w - 2 * EDGE, uh = h - 2 * EDGE, tiles = [];
  for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) tiles.push({ col, row, x: EDGE + col * (uw - OVER), y: EDGE + row * (uh - OVER) });
  return { cols, rows, w, h, uw, uh, tiles };
}

export function pageSize(state) {
  const p = poster(state);
  if (p) return [p.cols * (p.uw - OVER) + OVER + 2 * EDGE, p.rows * (p.uh - OVER) + OVER + 2 * EDGE];
  const [w, h] = state.format === "libre" ? [state.w, state.h] : FORMATS[state.format];
  if (state.format === "libre") return [w, h];
  return state.landscape ? [h, w] : [w, h];
}

function luminance(hex) {
  const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function textOn(hex, { dark }) {
  const l = luminance(hex);
  // Le blanc est préféré dès qu'il reste lisible en gras : il se détache mieux des couleurs franches.
  return 1.05 / (l + 0.05) >= 3.4 || 1.05 / (l + 0.05) > (l + 0.05) / (luminance(dark) + 0.05) ? "#FFFFFF" : dark;
}

/** Pinceau : accumule des formes par plan, pour que les traits passent au-dessus des fonds. */
function brush(u, measure, T = PLAIN) {
  const planes = [[], [], [], []];
  const put = (plane, item) => planes[plane].push(item);
  const b = {
    u, measure, T,
    rect: (x, y, w, h, fill, r = 0, plane = 0) => put(plane, { t: "rect", x, y, w, h, r, fill }),
    line: (x1, y1, x2, y2, stroke = T.line, sw = 0.12 * u, plane = 2) => put(plane, { t: "line", x1, y1, x2, y2, stroke, sw }),
    frame: (x, y, w, h, r, stroke, sw) => put(2, { t: "rect", x, y, w, h, r, stroke, sw }),
    circle: (x, y, r, fill) => put(3, { t: "circle", x, y, r, fill }),
    /** `y` est le milieu des capitales. `turn` écrit de bas en haut, `x` devient alors le milieu. */
    text(text, x, y, size, { font = "R", fill = T.ink, align = "start", turn = false } = {}) {
      const shift = align === "start" ? 0 : measure(text, font, size) * (align === "end" ? 1 : 0.5), half = size * CAP / 2;
      put(3, turn ? { t: "text", text, x: x + half, y: y + shift, size, font, fill, turn } : { t: "text", text, x: x - shift, y: y + half, size, font, fill });
    },
    fit(text, font, size, max, floor = 0.8) {
      const w = measure(text, font, size);
      if (w <= max) return { text, size };
      const smaller = Math.max(floor, max / w) * size;
      if (measure(text, font, smaller) <= max * 1.001) return { text, size: smaller };
      let cut = text;
      while (cut.length > 1 && measure(cut + "…", font, smaller) > max) cut = cut.slice(0, -1).trimEnd();
      return { text: cut.length > 1 ? cut + "…" : "", size: smaller };
    },
    hatch(x, y, w, h, stroke) {
      const step = 1.35 * u, sw = 0.42 * u;
      // Origine commune à toute la feuille : les hachures de deux cases voisines se raccordent.
      for (let k = Math.ceil((x + y) / step) * step; k < x + w + y + h; k += step) {
        const x1 = Math.max(x, k - y - h), x2 = Math.min(x + w, k - y);
        if (x2 - x1 > 0.05 * u) b.line(x1, k - x1, x2, k - x2, stroke, sw, 1);
      }
    },
    /** Sans lignes, deux couleurs voisines se chevauchent : bord à bord, un fil de papier apparaîtrait entre elles. */
    join() {
      const key = (x, y) => `${Math.round(x * 50)} ${Math.round(y * 50)}`;
      for (const plane of planes.slice(0, 2)) {
        const rects = plane.filter(i => i.t === "rect" && i.fill), corners = new Set(rects.map(i => key(i.x, i.y)));
        for (const i of rects) {
          const right = corners.has(key(i.x + i.w, i.y)), below = corners.has(key(i.x, i.y + i.h));
          i.crisp = true; if (right) i.w += 0.5 * u; if (below) i.h += 0.5 * u;
        }
      }
    },
    items: () => planes.flat(),
  };
  return b;
}

const NO_MARK = [];
/** Peint le fond d'une case et renvoie ce que le texte doit savoir : sa couleur, son rond, la place prise par les bandes. */
function paint(b, state, marks, x, y, w, h, side) {
  const { u, T } = b, r = state.spaced ? Math.min(0.9 * u, w * 0.16, h * 0.16) : 0;
  const of = style => marks.filter(m => m.layer.style === style).map(m => colorOf(m.layer, state.theme));
  const [fill] = of("fond"), [hatch] = of("hachures"), [round] = of("rond");
  // Chaque repère en bande a son couloir sur toute la feuille : la bande reste continue d'un jour à l'autre.
  const bands = marks.filter(m => m.layer.style === "bande").map(m => [state.lanes?.get(m.layer.id) ?? 0, colorOf(m.layer, state.theme)]).sort((p, q) => q[0] - p[0]);
  if (fill || state.spaced) b.rect(x, y, w, h, fill ?? T.empty, r);
  if (hatch) { const i = state.spaced ? 0.25 * u : 0; b.hatch(x + i, y + i, w - 2 * i, h - 2 * i, hatch); }
  const lanes = state.lanes?.size ?? 1, many = lanes > 2, thick = Math.min((many ? 0.95 : 1.3) * u, (side === "right" ? w : h) * Math.min(many && side === "bottom" ? 0.08 : 0.13, 0.39 / lanes)), inset = state.spaced ? 0.45 * u : 0;
  bands.forEach(([i, c]) => {
    const off = inset + (i + 1) * thick + i * 0.2 * u, br = state.spaced ? thick * 0.4 : 0;
    if (side === "right") b.rect(x + w - off, y + inset, thick, h - 2 * inset, c, br, 1);
    else b.rect(x + inset, y + h - off, w - 2 * inset, thick, c, br, 1);
  });
  return { ink: fill ? textOn(fill, T) : T.ink, soft: fill ? textOn(fill, T) : hatch ? T.ink : T.soft, round, band: bands.length ? inset + (bands[0][0] + 1) * (thick + 0.2 * u) : 0 };
}

function wrap(b, text, size, max) {
  const lines = [""];
  for (const word of text.split(/(?<=[ -])/)) {
    if (b.measure(word.trimEnd(), "C", size) > max) return null;
    if (b.measure((lines.at(-1) + word).trimEnd(), "C", size) > max) lines.push("");
    lines[lines.length - 1] += word;
  }
  return lines.map(l => l.trimEnd());
}
const namesOf = (state, marks) => state.names ? [...new Set(marks.map(m => m.label).filter(Boolean))] : [];
const briefOf = name => BRIEF[name] ?? name.replace(/^(Hiver|Printemps) zone (?=[ABC]$)/, "$1 ");
/** Le plus grand texte entier qui tient : tous les noms, sinon le premier, sinon sa forme courte. */
function place(b, names, long, tall, size) {
  const all = names.join(", "), first = names[0], brief = briefOf(first);
  for (const [text, k] of [[all, 1], [all, 0.9], [first, 1], [first, 0.9], [first, 0.8], [brief, 1], [brief, 0.9], [brief, 0.8], [brief, 0.72], [brief, 0.64], [brief, 0.59]]) {
    const lines = wrap(b, text, size * k, long);
    if (lines && (lines.length - 1) * size * k * 1.08 + size * k * 0.8 <= tall) return { lines, s: size * k };
  }
  return null;
}
/** Écrit les noms du jour dans le rectangle donné : complets si possible, sinon le premier, abrégé puis coupé. */
function write(b, state, marks, { x, y, w, h }, size, fill, { valign = "bottom", align = "start", turn = false } = {}) {
  const names = namesOf(state, marks);
  if (!names.length) return;
  const [long, tall] = turn ? [h, w] : [w, h];
  let { lines, s } = place(b, names, long, tall, size) ?? {};
  if (!lines) { if (tall < size * 0.6) return; const f = b.fit(briefOf(names[0]), "C", size, long, 0.8); lines = [f.text]; s = f.size; }
  const step = s * 1.08, n = lines.length;
  lines.forEach((line, i) => {
    if (turn) b.text(line, x + w / 2 + (i - (n - 1) / 2) * step, y + h, s, { font: "C", fill, turn });
    else b.text(line, align === "center" ? x + w / 2 : x, valign === "bottom" ? y + h - s * 0.45 - (n - 1 - i) * step : y + h / 2 + (i - (n - 1) / 2) * step, s, { font: "C", fill, align });
  });
}

function number(b, look, d, cx, cy, size) {
  if (look.round) b.circle(cx, cy, size * 0.84, look.round);
  b.text(String(d), cx, cy, size, { font: "B", fill: look.round ? textOn(look.round, b.T) : look.ink, align: "center" });
}

/** Noms au bas d'une case dont le numéro est en haut à gauche. */
function corner(b, state, marks, look, x, y, w, h, size, small) {
  const { u } = b, side = 0.5 * u, top = y + size * (look.round ? 1.85 : 1.45);
  write(b, state, marks, { x: x + side, y: top, w: w - 2 * side, h: y + h - look.band - 0.35 * u - top }, small, look.ink);
}

/** Bandeau de couleur d'un mois ; une couleur proche du papier est cernée pour rester visible. */
function band(b, state, i, x, y, w, h) {
  const color = state.bands[i]; if (!color) return;
  b.rect(x, y, w, h, color);
  if (distance(color, b.T.paper) < 0.06) b.frame(x + 0.05 * b.u, y + 0.05 * b.u, w - 0.1 * b.u, h - 0.1 * b.u, 0, b.T.strong, 0.1 * b.u);
}

// --- Dispositions ---------------------------------------------------------------

function colonnes({ b, state, year, box, cells }) {
  const { u } = b, n = year.months.length, gap = (state.spaced ? 1.8 : 1.4) * u, pad = state.spaced ? 0.22 * u : 0;
  const head = 7 * u, cw = (box.w - gap * (n - 1)) / n, rh = (box.h - head) / 31;
  const size = Math.min(rh * 0.6, cw * 0.19, 5 * u), small = Math.min(size * 0.78, 2.5 * u);
  const numX = size * 1.95, labelX = numX + size * 0.98;
  // Colonnes étroites et cases hautes (12 mois en portrait) : le nom passe sous le numéro.
  const stacked = rh > size * 2.4;
  const heading = Math.min(...year.months.map(m => b.fit(MONTHS[m.m], "B", 4.2 * u, cw - 0.6 * u, 0.5).size));
  year.months.forEach((m, i) => {
    const x = box.x + i * (cw + gap), top = box.y + head;
    b.text(MONTHS[m.m], x + pad, box.y + 2.6 * u, heading, { font: "B" });
    band(b, state, i, x + pad, box.y + 5.3 * u, cw - 2 * pad, 0.95 * u);
    for (let day = m.first; day <= m.last; day++) {
      const p = parts(day), y = top + (p.d - 1) * rh, cy = y + rh * (stacked ? 0.33 : 0.5), marks = year.days.get(day) ?? NO_MARK;
      const c = { x: x + pad, y: y + pad, w: cw - 2 * pad, h: rh - 2 * pad };
      const look = paint(b, state, marks, c.x, c.y, c.w, c.h, "right");
      cells.push({ day, x, y, w: cw, h: rh });
      b.text(INITIALS[p.wd], x + size * 0.62, cy, size * 0.78, { fill: look.soft, align: "center" });
      number(b, look, p.d, x + numX, cy, size);
      let right = c.x + c.w - look.band - 0.7 * u;
      if (state.weeks && (p.wd === 0)) {
        const wk = String(weekNumber(day)), room = b.measure(wk, "C", small * 0.82) + 0.6 * u, names = namesOf(state, marks);
        // Un nom entier compte plus que le numéro de semaine : faute de place, le numéro s'efface.
        if (stacked || !names.length || place(b, names, right - room - x - labelX, rh, small)) { b.text(wk, right, cy, small * 0.82, { font: "C", fill: look.soft, align: "end" }); right -= room; }
      }
      const under = cy + size * 0.75, start = x + pad + size * 0.32;
      if (stacked) write(b, state, marks, { x: start, y: under, w: c.x + c.w - look.band - 0.4 * u - start, h: y + rh - pad - 0.3 * u - under }, small, look.ink, { valign: "middle" });
      else write(b, state, marks, { x: x + labelX, y, w: right - x - labelX, h: rh }, small, look.ink, { valign: "middle" });
      if (state.lines && p.d > 1) b.line(x, y, x + cw, y, p.wd === 0 ? b.T.strong : b.T.line, (p.wd === 0 ? 0.2 : 0.12) * u);
    }
    if (state.lines) b.frame(x, top, cw, rh * (m.last - m.first + 1), 0, b.T.strong, 0.2 * u);
  });
}

function lignes({ b, state, year, box, cells }) {
  const { u } = b, left = 17 * u, head = 5 * u, n = year.months.length, pad = state.spaced ? 0.25 * u : 0;
  const cols = Math.max(...year.months.map(m => parts(m.first).wd + m.last - m.first + 1));
  const cw = (box.w - left) / cols, gap = 1 * u, rh = Math.min((box.h - head - gap * (n - 1)) / n, cw * 5);
  const size = Math.min(cw * 0.5, rh * 0.26, 5 * u), small = Math.min(cw * 0.36, 2.4 * u);
  const shift = state.bands.length ? 2.1 * u : 0, heading = Math.min(...year.months.map(m => b.fit(MONTHS[m.m], "B", 3.6 * u, left - 1.5 * u - shift, 0.5).size));
  for (let c = 0; c < cols; c++) b.text(INITIALS[c % 7], box.x + left + (c + 0.5) * cw, box.y + 2 * u, Math.min(cw * 0.42, 2.8 * u), { fill: c % 7 > 4 ? b.T.ink : b.T.soft, font: c % 7 > 4 ? "B" : "R", align: "center" });
  year.months.forEach((m, i) => {
    const y = box.y + head + i * (rh + gap), offset = parts(m.first).wd;
    const numY = y + pad + size * 0.95;
    b.text(MONTHS[m.m], box.x + shift, numY, heading, { font: "B" });
    band(b, state, i, box.x, y + pad, 0.95 * u, rh - 2 * pad);
    for (let day = m.first; day <= m.last; day++) {
      const p = parts(day), x = box.x + left + (offset + p.d - 1) * cw, marks = year.days.get(day) ?? NO_MARK;
      const look = paint(b, state, marks, x + pad, y + pad, cw - 2 * pad, rh - 2 * pad, "bottom");
      cells.push({ day, x, y, w: cw, h: rh });
      number(b, look, p.d, x + cw / 2, numY, size);
      const top = numY + size * 0.9, side = 0.2 * u + pad, names = namesOf(state, marks);
      let bottom = y + rh - pad - look.band - 0.8 * u;
      const fits = tall => tall > cw * 1.3 ? place(b, names, tall, cw - 2 * side, small) : place(b, names, cw - 2 * side, tall, small);
      if (state.weeks && p.wd === 0 && (!names.length || fits(bottom - small * 1.1 - top))) {
        b.text(String(weekNumber(day)), x + cw / 2, bottom - small * 0.35, small * 0.9, { font: "C", fill: look.soft, align: "center" });
        bottom -= small * 1.1;
      }
      write(b, state, marks, { x: x + side, y: top, w: cw - 2 * side, h: bottom - top }, small, look.ink, bottom - top > cw * 1.3 ? { turn: true } : { align: "center" });
      if (state.lines && p.d > 1) b.line(x, y, x, y + rh, p.wd === 0 ? b.T.strong : b.T.line, (p.wd === 0 ? 0.2 : 0.12) * u);
    }
    if (state.lines) b.frame(box.x + left + offset * cw, y, cw * (m.last - m.first + 1), rh, 0, b.T.strong, 0.2 * u);
  });
}

function mois({ b, state, year, box, cells }) {
  const { u } = b, n = year.months.length, wide = box.w > box.h, pad = state.spaced ? 0.25 * u : 0;
  const cols = { 12: wide ? 4 : 3, 6: wide ? 3 : 2, 3: wide ? 3 : 1 }[n], rows = n / cols;
  const gx = 6 * u, gy = 5 * u, mw = (box.w - gx * (cols - 1)) / cols;
  const gutter = state.weeks ? 4.2 * u : 0, head = 9.4 * u, cw = (mw - gutter) / 7;
  // Une rangée de mois ne réserve que les semaines dont elle a besoin.
  const weeks = Array.from({ length: rows }, (_, r) => Math.max(...year.months.slice(r * cols, (r + 1) * cols).map(m => Math.ceil((parts(m.first).wd + m.last - m.first + 1) / 7))));
  const ch = Math.min((box.h - gy * (rows - 1) - head * rows) / weeks.reduce((x, y) => x + y), cw * 1.6), tops = [box.y];
  weeks.forEach(n => tops.push(tops.at(-1) + head + n * ch + gy));
  const size = Math.min(ch * 0.37, cw * 0.36, 7 * u), small = Math.min(ch * 0.25, cw * 0.22, 3.2 * u);
  year.months.forEach((m, i) => {
    const x0 = box.x + (i % cols) * (mw + gx), y0 = tops[Math.floor(i / cols)], offset = parts(m.first).wd;
    b.text(MONTHS[m.m], x0 + gutter + pad, y0 + 2.2 * u, 4.4 * u, { font: "B" });
    band(b, state, i, x0 + gutter + pad, y0 + 5 * u, mw - gutter - 2 * pad, 0.95 * u);
    for (let c = 0; c < 7; c++) b.text(INITIALS[c], x0 + gutter + (c + 0.5) * cw, y0 + 7.6 * u, 2.5 * u, { fill: b.T.soft, align: "center" });
    for (let day = m.first; day <= m.last; day++) {
      const p = parts(day), row = Math.floor((offset + p.d - 1) / 7), x = x0 + gutter + p.wd * cw, y = y0 + head + row * ch, marks = year.days.get(day) ?? NO_MARK;
      const look = paint(b, state, marks, x + pad, y + pad, cw - 2 * pad, ch - 2 * pad, "bottom");
      cells.push({ day, x, y, w: cw, h: ch });
      number(b, look, p.d, x + size, y + size * 0.98, size);
      corner(b, state, marks, look, x + pad, y + pad, cw - 2 * pad, ch - 2 * pad, size, small);
      if (state.weeks && (p.d === 1 || p.wd === 0)) b.text(String(weekNumber(day)), x0 + gutter - 0.9 * u, y + size * 0.98, 2.1 * u, { font: "C", fill: b.T.soft, align: "end" });
      if (state.lines) b.frame(x, y, cw, ch, 0, b.T.line, 0.12 * u);
    }
  });
}

function semaines({ b, state, year, box, cells }) {
  const { u } = b, first = year.start - parts(year.start).wd, total = Math.floor((year.end - first) / 7) + 1, pad = state.spaced ? 0.25 * u : 0;
  const wide = box.w > box.h, cols = Math.max(1, Math.round((wide ? 4 : 3) * year.months.length / 12)), rows = Math.ceil(total / cols);
  const gx = 4 * u, shift = state.bands.length ? 1.9 * u : 0, left = 9.5 * u + shift, head = 4.5 * u, bw = (box.w - gx * (cols - 1)) / cols, cw = (bw - left) / 7, ch = (box.h - head) / rows;
  const size = Math.min(ch * 0.36, cw * 0.36, 7 * u), small = Math.min(ch * 0.21, cw * 0.22, 3.2 * u);
  for (let c = 0; c < cols; c++) for (let d = 0; d < 7; d++) b.text(INITIALS[d], box.x + c * (bw + gx) + left + (d + 0.5) * cw, box.y + 1.8 * u, 2.5 * u, { fill: b.T.soft, align: "center" });
  for (let day = year.start; day <= year.end; day++) {
    const p = parts(day), week = Math.floor((day - first) / 7), col = Math.floor(week / rows), row = week % rows;
    const x0 = box.x + col * (bw + gx), x = x0 + left + p.wd * cw, y = box.y + head + row * ch, marks = year.days.get(day) ?? NO_MARK;
    const look = paint(b, state, marks, x + pad, y + pad, cw - 2 * pad, ch - 2 * pad, "bottom");
    cells.push({ day, x, y, w: cw, h: ch });
    number(b, look, p.d, x + size, y + size * 0.98, size);
    corner(b, state, marks, look, x + pad, y + pad, cw - 2 * pad, ch - 2 * pad, size, small);
    if (p.d === 1) b.text(SHORT[p.m], x0 + shift, y + size * 0.98, 3.1 * u, { font: "B" });
    // Le bandeau d'une semaine prend la couleur du mois où elle finit.
    if (p.wd === 6 || day === year.end) band(b, state, year.months.findIndex(m => day >= m.first && day <= m.last), x0, y + pad, 0.95 * u, ch - 2 * pad);
    if (state.weeks && (p.wd === 0 || day === year.start)) b.text(String(weekNumber(day)), x0 + left - 1 * u, y + ch - 1.7 * u, 2.1 * u, { font: "C", fill: b.T.soft, align: "end" });
    if (state.lines) b.frame(x, y, cw, ch, 0, b.T.line, 0.12 * u);
    // Escalier entre deux mois.
    if (state.joined) continue;
    const sw = (state.spaced ? 0.35 : 0.4) * u, edge = state.spaced ? b.T.ink : b.T.strong;
    if (p.d <= 7 && day - 7 >= year.start && row > 0) b.line(x, y, x + cw, y, edge, sw);
    if (p.d === 1 && p.wd > 0 && day > year.start) b.line(x, y, x, y + ch, edge, sw);
  }
}

const COMPOSE = { colonnes, lignes, mois, semaines };

// --- Légende et page ------------------------------------------------------------

export const decimal = n => String(n).replace(".", ",");
function legendLines(b, state, year, max) {
  const { u } = b, size = 2.9 * u, sw = 3.6 * u, lines = [[]];
  let x = 0;
  for (const layer of state.layers) {
    const count = year.counts.get(layer.id);
    if (!count) continue;
    const name = b.fit(nameOf(layer) || "Sans nom", "C", size, Math.min(60 * u, max * 0.6)).text, nw = b.measure(name, "C", size), n = isLeave(layer) ? `${count} / ${decimal(layer.quota)}` : String(count);
    const w = sw + 1.3 * u + nw + 1.1 * u + b.measure(n, "C", size);
    if (x > 0 && x + w > max) { lines.push([]); x = 0; }
    lines.at(-1).push({ layer, name, n, nw, x, w });
    x += w + 4.5 * u;
  }
  return lines[0].length ? lines : [];
}
function drawLegend(b, state, lines, x, y, right) {
  const { u } = b, size = 2.9 * u, sw = 3.6 * u;
  lines.forEach((line, i) => {
    const cy = y + i * 5.2 * u, end = line.at(-1).x + line.at(-1).w, x0 = right ? x - end : x;
    for (const e of line) {
      if (e.layer.style === "bande") { b.rect(x0 + e.x, cy - 0.7 * u, sw, 1.4 * u, colorOf(e.layer, state.theme)); }
      const look = e.layer.style === "bande" ? { round: "" } : paint(b, { ...state, spaced: false, joined: false }, [{ layer: e.layer }], x0 + e.x, cy - sw / 2, sw, sw, "bottom");
      if (look.round) b.circle(x0 + e.x + sw / 2, cy, sw / 2, look.round);
      else if (state.lines && e.layer.style !== "bande") b.frame(x0 + e.x, cy - sw / 2, sw, sw, 0, b.T.line, 0.12 * u);
      b.text(e.name, x0 + e.x + sw + 1.3 * u, cy, size, { font: "C" });
      b.text(e.n, x0 + e.x + sw + 1.3 * u + e.nw + 1.1 * u, cy, size, { font: "C", fill: b.T.soft });
    }
  });
}

/** `measure(texte, fonte, taille)` renvoie une largeur, dans l'unité de la taille. */
export function sheet(state, measure) {
  const lanes = new Map(state.layers.filter(l => l.on && l.style === "bande").map((l, i) => [l.id, i]));
  const theme = themeOf(state);
  state = { ...state, lanes, theme, bands: state.ribbon ? ribbon(theme, state.count) : [], spaced: state.cells === "separees", lines: state.cells === "grille", joined: state.cells === "jointes" };
  const [w, h] = pageSize(state), u = Math.min(w, h, Math.max(w, h) / 1.2) / 210, b = brush(u, measure, tones(theme)), year = readYear(state), cells = [];
  const grid = poster(state), m = grid ? EDGE + 0.5 : 8 * u, box = { x: m, y: m, w: w - 2 * m, h: h - 2 * m };

  if (theme.paper !== PLAIN.paper) b.rect(0, 0, w, h, theme.paper);
  // Sans légende, l'année disparaît aussi : seul un titre écrit par la personne garde un en-tête, plus petit.
  const label = state.legend ? yearLabel(state) : "", big = (label ? 13 : 9) * u, base = box.y + big * CAP / 2;
  let used = 0;
  if (label) { b.text(label, box.x - 0.5 * u, base, big, { font: "B" }); used = b.measure(label, "B", big) + 3.2 * u; }
  if (state.title) {
    const f = b.fit(state.title, "R", big, box.w - used - 0.8 * u, 0.42);
    b.text(f.text, box.x + used, base + (big - f.size) * CAP / 2, f.size);
    used += measure(f.text, "R", f.size);
  }
  const head = used ? big * CAP + 5 * u : 0;
  if (state.legend) {
    const beside = box.w - used - 10 * u, short = beside > 45 * u ? legendLines(b, state, year, beside) : [];
    if (short.length && short.length <= 2) drawLegend(b, state, short, box.x + box.w, box.y + big * CAP - 1.8 * u - (short.length - 1) * 5.2 * u, true);
    else {
      const lines = legendLines(b, state, year, box.w);
      if (lines.length) { drawLegend(b, state, lines, box.x, box.y + box.h - 1.8 * u - (lines.length - 1) * 5.2 * u, false); box.h -= lines.length * 5.2 * u + 1.8 * u; }
    }
  }
  box.y += head; box.h -= head;
  COMPOSE[state.layout]({ b, state, year, box, cells });
  if (state.joined) b.join();
  return { w, h, items: b.items(), cells, year, poster: grid };
}

/** Pages à imprimer : la feuille entière, ou les A4 du poster avec leurs traits de coupe et leur consigne. */
export function pages(scene, measure) {
  const p = scene.poster;
  if (!p) return [scene];
  return p.tiles.map(({ col, row, x, y }, i) => {
    const b = brush(1, measure), { w, h, uw, uh } = p, left = col > 0, top = row > 0;
    if (left) b.line(EDGE, 0, EDGE, h, STRONG, 0.15);
    if (top) b.line(0, EDGE, w, EDGE, STRONG, 0.15);
    // Repères où poser la feuille voisine, qui les recouvre ensuite.
    const nx = EDGE + uw - OVER + 0.2, ny = EDGE + uh - OVER + 0.2;
    if (col < p.cols - 1) { b.line(nx, 2, nx, EDGE - 1, STRONG, 0.15); b.line(nx, h - EDGE + 1, nx, h - 2, STRONG, 0.15); }
    if (row < p.rows - 1) { b.line(2, ny, EDGE - 1, ny, STRONG, 0.15); b.line(w - EDGE + 1, ny, w - 2, ny, STRONG, 0.15); }
    const cut = [left && "à gauche", top && "en haut"].filter(Boolean).join(" et "), on = [left && i, top && i + 1 - p.cols].filter(Boolean).sort((a, b) => a - b);
    const text = `Feuille ${i + 1} sur ${p.tiles.length} : ${cut ? `couper ${cut} au trait, puis coller sur ${on.length > 1 ? `les feuilles ${on.join(" et ")}` : `la feuille ${on[0]}`}.` : "ne rien couper."}`;
    // La consigne va dans un bord coupé ou recouvert : elle disparaît une fois le poster monté.
    if (left || p.cols > 1) b.text(text, left ? EDGE / 2 : w - EDGE / 2, h / 2, 3.2, { align: "center", turn: true });
    else b.text(text, w / 2, top ? EDGE / 2 : h - EDGE / 2, 3.2, { align: "center" });
    return { w, h, items: b.items(), view: { x: EDGE, y: EDGE, w: uw, h: uh, fromX: x, fromY: y, items: scene.items } };
  });
}

/** Une case seule, pour les boutons de couleur : elle montre exactement ce qui sera imprimé. */
export function sample(layer, theme, d, measure) {
  const b = brush(1, measure, tones(theme)); b.rect(0, 0, 9, 9, theme.paper);
  const look = paint(b, { spaced: false, theme }, [{ layer }], 0, 0, 9, 9, "bottom");
  number(b, look, d, 4.5, look.band ? 3.9 : 4.5, 4.4);
  return { w: 9, h: 9, items: b.items() };
}
