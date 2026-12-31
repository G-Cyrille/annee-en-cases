import { AGENDA_MAX, BRIDGES, clean, countWork, datesOf, day, defaults, explain, freeColor, fromIso, isLeave, LAYOUTS, longDate, MONTHS, parts, POSTERS, range, SCHOOL_FIRST, SCHOOL_LAST, shortRange, STYLES, toIso, WEEKDAYS, weekNumber, WORK, yearLabel } from "./dates.js";
import { keep, readAgendas } from "./agenda.js";
import { colorOf, decimal, nameOf, pages, pageSize, sample, sheet } from "./feuille.js";
import { fontsReady, measure, toPdf, toPng, toSvg } from "./rendu.js";
import { BASE, cleanTheme, GROUPS, ribbon, themeOf } from "./themes.js";

const KEY = "annee-en-cases", OWN = "annee-en-cases-themes";
const now = new Date(), TODAY = day(now.getFullYear(), now.getMonth(), now.getDate());
const $ = id => document.getElementById(id);
const store = { get(key = KEY) { try { return localStorage.getItem(key); } catch { return null; } }, set(v, key = KEY) { try { localStorage.setItem(key, v); } catch { /* navigation privée */ } } };
const parse = s => { try { return JSON.parse(s); } catch { return null; } };

let state = clean(parse(store.get()), TODAY), scene = null;
const past = [];
// Les thèmes créés ici, ou reçus par un lien, restent sur l'appareil même quand le calendrier change.
let own = [parse(store.get(OWN))].flat().map(cleanTheme).filter(Boolean);
function keepTheme() {
  if (state.palette !== "perso") return;
  const i = own.findIndex(t => t.id === state.theme.id);
  if (i < 0) own.push(state.theme); else own[i] = state.theme;
  own = own.slice(-60); store.set(JSON.stringify(own), OWN);
}

