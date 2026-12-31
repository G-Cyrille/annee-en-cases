// Règles du calendrier, sans interface. Un jour est un entier : le nombre de jours depuis le 1er janvier 1970.

import { cleanTheme, themeExists } from "./themes.js";

const DAY = 864e5;
export const MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
export const WEEKDAYS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];

export const day = (y, m, d) => Math.round(Date.UTC(y, m, d) / DAY);
export function parts(n) {
  const t = new Date(n * DAY);
  return { y: t.getUTCFullYear(), m: t.getUTCMonth(), d: t.getUTCDate(), wd: (t.getUTCDay() + 6) % 7 };
}
export const toIso = n => new Date(n * DAY).toISOString().slice(0, 10);
export function fromIso(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s ?? "")) return null;
  const t = Date.parse(s + "T00:00:00Z");
  return Number.isNaN(t) ? null : Math.round(t / DAY);
}

export function weekNumber(n) {
  const thursday = n - parts(n).wd + 3;
  return Math.floor((thursday - day(parts(thursday).y, 0, 1)) / 7) + 1;
}

export function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100;
  const h = (19 * a + b - (b >> 2) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * (c >> 2) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const k = h + l - 7 * m + 114;
  return day(y, Math.floor(k / 31) - 1, (k % 31) + 1);
}

export function holidays(y, alsace) {
  const e = easter(y);
  const list = [
    [day(y, 0, 1), "Jour de l’An"], [e + 1, "Lundi de Pâques"], [day(y, 4, 1), "Fête du Travail"],
    [day(y, 4, 8), "Victoire 1945"], [e + 39, "Ascension"], [e + 50, "Lundi de Pentecôte"],
    [day(y, 6, 14), "Fête nationale"], [day(y, 7, 15), "Assomption"], [day(y, 10, 1), "Toussaint"],
    [day(y, 10, 11), "Armistice"], [day(y, 11, 25), "Noël"],
  ];
  if (alsace) list.push([e - 2, "Vendredi saint"], [day(y, 11, 26), "Saint-Étienne"]);
  return list.sort((a, b) => a[0] - b[0]);
}

const nthSunday = (y, m, nth) => { const first = day(y, m, 1); return first + (6 - parts(first).wd) + 7 * (nth - 1); };
export function mothersDay(y) {
  const last = day(y, 4, 31) - ((parts(day(y, 4, 31)).wd + 1) % 7);
  return last === easter(y) + 49 ? last + 7 : last;
}
const celebrations = y => [
  [day(y, 1, 14), "Saint-Valentin"], [easter(y) - 47, "Mardi gras"], [nthSunday(y, 2, 1), "Fête des grands-mères"],
  [mothersDay(y), "Fête des mères"], [nthSunday(y, 5, 3), "Fête des pères"], [day(y, 5, 21), "Fête de la musique"],
  [day(y, 9, 31), "Halloween"], [day(y, 11, 6), "Saint-Nicolas"],
];

