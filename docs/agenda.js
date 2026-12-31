// Lit un agenda exporté : fichier .ics, ou .zip de Google Agenda. Tout se passe dans le navigateur, rien n'est envoyé.
import { AGENDA_MAX, day, parts, toIso } from "./dates.js";

const LOCAL = Intl.DateTimeFormat().resolvedOptions().timeZone, DAY = 1440, DAYS = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"];

// --- Heures et fuseaux : tout est compté en minutes ---------------------------

const clocks = new Map();
function clock(zone) {
  if (!clocks.has(zone)) {
    let c = null;
    // Outlook écrit « Romance Standard Time » : un fuseau inconnu est lu comme l'heure d'ici.
    try { c = new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" }); } catch { /* inconnu */ }
    clocks.set(zone, c);
  }
  return clocks.get(zone);
}
function offset(zone, t) {
  const p = Object.fromEntries(clock(zone).formatToParts(t * 6e4).map(x => [x.type, Number(x.value)]));
  return day(p.year, p.month - 1, p.day) * DAY + p.hour * 60 + p.minute - t;
}
/** Passe une heure lue dans le fuseau `from` à l'heure du fuseau `to`. */
function convert(wall, from, to) {
  if (!from || !to || from === to || !clock(from)) return wall;
  const t = wall - offset(from, wall - offset(from, wall));
  return t + offset(to, t);
}

function stamp(value, zone) {
  const m = /^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(?:\d\d)?(Z)?)?$/.exec(value.trim());
  if (!m) return null;
  return { t: day(+m[1], m[2] - 1, +m[3]) * DAY + (m[4] ? m[4] * 60 + +m[5] : 0), date: !m[4], zone: m[6] ? "UTC" : zone ?? null };
}
function duration(value) {
  const m = /^\+?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:\d+S)?)?$/.exec(value.trim());
  return m ? (m[1] ?? 0) * 7 * DAY + (m[2] ?? 0) * DAY + (m[3] ?? 0) * 60 + +(m[4] ?? 0) : 0;
}

// --- Répétitions ----------------------------------------------------------------

/** Jours d'une règle RRULE à partir de `start`, sans dépasser `last`. Une règle hors du commun ne rend que son premier jour. */
export function* occurrences(rule, start, last) {
  const r = Object.fromEntries(rule.split(";").map(x => x.split("="))), list = k => r[k]?.split(",");
  const by = list("BYDAY")?.map(x => /^([+-]?\d+)?([A-Z]{2})$/.exec(x)).filter(Boolean).map(m => ({ n: Number(m[1] ?? 0), wd: DAYS.indexOf(m[2]) }));
  const dates = list("BYMONTHDAY")?.map(Number), only = list("BYMONTH")?.map(Number), at = list("BYSETPOS")?.map(Number);
  const every = Math.max(1, Number(r.INTERVAL) || 1), count = Number(r.COUNT) || Infinity, p = parts(start), freq = r.FREQ;
  if (!["DAILY", "WEEKLY", "MONTHLY", "YEARLY"].includes(freq) || r.BYWEEKNO || r.BYYEARDAY || (freq === "YEARLY" && by && !only)) { if (start <= last) yield start; return; }

  const span = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i), wd = d => parts(d).wd;
  const month = (y, m) => {
    const first = day(y, m, 1), end = day(y, m + 1, 1) - 1;
    if (only && !only.includes(parts(first).m + 1)) return [];
    if (dates) return span(first, end).filter(d => (dates.includes(d - first + 1) || dates.includes(d - end - 1)) && (!by || by.some(b => b.wd === wd(d))));
    if (by) return span(first, end).filter(d => by.some(b => b.wd === wd(d) && (!b.n || b.n === Math.floor((d - first) / 7) + 1 || b.n === -Math.floor((end - d) / 7) - 1)));
    return p.d <= end - first + 1 ? [first + p.d - 1] : [];
  };
  const monday = Math.max(0, DAYS.indexOf(r.WKST)), week = start - (p.wd - monday + 7) % 7;
  const fits = d => (!only || only.includes(parts(d).m + 1)) && (!dates || dates.includes(parts(d).d));
  const period = {
    DAILY: k => [start + k, [start + k].filter(d => fits(d) && (!by || by.some(b => b.wd === wd(d))))],
    WEEKLY: k => [week + 7 * k, span(week + 7 * k, week + 7 * k + 6).filter(d => fits(d) && (by ? by.some(b => b.wd === wd(d)) : wd(d) === p.wd))],
    MONTHLY: k => [day(p.y, p.m + k, 1), month(p.y, p.m + k)],
    YEARLY: k => [day(p.y + k, 0, 1), (only ?? [p.m + 1]).flatMap(m => month(p.y + k, m - 1)).sort((a, b) => a - b)],
  }[freq];
  for (let k = 0, seen = 0; ; k += every) {
    const [from, all] = period(k);
    if (from > last) return;
    for (const d of at ? at.map(i => all.at(i > 0 ? i - 1 : i)).filter(d => d !== undefined).sort((a, b) => a - b) : all) {
      if (d < start) continue;
      if (++seen > count || d > last) return;
      yield d;
    }
  }
}