/** h("button.btn", { onclick, "aria-label": … }, …enfants) */
function h(tag, props = {}, ...children) {
  const [name, ...classes] = tag.split("."), e = document.createElement(name);
  if (classes.length) e.className = classes.join(" ");
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k === "value" || k === "checked") e[k] = v;
    else if (k === "style") e.style.cssText = v;
    else e.setAttribute(k, v === true ? "" : v);
  }
  e.append(...children.flat().filter(c => c !== null && c !== undefined && c !== false));
  return e;
}
function icon(paths, size = 18, view = 18) {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  for (const [k, v] of Object.entries({ viewBox: `0 0 ${view} ${view}`, width: size, height: size, fill: "none", stroke: "currentColor", "stroke-width": 1.6, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" })) s.setAttribute(k, v);
  const p = document.createElementNS("http://www.w3.org/2000/svg", "path"); p.setAttribute("d", paths); s.append(p);
  return s;
}
const I = {
  left: "M11 4 6 9l5 5", right: "m7 4 5 5-5 5", x: "m5 5 8 8m0-8-8 8",
  colonnes: "M3 3v12M7 3v12M11 3v12M15 3v12", lignes: "M3 3h12M3 7h12M3 11h12M3 15h12",
  mois: "M3 3h4v4H3zM11 3h4v4h-4zM3 11h4v4H3zM11 11h4v4h-4z", semaines: "M3 6h12M3 12h12M9 6v6M3 3h12v12H3z",
  info: "M9 1.8a7.2 7.2 0 1 0 0 14.4A7.2 7.2 0 0 0 9 1.8M9 8.2v4.2M9 5.4v.2",
  portrait: "M5 2.5h8v13H5z", paysage: "M2.5 5h13v8h-13z", link: "M8 10a3 3 0 0 0 4.2 0l2.4-2.4a3 3 0 0 0-4.2-4.2L9.6 4.2M10 8a3 3 0 0 0-4.2 0L3.4 10.4a3 3 0 0 0 4.2 4.2l.8-.8",
};

// --- État -------------------------------------------------------------------

let typing = null; // une saisie de texte ne compte que pour une étape d'annulation
function change(fn, { panel = true, key = null } = {}) {
  if (key === null || key !== typing) { past.push(JSON.stringify(state)); if (past.length > 100) past.shift(); }
  typing = key;
  fn(state);
  store.set(JSON.stringify(state)); keepTheme();
  draw(); if (panel) drawPanel(); else drawCounts();
}
function undo() {
  const last = past.pop(); if (!last) return;
  typing = null; state = clean(parse(last), TODAY); store.set(last); keepTheme(); closePop(); draw(); drawPanel();
}
const alsace = () => state.layers.find(l => l.type === "feries").alsace;
const left = layer => layer.quota - (scene.year.counts.get(layer.id) ?? 0);
const days = n => `${decimal(n)} jour${n >= 2 ? "s" : ""}`;
const rest = n => n < 0 ? `${decimal(-n)} de trop` : `reste ${decimal(n)}`;
const layerOf = id => state.layers.find(l => l.id === id);
const newId = () => { let i = state.layers.length; while (layerOf(`p${i}`)) i++; return `p${i}`; };

// --- Feuille ------------------------------------------------------------------

function draw() {
  scene = sheet(state, measure);
  const { w, h: height, poster } = scene, svg = toSvg(scene), paper = $("paper"), print = poster ?? scene;
  if (poster) {
    const cut = document.createElementNS(svg.namespaceURI, "path"), xs = poster.tiles.filter(t => t.row === 0 && t.col).map(t => `M${t.x} 0V${height}`), ys = poster.tiles.filter(t => t.col === 0 && t.row).map(t => `M0 ${t.y}H${w}`);
    cut.setAttribute("class", "cut"); cut.setAttribute("d", [...xs, ...ys].join("")); svg.append(cut);
  }
  paper.style.setProperty("--ratio", w / height); paper.style.setProperty("--w", `${w}mm`); paper.style.setProperty("--h", `${height - 0.1}mm`); paper.style.setProperty("--mark", themeOf(state).ink);
  paper.setAttribute("aria-label", `Calendrier ${yearLabel(state)}${state.title ? `, ${state.title}` : ""}`);
  paper.replaceChildren(svg);
  $("page").textContent = `@page { size: ${print.w}mm ${print.h}mm; margin: 0; }`;
  $("hint").textContent = hint();
}
// Un poster s'imprime feuille par feuille : les A4 ne sont dessinées qu'à ce moment.
addEventListener("beforeprint", () => {
  if (!scene?.poster) return;
  document.body.classList.add("poster");
  $("sheets").replaceChildren(...pages(scene, measure).map(p => { const s = toSvg(p); s.style.width = `${p.w}mm`; s.style.height = `${p.h - 0.1}mm`; return s; }));
});
addEventListener("afterprint", () => { document.body.classList.remove("poster"); $("sheets").replaceChildren(); });

function dayAt(e) {
  const r = $("paper").getBoundingClientRect(), x = (e.clientX - r.left) / r.width * scene.w, y = (e.clientY - r.top) / r.height * scene.h;
  // Un doigt ou une souris posés dans l'espace entre deux mois prennent la case la plus proche.
  let best = null, least = Math.min(scene.w, scene.h) * 0.012;
  for (const c of scene.cells) {
    const far = Math.hypot(Math.max(c.x - x, 0, x - c.x - c.w), Math.max(c.y - y, 0, y - c.y - c.h));
    if (far === 0) return c.day;
    if (far < least) { least = far; best = c.day; }
  }
  return best;
}
function select(a, b) {
  const svg = $("paper").firstChild; svg.querySelector(".pick")?.remove();
  if (a === null) return;
  const g = document.createElementNS(svg.namespaceURI, "g"), [lo, hi] = a < b ? [a, b] : [b, a]; g.setAttribute("class", "pick");
  for (const c of scene.cells) if (c.day >= lo && c.day <= hi) {
    const r = document.createElementNS(svg.namespaceURI, "rect");
    for (const [k, v] of Object.entries({ x: c.x, y: c.y, width: c.w, height: c.h, class: "sel", "stroke-width": Math.min(c.w, c.h) * 0.05 })) r.setAttribute(k, v);
    g.append(r);
  }
  svg.append(g);
}
// Sur téléphone, le doigt fait défiler la page ; dès la tablette, la feuille est fixe et il peut glisser sur plusieurs jours.
const mouse = matchMedia("(hover: hover)"), fixed = matchMedia("(min-width: 821px)");
function hint() {
  if (scene?.poster) return `Poster de ${scene.poster.tiles.length} feuilles A4 à coller. Imprimer en taille réelle, à 100 %.`;
  if (!fixed.matches && !mouse.matches) return "Toucher un jour pour le colorer.";
  return `${mouse.matches ? "Cliquer" : "Toucher"} un jour, ou glisser sur plusieurs, pour les colorer.`;
}
fixed.addEventListener("change", () => { $("hint").textContent = hint(); });
function describe(n) {
  if (n === null) return hint();
  const marks = scene.year.days.get(n) ?? [], names = [...new Set(marks.filter(m => !["samedi", "dimanche"].includes(m.layer.type)).map(m => nameAt(m, n)).filter(Boolean))];
  const text = `${longDate(n)}, semaine ${weekNumber(n)}`;
  return text[0].toUpperCase() + text.slice(1) + (names.length ? ` : ${names.join(", ")}` : "");
}
const nameAt = (m, n) => m.label || itemsOn(n).find(i => i.layer === m.layer)?.item.name || nameOf(m.layer);
function itemsOn(n) {
  return state.layers.filter(l => l.items && l.on).flatMap(layer => layer.items.map((item, index) => ({ layer, item, index }))).filter(({ item }) => {
    const a = fromIso(item.a), b = fromIso(item.b);
    if (!item.yearly) return n >= a && n <= b;
    const p = parts(a); return [parts(n).y, parts(n).y - 1].some(y => { const s = day(y, p.m, p.d); return n >= s && n <= s + b - a; });
  });
}

let drag = null;
$("paper").addEventListener("pointerdown", e => {
  if (e.button !== 0) return;
  const n = dayAt(e); if (n === null) return;
  drag = { a: n, b: n, touch: e.pointerType === "touch" && !fixed.matches };
  if (!drag.touch) { $("paper").setPointerCapture(e.pointerId); e.preventDefault(); select(n, n); }
});
$("paper").addEventListener("pointermove", e => {
  if (e.pointerType === "touch" && (!drag || drag.touch)) return;
  const n = dayAt(e);
  if (!drag) { $("hint").textContent = describe(n); return; }
  if (n !== null && n !== drag.b) { drag.b = n; select(drag.a, n); }
  const [a, b] = [Math.min(drag.a, drag.b), Math.max(drag.a, drag.b)];
  const work = countWork(a, b, alsace());
  $("hint").textContent = a === b ? describe(a) : `${range(a, b)}, ${b - a + 1} jours dont ${work} ouvré${work >= 2 ? "s" : ""}`;
});
$("paper").addEventListener("pointerleave", () => { if (!drag) $("hint").textContent = hint(); });
$("paper").addEventListener("pointercancel", () => { drag = null; select(null); });
$("paper").addEventListener("pointerup", e => {
  if (!drag) return;
  const [a, b] = [Math.min(drag.a, drag.b), Math.max(drag.a, drag.b)]; drag = null;
  select(a, b); editItem({ a, b, at: { left: e.clientX + 14, right: e.clientX - 14, top: e.clientY - 60, bottom: e.clientY } });
});

// --- Fenêtre d'ajout, de modification et de couleur ----------------------------

let opener = null;
/** `at` : à côté d'un bouton ; sans lui, la fenêtre se pose sur le panneau et laisse voir toute la feuille. */
function openPop(label, content, at) {
  const pop = $("pop"); opener = document.activeElement; $("toast").hidden = true;
  pop.setAttribute("aria-label", label); pop.replaceChildren(content); pop.hidden = false; pop.className = at ? "" : "dock"; pop.scrollTop = 0;
  if (!at) { pop.style.left = pop.style.top = ""; 
    // Sur téléphone, elle occupe la place sous la feuille, jamais moins de 45 % de l'écran.
    if (!fixed.matches) { scrollTo({ top: 0, behavior: "instant" }); pop.style.setProperty("--room", `${Math.max(innerHeight * 0.45, innerHeight - $("paper").getBoundingClientRect().bottom - 10)}px`); }
    return;
  }
  const w = pop.offsetWidth, height = pop.offsetHeight, vw = innerWidth, vh = innerHeight;
  const left = at.left + w + 8 <= vw ? at.left : at.right - w >= 8 ? at.right - w : (vw - w) / 2;
  pop.style.left = `${Math.max(8, left)}px`; pop.style.top = `${Math.max(8, Math.min(at.top, vh - height - 8))}px`;
}
function closePop() {
  if ($("pop").hidden) return;
  $("pop").hidden = true; $("pop").replaceChildren(); select(null);
  if (opener?.isConnected) opener.focus({ preventScroll: true });
  opener = null;
}
const beside = e => { const r = e.getBoundingClientRect(); return { left: r.right + 12, right: r.left - 12, top: r.top - 12 }; };
document.addEventListener("pointerdown", e => { if (!$("pop").hidden && !$("pop").contains(e.target)) closePop(); }, true);
document.addEventListener("keydown", e => {
  if (e.key === "Escape") closePop();
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "z" && !e.target.closest?.("input[type=text]")) { e.preventDefault(); undo(); }
});

const COLOR_NAMES = ["Couleur des samedis", "Couleur des dimanches", "Couleur des jours fériés", "Couleur des ponts", "Couleur de la zone B", "Couleur des fêtes", "Couleur 7", "Couleur de la zone C", "Couleur de la zone A", "Couleur 10", "Couleur 11", "Couleur 12"];
function colorGrid(current, pick) {
  return h("fieldset.colors", { "aria-label": "Couleur" }, themeOf(state).colors.map((c, i) =>
    h("label", { style: `background:${c}` }, h("input", { type: "radio", name: "color", "aria-label": COLOR_NAMES[i], checked: current === i, onchange: () => pick(i) }))));
}

function editColor(layer, button) {
  const id = layer.id;
  const styles = h("div.styles", { role: "radiogroup", "aria-label": "Façon de marquer le jour" });
  const names = { fond: "Fond", hachures: "Hachures", bande: "Bande", rond: "Rond" };
  const drawStyles = () => STYLES.forEach((s, i) => {
    const cell = h("span.cell", {}, toSvg(sample({ ...layerOf(id), style: s }, themeOf(state), 14, measure)));
    if (styles.children[i]) styles.children[i].querySelector(".cell").replaceWith(cell);
    else styles.append(h("label", {}, h("input", { type: "radio", name: "style", checked: layer.style === s, onchange: () => { change(() => { layerOf(id).style = s; }); } }), cell, names[s]));
  });
  drawStyles();
  const other = h("input", { type: "color", "aria-label": "Autre couleur", value: colorOf(layer, themeOf(state)).toLowerCase(), oninput: e => {
    change(() => { layerOf(id).color = e.target.value; }, { key: `color-${id}` }); drawStyles();
    for (const r of $("pop").querySelectorAll("[name=color]")) r.checked = false;
  } });
  openPop(`Couleur : ${nameOf(layer)}`, h("div.stack", {},
    colorGrid(layer.color, i => { change(() => { layerOf(id).color = i; }); other.value = colorOf(layerOf(id), themeOf(state)).toLowerCase(); drawStyles(); }),
    h("label.other", {}, "Autre couleur", other), styles), beside(button));
  $("pop").querySelector("input:checked")?.focus({ preventScroll: true });
}

let leave = null; // dernier groupe de congés utilisé : la période suivante s'y range d'office
/** Ajoute ou modifie une date ou une période. `layer` et `index` désignent une entrée existante. */
function editItem({ a = null, b = null, at, layer = null, index = null, single = false }) {
  const item = index === null ? null : layer.items[index];
  const groups = state.layers.filter(l => l.type === "perso");
  let color = freeColor(state.layers), target = layer?.id ?? (!single && a !== null && groups.some(g => g.id === leave && isLeave(g)) ? leave : "");
  const name = h("input.wide", { type: "text", maxlength: 60, value: item?.name ?? "", placeholder: single || (a !== null && a === b) ? "Anniversaire de Léa" : "Vacances d’été", autocomplete: "off" });
  const from = h("input.wide", { type: "date", required: true, value: item?.a ?? (a === null ? "" : toIso(a)), min: "1900-01-01", max: "2200-12-31" });
  const to = h("input.wide", { type: "date", value: item?.b ?? (b === null ? "" : toIso(b)), min: "1900-01-01", max: "2200-12-31" });
  const yearly = h("input", { type: "checkbox", checked: item?.yearly ?? false });
  const colors = h("div", {}, colorGrid(color, i => { color = i; }));
  const into = groups.length && !layer ? h("select.wide", { onchange: e => { target = e.target.value; colors.hidden = target !== ""; price(); } }, h("option", { value: "" }, "Nouvelle couleur"), groups.map(g => h("option", { value: g.id, selected: g.id === target }, `${g.name || "Sans nom"}${isLeave(g) && g.on ? `, ${rest(left(g))}` : ""}`))) : null;
  if (target) colors.hidden = true;
  const cost = h("p.note"), price = () => {
    const l = layerOf(target), x = fromIso(from.value), y = single ? x : fromIso(to.value) ?? x;
    cost.hidden = !l || !isLeave(l) || x === null || y < x; if (cost.hidden) return;
    const work = (p, q) => countWork(p, q, alsace(), l.work), n = work(x, y), after = left(l) - n + (item ? work(fromIso(item.a), fromIso(item.b)) : 0);
    cost.textContent = `${days(n)} à poser, ${after < 0 ? rest(after) : `il en restera ${decimal(after)}`}.`;
  };
  from.addEventListener("change", () => { if (to.value && to.value < from.value) to.value = from.value; price(); });
  to.addEventListener("change", price); price();

  const submit = e => {
    e.preventDefault();
    const start = fromIso(from.value), last = single ? start : fromIso(to.value) ?? start;
    if (start === null) return from.focus();
    const entry = { a: toIso(Math.min(start, last)), b: toIso(Math.max(start, last)), name: name.value.trim(), yearly: yearly.checked };
    change(s => {
      if (item) layerOf(layer.id).items[index] = entry;
      else if (target) { const l = layerOf(target); l.items.push(entry); l.items.sort((x, y) => x.a < y.a ? -1 : 1); l.on = true; leave = isLeave(l) ? l.id : null; }
      else s.layers.push({ id: newId(), type: "perso", on: true, name: entry.name || (start === last ? "Dates" : "Période"), color, style: "fond", items: [entry] });
    });
    closePop();
    if (!entry.yearly && (Math.max(start, last) < scene.year.start || Math.min(start, last) > scene.year.end)) toast(`Ajouté, mais hors de la feuille ${yearLabel(state)}.`);
  };
  const here = index === null && a !== null && a === b ? itemsOn(a) : [];
  openPop(item ? "Modifier" : single ? "Ajouter une date" : "Ajouter une période", h("form", { onsubmit: submit },
    here.length > 0 && h("ul.items", { "aria-label": "Déjà ce jour-là" }, here.map(x => h("li", {},
      h("button", { type: "button", onclick: () => { closePop(); editItem({ ...x, at }); } }, `${x.item.name || x.layer.name}, ${range(fromIso(x.item.a), fromIso(x.item.b))}`),
      h("button.x", { type: "button", "aria-label": `Supprimer ${x.item.name || x.layer.name}`, onclick: () => removeItem(x.layer.id, x.index) }, icon(I.x, 16))))),
    h("label.field", {}, "Nom", name),
    single ? h("label.field", {}, "Date", from) : h("div.two", {}, h("label.field", {}, "Du", from), h("label.field", {}, "Au", to)),
    h("label.check", {}, yearly, "Chaque année"),
    into && h("label.field", {}, "Ranger avec", into), colors, cost,
    h("div.end", {}, item && h("button.link", { type: "button", onclick: () => removeItem(layer.id, index) }, "Supprimer"),
      h("button.btn", { type: "button", onclick: closePop }, "Annuler"), h("button.btn.main", {}, item ? "Enregistrer" : "Ajouter"))), at);
  if (matchMedia("(hover: hover)").matches) name.focus({ preventScroll: true });
}
function removeItem(id, index) {
  change(s => { const l = layerOf(id); l.items.splice(index, 1); if (!l.items.length && !isLeave(l)) s.layers = s.layers.filter(x => x !== l); });
  closePop(); toast("Supprimé.", ["Annuler", undo]);
}

// --- Explication d'une ligne ----------------------------------------------------------

function openInfo(layer, row) {
  const dates = isLeave(layer) || layer.type === "agenda" ? [] : datesOf(state, layer);
  openPop(`À propos : ${nameOf(layer)}`, h("div.stack", {}, h("h3", {}, nameOf(layer) || "Sans nom"), explain(layer).map(t => h("p", {}, t)),
    dates.length > 0 && h("dl.facts", { "aria-label": `Dates ${yearLabel(state)}` }, dates.map(([a, b, name]) => h("div", {}, h("dt", {}, `${a === b ? `${WEEKDAYS[parts(a).wd].slice(0, 3)}. ` : ""}${shortRange(a, b)}`), h("dd", {}, name)))),
    h("div.end", {}, h("button.btn", { onclick: closePop }, "Fermer"))), beside(row));
}

// --- Thèmes -----------------------------------------------------------------------------

const preview = t => t.flag ? h("span.strip.flag", {}, h("img", { src: t.flag, alt: "", loading: "lazy" }))
  : h("span.strip", {}, t.stripe.length > 0 && h("b", {}, ribbon(t, 12).map(c => h("i", { style: `background:${c}` }))), h("b", {}, [...(t.paper === "#FFFFFF" ? [] : [t.paper]), ...t.colors.slice(1, 10)].map(c => h("i", { style: `background:${c}` }))));
const tile = (t, group) => h("label", { "data-name": t.name }, h("input", { type: "radio", name: group, "data-k": `${group}-${t.id}`, checked: themeOf(state).id === t.id, onchange: () => { applyTheme(t); } }), preview(t), h("span", {}, t.name || "Sans nom"));
const applyTheme = t => change(s => { if (own.includes(t)) { s.palette = "perso"; s.theme = t; } else { s.palette = t.id; delete s.theme; } });
const plainText = t => t.normalize("NFD").replace(/[\u0300-\u036f’' -]/g, "").toLowerCase();

function openThemes() {
  const make = h("button.btn", { "data-k": "theme-new", onclick: createTheme }), label = () => { make.textContent = `+ Créer le mien à partir de « ${themeOf(state).name || "Sans nom"} »`; };
  const groups = [...(own.length ? [["Mes thèmes", own]] : []), ["Essentiels", BASE], ...GROUPS].map(([name, list]) => h("section", {}, h("h4", {}, name), h("div.palettes", {}, list.map(t => tile(t, "theme")))));
  const none = h("p.note", { hidden: true }, "Aucun thème à ce nom.");
  const search = h("input.wide", { type: "text", placeholder: "Chercher un thème", "aria-label": "Chercher un thème", autocomplete: "off", oninput: () => {
    const wanted = plainText(search.value); let found = 0;
    for (const g of groups) {
      const all = plainText(g.firstChild.textContent).includes(wanted); let some = 0;
      for (const t of g.querySelectorAll("label")) { t.hidden = !all && !plainText(t.dataset.name).includes(wanted); if (!t.hidden) some++; }
      g.hidden = !some; found += some;
    }
    none.hidden = found > 0;
  } });
  label();
  const jump = h("nav.jump", { "aria-label": "Aller à" }, groups.slice(-GROUPS.length).map((g, i) => h("button.link", { onclick: () => { search.value = ""; search.dispatchEvent(new Event("input")); g.scrollIntoView(); } }, i ? GROUPS[i][0] : "2026")));
  openPop("Thèmes", h("div.gallery", { onchange: label }, h("div.top", {}, search, h("button.btn.main", { onclick: closePop }, "Terminé"), jump), groups, none, h("div.bottom", {}, make)));
  $("pop").querySelector(":checked")?.closest("label").scrollIntoView({ block: "center" });
}

const SLOTS = [[0, "Samedis"], [1, "Dimanches"], [2, "Jours fériés"], [3, "Ponts"], [8, "Zone A"], [4, "Zone B"], [7, "Zone C"], [5, "Fêtes"], [6, "Mes dates 1"], [9, "Mes dates 2"], [10, "Mes dates 3"], [11, "Mes dates 4"]];
function createTheme() {
  const { name, colors, stripe, blend, paper, ink } = themeOf(state);
  change(s => { s.palette = "perso"; s.theme = { id: `t${Date.now().toString(36)}`, name: `${(name || "Sans nom").slice(0, 27)}, ma version`, colors: [...colors], stripe: [...stripe], blend, paper, ink }; });
  editTheme(true);
}
function editTheme(fresh = false) {
  const t = state.theme;
  // Chaque retouche crée une nouvelle copie : l'annulation retrouve la précédente.
  const set = (key, fn) => change(s => { s.theme = { ...s.theme, ...fn(s.theme) }; }, { key: `theme-${key}` });
  const well = (label, value, key, fn) => h("label.well", {}, h("input", { type: "color", value: value.toLowerCase(), "aria-label": label, "data-k": `well-${key}`, oninput: e => set(key, x => fn(x, e.target.value.toUpperCase())) }), h("span", {}, label));
  const at = (list, i, v) => list.map((c, j) => j === i ? v : c);
  const name = h("input.wide", { type: "text", maxlength: 40, value: t.name, autocomplete: "off", "data-k": "theme-name", oninput: e => set("name", () => ({ name: e.target.value })) });
  openPop("Mon thème", h("div.stack", {}, h("label.field", {}, "Nom du thème", name),
    h("div.wells", {}, SLOTS.map(([i, label]) => well(label, t.colors[i], i, (x, v) => ({ colors: at(x.colors, i, v) }))), well("Papier", t.paper, "paper", (x, v) => ({ paper: v })), well("Texte", t.ink, "ink", (x, v) => ({ ink: v }))),
    t.stripe.length > 0 && h("div.field", {}, "Bandeau des mois", h("div.stripe", {}, t.stripe.map((c, i) => h("input", { type: "color", value: c.toLowerCase(), "aria-label": `Bandeau, couleur ${i + 1}`, "data-k": `well-s${i}`, oninput: e => set(`s${i}`, x => ({ stripe: at(x.stripe, i, e.target.value.toUpperCase()) })) })))),
    h("div.end", {}, h("button.link", { onclick: removeTheme }, "Supprimer"), h("button.btn.main", { onclick: closePop }, "Terminé"))));
  if (fresh && mouse.matches) { name.focus(); name.select(); }
}
function removeTheme() {
  const { id, name } = state.theme;
  change(s => { s.palette = "franche"; delete s.theme; });
  own = own.filter(t => t.id !== id); store.set(JSON.stringify(own), OWN);
  closePop(); toast(`« ${name || "Sans nom"} » supprimé.`, ["Annuler", undo]);
}

// --- Agenda importé -----------------------------------------------------------------

const agendaSpan = () => [day(parts(scene.year.start).y - 1, 0, 1), day(parts(scene.year.end).y + 1, 11, 31)];
function openAgenda(at) {
  const file = h("input", { type: "file", multiple: true, accept: ".ics,.zip,text/calendar,application/zip", onchange: () => { if (file.files.length) importFiles(file.files, at, text => { wrong.textContent = text; wrong.hidden = false; file.value = ""; }); } });
  const wrong = h("p.wrong", { role: "alert", hidden: true });
  openPop("Importer un agenda", h("div.stack", {}, h("div", {}, "Exporter l’agenda, puis choisir ici le fichier obtenu."),
    h("dl.steps", {}, [["Google Agenda, sur ordinateur", "Paramètres › Importer et exporter › Exporter"], ["Calendrier Apple, sur Mac", "Fichier › Exporter › Exporter"], ["Outlook classique", "Fichier › Enregistrer le calendrier"]].map(([a, b]) => h("div", {}, h("dt", {}, a), h("dd", {}, b)))),
    h("p.note", {}, "Le fichier est lu sur cet appareil. Il n’est envoyé nulle part."), wrong,
    h("div.end", {}, h("button.btn", { type: "button", onclick: closePop }, "Annuler"), h("label.btn.main.file", {}, "Choisir le fichier", file))), at);
}
async function importFiles(files, at, fail = toast) {
  let list; try { list = await readAgendas([...files], ...agendaSpan()); } catch (error) { fail(error.message); return; }
  const a = toIso(scene.year.start), b = toIso(scene.year.end), when = yearLabel(state);
  const picked = new Set(list.filter(c => c.items.length));
  if (!picked.size) { fail(`Aucun événement autour de ${when} dans cet agenda.`); return; }
  // Par défaut, sans les rendez-vous : une année de réunions remplirait la feuille.
  let all = !list.some(c => c.items.some(i => !i.short));
  const taken = c => c.items.filter(i => all || !i.short), here = c => taken(c).filter(i => i.yearly || (i.b >= a && i.a <= b)).length;
  const rows = h("ul.agendas"), drawRows = () => rows.replaceChildren(...list.map(c => h("li", {}, h("label.check", {}, h("input", { type: "checkbox", checked: picked.has(c), onchange: e => { e.target.checked ? picked.add(c) : picked.delete(c); } }), h("span", {}, c.name), h("span.count", {}, `${here(c)} en ${when}`)))));
  drawRows();
  const submit = e => {
    e.preventDefault();
    const chosen = list.filter(c => picked.has(c) && taken(c).length), [from, to] = agendaSpan().map(toIso);
    if (!chosen.length) { toast("Aucun événement à importer."); return; }
    change(s => { for (const c of chosen) {
      const items = keep(taken(c), scene.year.start, scene.year.end).map(({ short, ...i }) => i), known = s.layers.find(l => l.type === "agenda" && l.source === c.source);
      if (known) Object.assign(known, { items, from, to, on: true });
      else s.layers.push({ id: newId(), type: "agenda", on: true, name: c.name, color: freeColor(s.layers), style: "fond", items, source: c.source, from, to });
    } });
    closePop(); toast((chosen.length > 1 ? `${chosen.length} agendas importés.` : `« ${chosen[0].name} » importé.`) + (chosen.some(c => taken(c).length > AGENDA_MAX) ? ` Trop d’événements : ${AGENDA_MAX} gardés, ceux de ${when} d’abord.` : ""), ["Annuler", undo]);
    document.querySelector(`[data-k="${state.layers.findLast(l => l.type === "agenda").id}-color"]`)?.scrollIntoView({ block: "nearest" });
  };
  openPop("Importer un agenda", h("form", { onsubmit: submit }, rows,
    check("meetings", "Avec les rendez-vous", all, v => { all = v; drawRows(); }),
    h("div.end", {}, h("button.btn", { type: "button", onclick: closePop }, "Annuler"), h("button.btn.main", {}, "Importer"))), at);
}
const holdsFile = e => e.dataTransfer?.types.includes("Files");
addEventListener("dragover", e => { if (holdsFile(e)) { e.preventDefault(); document.body.classList.add("drop"); } });
addEventListener("dragleave", e => { if (!e.relatedTarget) document.body.classList.remove("drop"); });
addEventListener("drop", e => {
  if (!holdsFile(e)) return;
  e.preventDefault(); document.body.classList.remove("drop");
  importFiles(e.dataTransfer.files, { left: e.clientX, right: e.clientX, top: e.clientY - 60 });
});

let toastTimer;
function toast(text, action) {
  const t = $("toast"); clearTimeout(toastTimer);
  t.replaceChildren(h("span", {}, text), ...(action ? [h("button", { onclick: () => { t.hidden = true; action[1](); } }, action[0])] : [])); t.hidden = false;
  toastTimer = setTimeout(() => { t.hidden = true; }, action ? 9000 : 5000);
}

// --- Panneau ---------------------------------------------------------------------

const segmented = (name, label, options, current, pick, cls = "") => h(`div.seg${cls}`, { role: "radiogroup", "aria-label": label },
  options.map(([value, text, svg]) => h("label", { title: svg && !text ? value : undefined }, h("input", { type: "radio", name, value, "data-k": `${name}-${value}`, "aria-label": text || value, checked: value === current, onchange: () => pick(value) }), svg, text && h("span", {}, text))));
const check = (key, text, value, pick) => h("label.check", {}, h("input", { type: "checkbox", "data-k": key, checked: value, onchange: e => pick(e.target.checked) }), text);
const weekdays = (key, label, value, pick) => h("div.seg.days", { role: "group", "aria-label": label }, WEEKDAYS.map((w, d) => h("label", { title: w }, h("input", { type: "checkbox", "data-k": `${key}${d}`, "aria-label": w, checked: value.includes(d), onchange: e => pick(e.target.checked ? [...value, d].sort() : value.filter(x => x !== d)) }), w[0].toUpperCase())));
const options = (list, current) => list.map(([v, t]) => h("option", { value: v, selected: v === current }, t));

function layerRow(layer) {
  const id = layer.id, name = nameOf(layer), custom = ["perso", "repetition", "agenda"].includes(layer.type), counted = isLeave(layer);
  const set = (fn, opt) => change(() => fn(layerOf(id)), opt);
  const more = [];
  if (layer.on && layer.type === "feries") more.push(check(`${id}-alsace`, "Avec l’Alsace-Moselle", layer.alsace, v => set(l => { l.alsace = v; })));
  if (layer.on && layer.type === "ponts") more.push(h("div.field.wide", {}, "Jours à poser, au plus", segmented(`${id}-max`, "Jours à poser, au plus", BRIDGES.map(n => [n, String(n)]), layer.max, v => set(l => { l.max = v; }), ".days")));
  if (layer.on && layer.type === "scolaire" && layer === state.layers.find(l => l.on && l.type === "scolaire") && (scene.year.end > SCHOOL_LAST || scene.year.start < SCHOOL_FIRST)) more.push(h("p.note", {}, "Dates officielles connues de l’été 2025 à l’été 2028."));
  if (layer.type === "repetition") more.push(
    weekdays(`${id}-d`, "Jours", layer.days, v => set(l => { l.days = v; })),
    h("select.wide", { "data-k": `${id}-every`, "aria-label": "Fréquence", onchange: e => set(l => { l.every = Number(e.target.value); }) }, options([[1, "Chaque semaine"], [2, "Une semaine sur deux"], [3, "Une semaine sur trois"], [4, "Une semaine sur quatre"]], layer.every)),
    h("label.field.wide", {}, "À partir du", h("input.wide", { type: "date", "data-k": `${id}-from`, value: layer.from, onchange: e => { if (fromIso(e.target.value) !== null) set(l => { l.from = e.target.value; }); } })));
  if (counted) more.push(
    h("label.quota", {}, h("input", { type: "number", min: 0, max: 366, step: 0.5, inputmode: "decimal", "data-k": `${id}-quota`, "aria-label": "Jours de congé à poser", value: layer.quota, onchange: e => { const v = Number(e.target.value); set(l => { l.quota = Number.isFinite(v) ? Math.min(366, Math.max(0, Math.round(v * 2) / 2)) : 0; }); } }), layer.quota >= 2 ? "jours" : "jour", layer.on && h("b", {}, rest(left(layer)))),
    h("div.field.wide", {}, "Jours travaillés", weekdays(`${id}-w`, "Jours travaillés", layer.work, v => set(l => { l.work = v; }))),
    !layer.items.length && h("p.note", {}, "Choisir les jours sur la feuille."));
  if (layer.type === "agenda" && layer.on && (toIso(scene.year.start) < layer.from || toIso(scene.year.end) > layer.to)) more.push(h("p.note", {}, `Importé de ${layer.from.slice(0, 4)} à ${layer.to.slice(0, 4)}. Pour ${yearLabel(state)}, importer à nouveau.`));
  if (layer.type === "agenda") more.push(h("button.link", { "data-k": `${id}-again`, onclick: e => openAgenda(beside(e.currentTarget)) }, "Mettre à jour"));
  if (layer.type === "perso") more.push(
    layer.items.length > 0 && h("ul.items", {}, layer.items.map((item, index) => h("li", {},
      h("button", { "data-k": `${id}-i${index}`, onclick: e => editItem({ layer, index, at: beside(e.currentTarget) }) }, range(fromIso(item.a), fromIso(item.b)), item.name && item.name !== layer.name ? ` : ${item.name}` : ""),
      h("button.x", { "aria-label": `Supprimer ${range(fromIso(item.a), fromIso(item.b))}`, onclick: () => removeItem(id, index) }, icon(I.x, 16))))),
    h("button.link", { "data-k": `${id}-add`, onclick: e => { const last = layer.items.at(-1), single = !counted && last.a === last.b; editItem({ layer, single, at: beside(e.currentTarget) }); } }, "Ajouter"),
    !counted && layer.items.some(i => i.a !== i.b) && h("button.link", { "data-k": `${id}-count`, onclick: () => { leave = id; set(l => { l.quota = 25; l.work = [...WORK]; }); } }, "Compter les congés"),
    counted && layer.items.length > 0 && h("button.link", { onclick: () => set(l => { delete l.quota; delete l.work; }) }, "Ne plus compter"));
  if (layer.type !== "perso" ? custom : counted || layer.items.length > 1) more.push(h("button.link", { onclick: () => { change(s => { s.layers = s.layers.filter(l => l.id !== id); }); toast(`« ${name || "Sans nom"} » supprimé.`, ["Annuler", undo]); } }, layer.type === "perso" && !counted ? "Tout supprimer" : "Supprimer"));

  return h(layer.on ? "li" : "li.off", {},
    h("div.row", {},
      h("button.swatch", { "data-k": `${id}-color`, "aria-label": `Changer la couleur : ${name}`, title: "Changer la couleur", onclick: e => editColor(layerOf(id), e.currentTarget) }, toSvg(sample(layer, themeOf(state), 14, measure))),
      h("div.who", {}, custom ? h("input.name", { type: "text", maxlength: 60, "data-k": `${id}-name`, "aria-label": "Nom dans la légende", value: layer.name, placeholder: "Nom", oninput: e => set(l => { l.name = e.target.value; }, { panel: false, key: `name-${id}` }) })
        : h("span.name", {}, name), explain(layer) && h("button.info", { "data-k": `${id}-info`, "aria-label": `À propos : ${name || "Sans nom"}`, title: "À propos", onclick: e => openInfo(layerOf(id), e.currentTarget.closest("li")) }, icon(I.info))),
      h("span.count", { "data-count": id, title: "Nombre de jours" }),
      h("input.switch", { type: "checkbox", role: "switch", "data-k": `${id}-on`, "aria-label": name || "Sans nom", checked: layer.on, onchange: e => set(l => { l.on = e.target.checked; }) })),
    more.length > 0 && h("div.more", {}, more.filter(Boolean)));
}

const reach = key => { const input = document.querySelector(`[data-k="${key}"]`); input.focus(); input.select(); input.closest("li").scrollIntoView({ block: "nearest" }); };

function drawCounts() {
  for (const e of document.querySelectorAll("[data-count]")) { const l = layerOf(e.dataset.count); e.textContent = l?.on ? scene.year.counts.get(l.id) ?? 0 : ""; }
}

function drawPanel() {
  const kept = document.activeElement?.dataset?.k, scroll = $("panel").scrollTop, label = yearLabel(state);
  const set = (key, opt) => v => change(s => { s[key] = v; }, opt);
  const step = by => () => change(s => { s.year = Math.min(2200, Math.max(1900, s.year + by)); });

  $("when").replaceChildren(
    h("div.year", {}, h("button", { "data-k": "prev", "aria-label": "Année précédente", onclick: step(-1) }, icon(I.left, 24)),
      h(label.length > 4 ? "output.span" : "output", { "aria-live": "polite" }, label), h("button", { "data-k": "next", "aria-label": "Année suivante", onclick: step(1) }, icon(I.right, 24))),
    h("div.since", {}, h("select", { "data-k": "month", "aria-label": "Premier mois", onchange: e => set("month")(Number(e.target.value)) }, options(MONTHS.map((m, i) => [i, `${/^[ao]/.test(m) ? "Dès " : "De "}${m}`]), state.month)),
      h("select", { "data-k": "count", "aria-label": "Durée", onchange: e => set("count")(Number(e.target.value)) }, options([[12, "sur 12 mois"], [6, "sur 6 mois"], [3, "sur 3 mois"]], state.count))),
    h("input.wide", { type: "text", maxlength: 80, "data-k": "title", "aria-label": "Titre", placeholder: "Titre, si besoin", value: state.title, oninput: e => set("title", { panel: false, key: "title" })(e.target.value) }));

  $("layers").replaceChildren(...state.layers.map(layerRow)); drawCounts();

  $("add").replaceChildren(
    h("button.btn", { "data-k": "add-p", onclick: e => editItem({ at: beside(e.currentTarget) }) }, "+ Période"),
    h("button.btn", { "data-k": "add-d", onclick: e => editItem({ single: true, at: beside(e.currentTarget) }) }, "+ Date"),
    h("button.btn", { "data-k": "add-r", title: "Télétravail, garde alternée, sport…", onclick: () => {
      const id = newId();
      change(s => { s.layers.push({ id, type: "repetition", on: true, name: "Mercredis", color: freeColor(s.layers), style: "fond", days: [2], every: 1, from: toIso(scene.year.start) }); });
      reach(`${id}-name`);
    } }, "+ Répétition"),
    h("button.btn", { "data-k": "add-c", title: "Compter les jours posés et ceux qui restent", onclick: () => {
      const id = leave = newId(), more = state.layers.some(isLeave);
      change(s => { s.layers.push({ id, type: "perso", on: true, name: more ? "RTT" : "Congés", color: freeColor(s.layers), style: "fond", quota: more ? 10 : 25, work: [...WORK], items: [] }); });
      reach(`${id}-quota`);
    } }, "+ Congés"),
    h("button.btn", { "data-k": "add-a", title: "Google, Apple ou Outlook", onclick: e => openAgenda(beside(e.currentTarget)) }, "Importer mon agenda"));

  const theme = themeOf(state), basic = BASE.includes(theme);
  $("look").replaceChildren(...[
    h("div.palettes.two", { role: "radiogroup", "aria-label": "Thème" }, [...BASE, ...(basic ? [] : [own.find(t => t.id === theme.id) ?? theme])].map(t => tile(t, "pal")), h(basic ? "button.btn.all" : "button.btn", { "data-k": "themes", onclick: openThemes }, basic ? "+ Plus de thèmes" : "+ Thèmes")),
    state.palette === "perso" && h("button.link", { "data-k": "theme-edit", onclick: () => editTheme() }, "Modifier ce thème"),
    segmented("cells", "Séparation des cases", [["grille", "Quadrillage"], ["separees", "Séparées"], ["jointes", "Sans lignes"]], state.cells, set("cells")),
    h("div", {}, check("weeks", "Numéros de semaine", state.weeks, set("weeks")), check("names", "Noms dans les cases", state.names, set("names")), check("legend", "Année et légende", state.legend, set("legend")), theme.stripe.length > 0 && check("ribbon", "Bandeau des mois", state.ribbon, set("ribbon"))),
    h("button.link", { "data-k": "reset", onclick: () => { change(() => { state = defaults(TODAY); }); toast("Retour à la feuille de départ.", ["Annuler", undo]); } }, "Tout remettre à zéro")].filter(Boolean));

  const mm = key => h("input", { type: "number", min: 80, max: 1500, step: 1, "data-k": key, "aria-label": key === "w" ? "Largeur en millimètres" : "Hauteur en millimètres", value: state[key], onchange: e => { const v = Number(e.target.value); set(key)(Math.min(1500, Math.max(80, Number.isFinite(v) && v ? v : 210))); } });
  $("format").replaceChildren(
    segmented("layout", "Disposition", LAYOUTS.map(l => [l, l[0].toUpperCase() + l.slice(1), icon(I[l])]), state.layout, set("layout"), ".layout"),
    h("select", { "data-k": "format", "aria-label": "Format de papier", onchange: e => set("format")(e.target.value) }, options([["A5", "A5"], ["A4", "A4"], ["A3", "A3"], ["A2", "A2"], ["A1", "A1"], ["Letter", "Letter (US)"], ["libre", "Sur mesure"]], state.format),
      h("optgroup", { label: "Poster à assembler" }, options(Object.keys(POSTERS).map(id => { const [w, h] = pageSize({ ...state, format: id }); return [id, `${id.slice(6)} feuilles A4, ${Math.round(w / 10)} × ${Math.round(h / 10)} cm`]; }), state.format))),
    state.format === "libre" ? h("div.mm", {}, mm("w"), "×", mm("h"), "mm") : segmented("sens", "Orientation", [["Paysage", "", icon(I.paysage)], ["Portrait", "", icon(I.portrait)]], state.landscape ? "Paysage" : "Portrait", v => set("landscape")(v === "Paysage")));

  $("panel").scrollTop = scroll;
  if (kept) document.querySelector(`[data-k="${CSS.escape(kept)}"]`)?.focus({ preventScroll: true });
}

// --- Sorties -----------------------------------------------------------------------

const fileName = ext => `calendrier-${yearLabel(state)}-${state.format === "libre" ? pageSize(state).join("x") : scene.poster ? `poster-${scene.poster.tiles.length}-feuilles` : state.format.toLowerCase()}.${ext}`;
function save(blob, name) {
  const url = URL.createObjectURL(blob), a = h("a", { href: url, download: name });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
}
const output = (make, ext) => async e => {
  const b = e.currentTarget; b.disabled = true;
  try { save(await make(`Calendrier ${yearLabel(state)}${state.title ? `, ${state.title}` : ""}`), fileName(ext)); }
  catch (error) { toast(error.message); }
  finally { b.disabled = false; }
};

const pipe = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
async function encode(s) { const z = await pipe(new TextEncoder().encode(JSON.stringify(s)), new CompressionStream("deflate-raw")); let s64 = ""; for (const c of z) s64 += String.fromCharCode(c); return btoa(s64).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
async function decode(t) { const z = Uint8Array.from(atob(t.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0)); return JSON.parse(new TextDecoder().decode(await pipe(z, new DecompressionStream("deflate-raw")))); }

/** Un agenda importé peut contenir des rendez-vous privés : il ne part dans le lien que sur demande. */
async function copyLink(agendas) {
  const held = !agendas && state.layers.some(l => l.type === "agenda"), url = `${location.origin}${location.pathname}#c=${await encode(held ? { ...state, layers: state.layers.filter(l => l.type !== "agenda") } : state)}`;
  try {
    await navigator.clipboard.writeText(url);
    if (held) toast("Lien copié, sans les agendas importés.", ["Les inclure", () => copyLink(true)]);
    else toast(`Lien copié. Il contient ce calendrier, noms et dates compris.${url.length > 8000 ? " Il est très long : certaines messageries le coupent." : ""}`);
  }
  catch {
    openPop("Lien du calendrier", h("div.stack", {}, h("label.field", {}, "Lien du calendrier", h("input.wide", { type: "text", readonly: true, value: url }))), { left: innerWidth / 2 - 158, right: innerWidth, top: innerHeight / 2 - 60 });
    $("pop").querySelector("input").select();
  }
}
async function openLink() {
  const m = /^#c=([\w-]+)$/.exec(location.hash); if (!m) return;
  history.replaceState(null, "", location.pathname + location.search);
  let received; try { received = await decode(m[1]); } catch { toast("Ce lien est incomplet. Demander à la personne de le copier à nouveau."); return; }
  const mine = store.get();
  change(() => { state = clean(received, TODAY); });
  if (mine && mine !== JSON.stringify(state)) toast("Calendrier reçu ouvert.", ["Revenir au mien", undo]);
}

$("actions").append(
  h("button.btn", { onclick: () => copyLink(false), title: "Copier un lien vers ce calendrier", "aria-label": "Copier le lien" }, icon(I.link), h("span.long", {}, "Copier le lien")),
  h("button.btn", { onclick: () => { closePop(); print(); } }, "Imprimer"),
  h("button.btn", { onclick: output(() => toPng(scene), "png"), "aria-label": "Télécharger l’image PNG" }, h("span", {}, h("span.long", {}, "Image "), "PNG")),
  h("button.btn.main", { onclick: output(title => toPdf(pages(scene, measure), title), "pdf"), "aria-label": "Télécharger le PDF" }, h("span", {}, h("span.longer", {}, "Télécharger le "), "PDF")));

await fontsReady(); keepTheme();
draw(); drawPanel();
await openLink();
addEventListener("hashchange", openLink);