// Calendrier scolaire du ministère de l’Éducation nationale (fr-en-calendrier-scolaire), relevé le 31 décembre 2026.
// Licence Ouverte 2.0 (Etalab) — https://www.data.gouv.fr/datasets/le-calendrier-scolaire
// Premier et dernier jour sans classe. Le pont de l'Ascension n'a pas de nom : le férié l'écrit déjà. La rentrée de septembre 2028 n'est pas publiée : l'été 2028 s'arrête au 31 août.
const ALL = "ABC";
const SCHOOL = [
  [ALL, "2025-07-05", "2025-08-31", "Vacances d’été"], [ALL, "2025-10-18", "2025-11-02", "Vacances de la Toussaint"],
  [ALL, "2025-12-20", "2026-01-04", "Vacances de Noël"],
  ["A", "2026-02-07", "2026-02-22", "Vacances d’hiver"], ["B", "2026-02-14", "2026-03-01", "Vacances d’hiver"], ["C", "2026-02-21", "2026-03-08", "Vacances d’hiver"],
  ["A", "2026-04-04", "2026-04-19", "Vacances de printemps"], ["B", "2026-04-11", "2026-04-26", "Vacances de printemps"], ["C", "2026-04-18", "2026-05-03", "Vacances de printemps"],
  [ALL, "2026-05-14", "2026-05-17", ""], [ALL, "2026-07-04", "2026-08-31", "Vacances d’été"],
  [ALL, "2026-10-17", "2026-11-01", "Vacances de la Toussaint"], [ALL, "2026-12-19", "2027-01-03", "Vacances de Noël"],
  ["C", "2027-02-06", "2027-02-21", "Vacances d’hiver"], ["A", "2027-02-13", "2027-02-28", "Vacances d’hiver"], ["B", "2027-02-20", "2027-03-07", "Vacances d’hiver"],
  ["C", "2027-04-03", "2027-04-18", "Vacances de printemps"], ["A", "2027-04-10", "2027-04-25", "Vacances de printemps"], ["B", "2027-04-17", "2027-05-02", "Vacances de printemps"],
  [ALL, "2027-05-06", "2027-05-09", ""], [ALL, "2027-07-03", "2027-09-01", "Vacances d’été"],
  [ALL, "2027-10-23", "2027-11-07", "Vacances de la Toussaint"], [ALL, "2027-12-18", "2028-01-02", "Vacances de Noël"],
  ["B", "2028-02-05", "2028-02-20", "Vacances d’hiver"], ["C", "2028-02-12", "2028-02-27", "Vacances d’hiver"], ["A", "2028-02-19", "2028-03-05", "Vacances d’hiver"],
  ["B", "2028-04-08", "2028-04-23", "Vacances de printemps"], ["C", "2028-04-15", "2028-05-01", "Vacances de printemps"], ["A", "2028-04-22", "2028-05-08", "Vacances de printemps"],
  [ALL, "2028-05-25", "2028-05-28", ""], [ALL, "2028-07-04", "2028-08-31", "Vacances d’été"],
].map(([zones, a, b, name]) => ({ zones, a: fromIso(a), b: fromIso(b), name }));
export const SCHOOL_FIRST = SCHOOL[0].a, SCHOOL_LAST = SCHOOL.at(-1).b;

// --- État -------------------------------------------------------------------

export const FORMATS = { A5: [148, 210], A4: [210, 297], A3: [297, 420], A2: [420, 594], A1: [594, 841], Letter: [215.9, 279.4] };
/** Posters en feuilles A4 à coller, pour une feuille en paysage : colonnes, rangées, A4 couchées ou non. En portrait, tout s'inverse. */
export const POSTERS = { poster2: [2, 1, false], poster4: [2, 2, true], poster8: [4, 2, false] };
export const LAYOUTS = ["colonnes", "lignes", "mois", "semaines"];
export const STYLES = ["fond", "hachures", "bande", "rond"];
/** Entre deux cases : une ligne, un espace blanc, ou rien. */
export const CELLS = ["grille", "separees", "jointes"];
/** Jours à poser, au plus, pour qu'un pont en soit un. À cinq, toutes les semaines ordinaires en seraient. */
export const BRIDGES = [1, 2, 3, 4];
const CUSTOM_SLOTS = [6, 7, 8, 9, 10, 11];

export const BUILTIN = {
  samedi: { name: "Samedis", color: 0, style: "fond" },
  dimanche: { name: "Dimanches", color: 1, style: "fond" },
  feries: { name: "Jours fériés", color: 2, style: "fond" },
  ponts: { name: "Ponts possibles", color: 3, style: "hachures" },
  scolaireA: { type: "scolaire", zone: "A", name: "Vacances zone A", color: 8, style: "bande" },
  scolaireB: { type: "scolaire", zone: "B", name: "Vacances zone B", color: 4, style: "bande" },
  scolaireC: { type: "scolaire", zone: "C", name: "Vacances zone C", color: 7, style: "bande" },
  fetes: { name: "Fêtes", color: 5, style: "rond" },
};
// Quand deux fonds tombent le même jour, le premier type de cette liste l'emporte.
const PRIORITY = ["dates", "feries", "periode", "repetition", "fetes", "dimanche", "samedi", "ponts", "scolaire"];