// --- Fichier .ics -----------------------------------------------------------------

const plain = v => v.replace(/\\n/gi, " ").replace(/\\(.)/g, "$1").replace(/\s+/g, " ").trim();
function property(line) {
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    if (line[i] === '"') quoted = !quoted;
    else if (line[i] === ":" && !quoted) {
      const [key, ...params] = line.slice(0, i).split(";");
      return { key: key.toUpperCase(), value: line.slice(i + 1), zone: params.find(p => /^TZID=/i.test(p))?.slice(5).replaceAll('"', "") };
    }
  }
  return null;
}

/** Événements d'un fichier entre deux jours. `short` : un rendez-vous de moins de 24 heures. */
export function readIcs(text, from, to, here = LOCAL) {
  if (!/^\uFEFF?\s*BEGIN:VCALENDAR/i.test(text)) return null;
  const inside = [], events = []; let name = "", e = null;
  for (const line of text.replace(/\r\n?/g, "\n").replace(/\n[ \t]/g, "").split("\n")) {
    const p = property(line); if (!p) continue;
    const { key, value, zone } = p;
    if (key === "BEGIN") { inside.push(value.trim().toUpperCase()); if (inside.at(-1) === "VEVENT") events.push(e = { ex: [], more: [] }); continue; }
    if (key === "END") { inside.pop(); continue; }
    if (inside.at(-1) === "VCALENDAR" && key === "X-WR-CALNAME") name = plain(value);
    if (inside.at(-1) !== "VEVENT") continue;
    if (key === "UID") e.uid = value;
    else if (key === "SUMMARY") e.name = plain(value).slice(0, 60);
    else if (key === "DTSTART") e.start = stamp(value, zone);
    else if (key === "DTEND") e.end = stamp(value, zone);
    else if (key === "DURATION") e.length = duration(value);
    else if (key === "RRULE") e.rule = value.trim().toUpperCase();
    else if (key === "EXDATE") e.ex.push(...value.split(",").map(v => stamp(v, zone)).filter(Boolean));
    else if (key === "RDATE") e.more.push(...value.split(",").map(v => stamp(v.split("/")[0], zone)).filter(Boolean));
    else if (key === "RECURRENCE-ID") e.instead = stamp(value, zone);
    else if (key === "STATUS") e.cancelled = value.trim().toUpperCase() === "CANCELLED";
  }

  // Une date déplacée ou annulée remplace celle que la répétition aurait donnée.
  const moved = new Map();
  for (const e of events) if (e.uid && e.instead) moved.set(e.uid, [...(moved.get(e.uid) ?? []), e.instead]);

  const items = [], known = new Set();
  const add = (a, b, e, short, yearly = false) => {
    if (!yearly && (b < from || a > to)) return;
    const item = { a: toIso(a), b: toIso(b), name: e.name ?? "", yearly, short }, id = `${item.a} ${item.b} ${item.name}`;
    if (!known.has(id)) { known.add(id); items.push(item); }
  };
  for (const e of events) {
    if (!e.start || e.cancelled) continue;
    const { start } = e, at = s => convert(s.t, s.zone, here);
    const length = e.end ? (start.date || e.end.zone === start.zone ? e.end.t - start.t : at(e.end) - at(start)) : e.length ?? (start.date ? DAY : 0);
    const whole = start.date || (start.t % DAY === 0 && length > 0 && length % DAY === 0), short = !whole && length < DAY;
    const put = t => {
      if (whole) { const a = Math.floor(t / DAY); return add(a, a + Math.max(1, Math.round(length / DAY)) - 1, e, false); }
      const s = convert(t, start.zone, here), a = Math.floor(s / DAY);
      add(a, short ? a : Math.floor((s + length - 1) / DAY), e, short);
    };
    const first = Math.floor(start.t / DAY), hour = start.t - first * DAY, key = s => whole ? Math.floor(s.t / DAY) : at(s);
    const skip = new Set([...e.ex, ...(e.instead ? [] : moved.get(e.uid) ?? [])].map(key));
    if (!e.rule) { put(start.t); e.more.forEach(s => put(s.t)); continue; }

    const p = parts(first), rule = e.rule.replace(/;?WKST=\w+/, "").replace(/;?INTERVAL=1(?=;|$)/, "").replace(`;BYMONTH=${p.m + 1}`, "").replace(new RegExp(`;BYMONTHDAY=${p.d}(?=;|$)`), "");
    if (rule === "FREQ=YEARLY" && !skip.size) {
      // Un anniversaire vaut pour toutes les années. Apple écrit 1604 quand l'année de naissance manque.
      const a = p.y < 1900 ? day(1904, p.m, p.d) : Math.floor((whole ? start.t : at(start)) / DAY);
      add(a, a + (whole ? Math.max(1, Math.round(length / DAY)) - 1 : Math.floor(length / DAY)), e, short, true); continue;
    }
    const until = /UNTIL=([^;]+)/.exec(e.rule), u = until && stamp(until[1], start.zone);
    const wall = u && (whole || u.date ? u.t : convert(u.t, u.zone, start.zone ?? here));
    const last = !u ? to : Math.min(to, Math.floor(wall / DAY) - (!whole && !u.date && wall % DAY < hour ? 1 : 0));
    for (const d of occurrences(e.rule, first, last)) if (!skip.has(key({ t: d * DAY + hour, zone: start.zone }))) put(d * DAY + hour);
    e.more.forEach(s => put(s.t));
  }
  return { name, items: items.sort((x, y) => x.a < y.a ? -1 : x.a > y.a ? 1 : 0) };
}