export function defaults(today) {
  const { y, m } = parts(today);
  return {
    v: 1, year: m >= 8 ? y + 1 : y, month: 0, count: 12, title: "",
    format: "A4", landscape: true, w: 300, h: 400,
    layout: "colonnes", cells: "grille", palette: "franche", ribbon: true, weeks: true, legend: true, names: true,
    layers: Object.entries(BUILTIN).map(([id, b]) => ({
      id, type: b.type ?? id, on: ["samedi", "dimanche", "feries"].includes(id), color: b.color, style: b.style,
      ...(id === "feries" ? { alsace: true } : {}), ...(id === "ponts" ? { max: 1 } : {}), ...(b.zone ? { zone: b.zone } : {}),
    })),
  };
}

export function freeColor(layers) {
  const free = list => CUSTOM_SLOTS.find(s => !list.some(l => l.color === s));
  return free(layers) ?? free(layers.filter(l => l.on)) ?? CUSTOM_SLOTS[layers.length % CUSTOM_SLOTS.length];
}

export const WORK = [0, 1, 2, 3, 4];
/** Un groupe de congés est un groupe de dates qui a un nombre de jours à poser. */
export const isLeave = layer => layer.quota !== undefined;

export const AGENDA_MAX = 3000;
// Un lien reçu ou un ancien enregistrement ne sont pas fiables : tout est relu champ par champ.
export function clean(raw, today) {
  const base = defaults(today);
  if (!raw || typeof raw !== "object" || raw.v !== 1) return base;
  const int = (v, min, max, or) => Number.isInteger(v) && v >= min && v <= max ? v : or;
  const mm = (v, or) => Number.isFinite(v) ? Math.min(1500, Math.max(80, v)) : or;
  const one = (v, list, or) => list.includes(v) ? v : or;
  const bool = (v, or) => typeof v === "boolean" ? v : or;
  const text = (v, max) => typeof v === "string" ? v.slice(0, max) : "";
  const color = (v, or) => /^#[0-9a-f]{6}$/i.test(v) ? v : int(v, 0, 11, or);
  const source = Array.isArray(raw.layers) ? raw.layers.filter(l => l && typeof l === "object") : [];
  const weekdays = v => [...new Set((Array.isArray(v) ? v : []).filter(d => int(d, 0, 6, null) !== null))].sort();
  const dated = (v, max) => (Array.isArray(v) ? v : []).slice(0, max).flatMap(i => {
    const a = fromIso(i?.a), b = fromIso(i?.b) ?? a;
    return a === null ? [] : [{ a: toIso(Math.min(a, b)), b: toIso(Math.max(a, b)), name: text(i.name, 60), yearly: i.yearly === true }];
  });
  // Avant les trois zones, une seule ligne de vacances portait la zone choisie et la couleur 4.
  const single = source.filter(l => l.type === "scolaire").length === 1;
  const layers = base.layers.map(d => {
    let l = source.find(s => s.type === d.type && (!d.zone || s.zone === d.zone)) ?? {};
    if (d.zone && single && l.color === 4) l = { ...l, color: d.color };
    const out = { ...d, on: bool(l.on, d.on), color: color(l.color, d.color), style: one(l.style, STYLES, d.style) };
    if ("alsace" in d) out.alsace = bool(l.alsace, d.alsace);
    if ("max" in d) out.max = one(l.max, BRIDGES, d.max);
    return out;
  });
  for (const l of source.filter(s => ["perso", "repetition", "agenda"].includes(s.type)).slice(0, 40)) {
    const out = { id: `p${layers.length}`, type: l.type, on: bool(l.on, true), name: text(l.name, 60), color: color(l.color, 6), style: one(l.style, STYLES, "fond") };
    if (l.type === "perso") {
      out.items = dated(l.items, 400);
      if (Number.isFinite(l.quota)) { out.quota = Math.min(366, Math.max(0, Math.round(l.quota * 2) / 2)); out.work = Array.isArray(l.work) ? weekdays(l.work) : WORK; }
    } else if (l.type === "agenda") {
      out.items = dated(l.items, AGENDA_MAX); out.source = text(l.source, 120);
      out.from = fromIso(l.from) === null ? toIso(day(base.year, 0, 1)) : l.from; out.to = fromIso(l.to) === null ? out.from : l.to;
    } else {
      out.days = weekdays(l.days);
      out.every = int(l.every, 1, 8, 1);
      out.from = fromIso(l.from) === null ? toIso(day(base.year, 0, 1)) : l.from;
    }
    layers.push(out);
  }
  const theme = raw.palette === "perso" ? cleanTheme(raw.theme) : null;
  return {
    v: 1, year: int(raw.year, 1900, 2200, base.year), month: int(raw.month, 0, 11, 0), count: one(raw.count, [3, 6, 12], 12), title: text(raw.title, 80),
    format: raw.format === "libre" ? "libre" : one(raw.format, [...Object.keys(FORMATS), ...Object.keys(POSTERS)], "A4"), landscape: bool(raw.landscape, true), w: mm(raw.w, 300), h: mm(raw.h, 400),
    layout: one(raw.layout, LAYOUTS, "colonnes"), cells: one(raw.cells, CELLS, raw.spaced === true ? "separees" : "grille"),
    palette: theme ? "perso" : themeExists(raw.palette) ? raw.palette : "franche", ...(theme ? { theme } : {}), ribbon: bool(raw.ribbon, true),
    weeks: bool(raw.weeks, true), legend: bool(raw.legend, true), names: bool(raw.names, true), layers,
  };
}

// --- Lecture de l'année -------------------------------------------------------

export function months(state) {
  return Array.from({ length: state.count }, (_, i) => {
    const m = (state.month + i) % 12, y = state.year + Math.floor((state.month + i) / 12);
    const first = day(y, m, 1);
    return { y, m, first, last: day(y, m + 1, 1) - 1 };
  });
}
export function yearLabel(state) {
  const list = months(state), a = list[0].y, b = list.at(-1).y;
  return a === b ? String(a) : `${a}-${b}`;
}

/** Jours travaillés entre deux dates incluses, fériés déduits. */
export function countWork(a, b, alsace, work = WORK) {
  let n = 0;
  for (let y = parts(a).y, off; y <= parts(b).y; y++) {
    off = holidays(y, alsace).map(h => h[0]);
    for (let d = Math.max(a, day(y, 0, 1)); d <= Math.min(b, day(y, 11, 31)); d++) if (work.includes(parts(d).wd) && !off.includes(d)) n++;
  }
  return n;
}

/** Jours ouvrés, `max` au plus, coincés entre deux repos : [premier, dernier, jours d'affilée une fois posés]. */
function bridges(start, end, max, alsace) {
  const off = new Set(), list = [];
  for (let y = parts(start).y - 1; y <= parts(end).y + 1; y++) for (const [n] of holidays(y, alsace)) off.add(n);
  const rest = n => parts(n).wd > 4 || off.has(n);
  for (let a = start - 6; a <= end; a++) {
    if (rest(a) || !rest(a - 1)) continue;
    let b = a, from = a - 1; while (!rest(b + 1)) b++;
    let to = b + 1; while (rest(from - 1)) from--; while (rest(to + 1)) to++;
    if (b >= start && b - a < max) list.push([a, b, to - from + 1]);
    a = b;
  }
  return list;
}