// --- Archive .zip -------------------------------------------------------------------

async function unzip(buffer) {
  const v = new DataView(buffer), out = []; let end = buffer.byteLength - 22;
  while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) return out;
  for (let i = v.getUint16(end + 10, true), at = v.getUint32(end + 16, true), room = 100e6; i > 0 && v.getUint32(at, true) === 0x02014b50; i--) {
    const names = v.getUint16(at + 28, true), name = new TextDecoder().decode(new Uint8Array(buffer, at + 46, names)), local = v.getUint32(at + 42, true);
    const packed = v.getUint16(at + 10, true) === 8, size = v.getUint32(at + 20, true); room -= v.getUint32(at + 24, true);
    if (room < 0) throw new Error("Ce fichier est trop gros pour être lu ici.");
    if (/\.ics$/i.test(name) && !name.startsWith("__MACOSX")) {
      const data = new Blob([new Uint8Array(buffer, local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true), size)]);
      out.push({ name, text: await (packed ? new Response(data.stream().pipeThrough(new DecompressionStream("deflate-raw"))) : data).text() });
    }
    at += 46 + names + v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
  }
  return out;
}

/** Agendas contenus dans les fichiers choisis : [{ source, name, items }]. */
export async function readAgendas(files, from, to) {
  const texts = [];
  for (const file of files) {
    const buffer = await file.arrayBuffer(), zip = buffer.byteLength > 22 && new DataView(buffer).getUint32(0, true) === 0x04034b50;
    texts.push(...(zip ? await unzip(buffer) : [{ name: file.name, text: new TextDecoder().decode(buffer) }]));
  }
  const list = texts.flatMap(({ name, text }) => {
    const read = readIcs(text, from, to), own = name.split("/").at(-1).replace(/\.ics$/i, "");
    return read ? [{ source: (read.name || own).slice(0, 120), name: (read.name || own).slice(0, 60), items: read.items }] : [];
  });
  if (!list.length) throw new Error("Aucun agenda dans ce fichier. Il faut un fichier .ics, ou le .zip de Google Agenda.");
  return list;
}

/** Garde au plus `AGENDA_MAX` événements, ceux de la feuille d'abord. */
export function keep(items, start, end) {
  if (items.length <= AGENDA_MAX) return items;
  const a = toIso(start), b = toIso(end), seen = i => i.yearly || (i.b >= a && i.a <= b);
  return [...items.filter(seen), ...items.filter(i => !seen(i))].slice(0, AGENDA_MAX);
}