/** Dates d'une ligne sur la période affichée, qu'elle soit active ou non : [début, fin, nom]. */
export function datesOf(state, layer) {
  const only = { ...state, layers: state.layers.map(l => ({ ...l, on: l.id === layer.id })) }, { days, start, end } = readYear(only);
  if (layer.type === "scolaire") return SCHOOL.filter(s => s.zones.includes(layer.zone) && s.b >= start && s.a <= end).map(s => [s.a, s.b, s.name.replace(/^Vacances (de la |de |d’)/, "").replace(/^./, c => c.toUpperCase()) || "Pont de l’Ascension"]);
  if (layer.type === "ponts") return bridges(start, end, layer.max, state.layers.find(l => l.type === "feries").alsace).map(([a, b, n]) => [a, b, `${n} jours d’affilée`]);
  return [...days].sort((a, b) => a[0] - b[0]).map(([n, marks]) => [n, n, marks[0].label]);
}

const samePartsIn = (y, iso) => { const [, m, d] = iso.split("-").map(Number); return day(y, m - 1, d); };

/** Pour chaque jour de la feuille, les repères actifs qui le concernent, par priorité, et les noms à écrire. */
export function readYear(state) {
  const list = months(state), start = list[0].first, end = list.at(-1).last;
  const years = [...new Set(list.map(m => m.y))];
  const days = new Map(), counts = new Map();
  const mark = (layer, kind, a, b, name, monthly = true) => {
    for (let n = Math.max(a, start); n <= Math.min(b, end); n++) {
      if (!days.has(n)) days.set(n, []);
      const marks = days.get(n), known = marks.find(k => k.layer === layer);
      // Le nom d'une période s'écrit à son début, puis à chaque début de mois.
      const label = name && (n === Math.max(a, start) || (monthly && parts(n).d === 1)) ? name : "";
      if (known) { if (label) known.label = known.label ? `${known.label}, ${label}` : label; continue; }
      marks.push({ layer, rank: PRIORITY.indexOf(kind), label });
      counts.set(layer.id, (counts.get(layer.id) ?? 0) + 1);
    }
  };

  const alsace = state.layers.find(l => l.type === "feries").alsace;
  const off = new Set([years[0] - 1, ...years, years.at(-1) + 1].flatMap(y => holidays(y, alsace).map(h => h[0])));
  const zones = state.layers.filter(l => l.on && l.type === "scolaire");

  for (const l of state.layers) {
    if (!l.on) continue;
    if (l.type === "samedi" || l.type === "dimanche") {
      const wd = l.type === "samedi" ? 5 : 6;
      for (let n = start + (wd - parts(start).wd + 7) % 7; n <= end; n += 7) mark(l, l.type, n, n);
    } else if (l.type === "feries") {
      for (const y of years) for (const [n, name] of holidays(y, l.alsace)) mark(l, "feries", n, n, name);
    } else if (l.type === "fetes") {
      for (const y of years) for (const [n, name] of celebrations(y)) mark(l, "fetes", n, n, name);
    } else if (l.type === "ponts") {
      for (const [a, b] of bridges(start, end, l.max, alsace)) mark(l, "ponts", a, b);
    } else if (l.type === "scolaire") {
      // Plusieurs zones affichées : le nom dit laquelle part, et les vacances communes ne sont nommées qu'une fois.
      for (const s of SCHOOL) if (s.zones.includes(l.zone)) {
        const name = zones.length < 2 ? s.name : s.zones === ALL ? (l === zones[0] ? s.name : "") : `${s.name === "Vacances d’hiver" ? "Hiver" : "Printemps"} zone ${l.zone}`;
        mark(l, "scolaire", s.a, s.b, name, false);
      }
    } else if (l.type === "repetition") {
      const from = fromIso(l.from), monday = from - parts(from).wd;
      for (let n = Math.max(start, from); n <= end; n++) {
        if (l.days.includes(parts(n).wd) && Math.floor((n - monday) / 7) % l.every === 0) mark(l, "repetition", n, n);
      }
    } else {
      for (const i of l.items) {
        const a = fromIso(i.a), b = fromIso(i.b), kind = a === b ? "dates" : "periode", name = i.name || l.name;
        if (!i.yearly) { mark(l, kind, a, b, name); continue; }
        for (const y of [years[0] - 1, ...years]) { const s = samePartsIn(y, i.a); mark(l, kind, s, s + b - a, name); }
      }
    }
  }
  for (const marks of days.values()) marks.sort((x, y) => x.rank - y.rank);
  // Pour des congés, on compte les jours à poser, pas les jours colorés.
  for (const l of state.layers) if (l.on && isLeave(l)) counts.set(l.id, [...days].filter(([n, marks]) => l.work.includes(parts(n).wd) && !off.has(n) && marks.some(m => m.layer === l)).length);
  return { months: list, start, end, days, counts };
}

// --- Explications ---------------------------------------------------------------

const ACADEMIES = {
  A: "Besançon, Bordeaux, Clermont-Ferrand, Dijon, Grenoble, Limoges, Lyon et Poitiers",
  B: "Aix-Marseille, Amiens, Lille, Nancy-Metz, Nantes, Nice, Normandie, Orléans-Tours, Reims, Rennes et Strasbourg",
  C: "Créteil, Montpellier, Paris, Toulouse et Versailles",
};
/** Ce qu'une ligne veut dire, en une ou deux phrases. Rien quand le nom suffit. */
export function explain(layer) {
  if (layer.type === "scolaire") return [`Académies de ${ACADEMIES[layer.zone]}.`, "La Corse et l’outre-mer ont leur propre calendrier."];
  if (layer.type === "feries") return ["Les 11 jours fériés de toute la France.", layer.alsace ? "En Alsace et en Moselle s’ajoutent la Saint-Étienne et le Vendredi saint, ce dernier dans les communes qui ont un temple protestant ou une église mixte." : "L’Alsace et la Moselle en ont deux de plus."];
  if (layer.type === "ponts") return [layer.max === 1 ? "Un jour du lundi au vendredi, seul entre deux jours de repos. Le poser relie les deux." : `Jusqu’à ${layer.max} jours du lundi au vendredi, coincés entre deux repos. Les poser relie les deux.`];
  if (layer.type === "fetes") return ["Des dates à ne pas oublier, qui ne sont pas des jours de repos."];
  if (layer.type === "agenda") return ["Une copie de l’agenda au moment de l’import. Pour reprendre les changements, « Mettre à jour » avec un nouveau fichier."];
  if (isLeave(layer)) return ["Seuls les jours travaillés et non fériés sont décomptés, sur la période affichée."];
  return null;
}

// --- Écriture en français -----------------------------------------------------

const ordinal = d => d === 1 ? "1er" : String(d);
export function longDate(n) { const p = parts(n); return `${WEEKDAYS[p.wd]} ${ordinal(p.d)} ${MONTHS[p.m]} ${p.y}`; }
const SHORT = ["janv.", "févr.", "mars", "avril", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
export function shortRange(a, b) {
  const p = parts(a), q = parts(b), end = `${ordinal(q.d)} ${SHORT[q.m]}`;
  return a === b ? end : p.m === q.m && p.y === q.y ? `${ordinal(p.d)} → ${end}` : `${ordinal(p.d)} ${SHORT[p.m]} → ${end}`;
}
export function range(a, b) {
  const p = parts(a), q = parts(b);
  if (a === b) return `${ordinal(p.d)} ${MONTHS[p.m]}`;
  return p.m === q.m && p.y === q.y ? `${ordinal(p.d)} → ${q.d} ${MONTHS[q.m]}` : `${ordinal(p.d)} ${MONTHS[p.m]} → ${ordinal(q.d)} ${MONTHS[q.m]}`;
}
