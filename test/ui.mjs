// Parcours réels dans Chromium sur une copie locale, indépendants et lancés ensemble. Captures et fichiers produits dans test/shots.
import { createServer } from "node:http";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { extname } from "node:path";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const app = new URL("../docs/", import.meta.url), shots = new URL("./shots/", import.meta.url).pathname;
await mkdir(shots, { recursive: true });
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".ttf": "font/ttf" };
const server = createServer(async (q, r) => {
  const path = new URL(q.url, "http://x").pathname.slice(1) || "index.html";
  const file = new URL(path, app);
  if (!file.href.startsWith(app.href)) return r.writeHead(404).end();
  try { const body = await readFile(file); r.writeHead(200, { "Content-Type": types[extname(path)] ?? "application/octet-stream" }).end(body); }
  catch { r.writeHead(404).end(); }
}).listen(0, "127.0.0.1");
await new Promise(ok => server.on("listening", ok));
const url = process.env.APP_URL ?? `http://127.0.0.1:${server.address().port}/`;

const browser = await chromium.launch(), problems = [];
const root = new URL(".", url);
async function newPage(options) {
  const page = await browser.newPage(options);
  page.on("request", request => {
    const target = new URL(request.url());
    if (["http:", "https:"].includes(target.protocol) &&
        (!target.href.startsWith(root.href) || target.search || request.method() !== "GET")) {
      problems.push("Requête inattendue vers " + target.origin);
    }
  });
  return page;
}

async function open(options = {}, seed = null) {
  const page = await newPage({ viewport: { width: 1440, height: 900 }, acceptDownloads: true, locale: "fr-FR", ...options });
  page.setDefaultTimeout(8000);
  page.on("console", m => { if (m.type() === "error") problems.push(m.text()); }); page.on("pageerror", e => problems.push(e.message));
  await page.clock.setFixedTime(new Date("2026-12-31T10:00:00"));
  if (seed) await page.addInitScript(s => { localStorage.getItem("annee-en-cases") ?? localStorage.setItem("annee-en-cases", s); }, JSON.stringify(seed));
  await page.goto(url); await page.waitForSelector("#paper svg");
  return page;
}

const stateOf = page => page.evaluate(() => JSON.parse(localStorage.getItem("annee-en-cases")));
const pointOf = (page, d) => page.evaluate(async iso => {
  const { sheet } = await import("./feuille.js"), { measure } = await import("./rendu.js"), { fromIso, clean, day } = await import("./dates.js");
  const s = sheet(clean(JSON.parse(localStorage.getItem("annee-en-cases")), day(2026, 11, 31)), measure), c = s.cells.find(c => c.day === fromIso(iso)), r = document.querySelector("#paper").getBoundingClientRect();
  return { x: r.left + (c.x + c.w / 2) / s.w * r.width, y: r.top + (c.y + c.h / 2) / s.h * r.height };
}, d);

async function edition() {
const page = await open({ permissions: ["clipboard-read", "clipboard-write"] });
const state = () => stateOf(page), point = d => pointOf(page, d);

// Année par défaut et repères de base
assert.equal(await page.textContent(".year output"), "2027");
assert.deepEqual(await page.$$eval("[data-count]", e => e.map(x => x.textContent)), ["52", "52", "13", "", "", "", "", ""]);

// Glisser du 2 au 20 août crée une période nommée
const a = await point("2027-08-02"), b = await point("2027-08-20");
await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(b.x, b.y, { steps: 6 });
assert.equal(await page.textContent("#hint"), "2 → 20 août, 19 jours dont 15 ouvrés");
await page.mouse.up();
await page.screenshot({ path: `${shots}ajout.png` });
await page.keyboard.type("Bretagne"); await page.keyboard.press("Enter");
assert.deepEqual((await state()).layers.at(-1).items, [{ a: "2027-08-02", b: "2027-08-20", name: "Bretagne", yearly: false }]);
await page.mouse.move(b.x, b.y);
assert.match(await page.textContent("#hint"), /^Vendredi 20 août 2027, semaine 33 : Bretagne$/);

// Une date annuelle par le bouton, puis une seconde rangée avec la première
await page.click("text=+ Date"); await page.keyboard.type("Léa"); await page.fill("#pop [type=date]", "1990-03-12"); await page.check("text=Chaque année"); await page.click("#pop .main");
await page.click("text=+ Date"); await page.keyboard.type("Tom"); await page.fill("#pop [type=date]", "2027-10-05"); await page.selectOption("#pop select", { label: "Léa" }); await page.click("#pop .main");
await page.fill("[data-k=p9-name]", "Anniversaires");
let s = await state();
assert.deepEqual([s.layers.at(-1).name, s.layers.at(-1).items.map(i => i.name)], ["Anniversaires", ["Léa", "Tom"]]);
assert.equal(await page.textContent("[data-count=p9]"), "2");

// Couleur et style depuis la pastille
await page.click("[data-k=p9-color]"); await page.click("#pop >> text=Rond"); await page.click("#pop .colors label:nth-child(8)");
await page.screenshot({ path: `${shots}couleur.png` }); await page.keyboard.press("Escape");
s = await state(); assert.deepEqual([s.layers.at(-1).style, s.layers.at(-1).color], ["rond", 7]);

// Répétition, options des vacances et des fériés
await page.click("text=+ Répétition"); await page.keyboard.type("Garde alternée"); await page.selectOption("[data-k=p10-every]", "2");
await page.click("[data-k=scolaireB-on]"); await page.click("[data-k=ponts-on]"); await page.uncheck("[data-k=feries-alsace]");
s = await state(); assert.deepEqual([s.layers[10].name, s.layers[10].every, s.layers[2].alsace], ["Garde alternée", 2, false]);
assert.equal(await page.textContent("[data-count=feries]"), "11");
// Ponts : le nombre de jours à poser se règle sous la ligne, et l'explication suit
assert.equal(await page.textContent("[data-count=ponts]"), "2"); await page.click("[data-k=ponts-max-2]");
assert.equal(await page.textContent("[data-count=ponts]"), "6"); assert.equal((await state()).layers.find(l => l.type === "ponts").max, 2);
await page.click("[data-k=ponts-info]"); assert.match(await page.textContent("#pop"), /Jusqu’à 2 jours.*12 → 13 juil\.5 jours d’affilée/s); await page.screenshot({ path: `${shots}ponts.png` }); await page.click("#pop >> text=Fermer");
await page.check("[data-k=feries-alsace]");
await page.screenshot({ path: `${shots}bureau.png` });

// Supprimer puis annuler, au bouton et au clavier
const before = JSON.stringify((await state()).layers);
await page.click("li:has([data-k=p10-name]) >> text=Supprimer"); assert.equal((await state()).layers.length, 10);
await page.click("#toast button"); assert.equal(JSON.stringify((await state()).layers), before);

// Un clic sur un jour déjà marqué propose de le modifier
const t = await point("2027-10-05"); await page.mouse.click(t.x, t.y);
await page.click("#pop .items button >> nth=0"); assert.equal(await page.inputValue("#pop [type=text]"), "Tom"); await page.keyboard.press("Escape");

// Lien : ouvert ailleurs, il redonne le même calendrier et on peut revenir au sien
await page.click("text=Copier le lien"); await page.waitForSelector("#toast:not([hidden])");
const link = await page.evaluate(() => navigator.clipboard.readText()), sent = JSON.stringify(await state());
const other = await newPage(); await other.clock.setFixedTime(new Date("2026-12-31T10:00:00"));
await other.goto(link); await other.waitForSelector("#paper svg"); await other.waitForFunction(() => !location.hash);
assert.equal(await other.evaluate(() => localStorage.getItem("annee-en-cases")), sent); await other.close();
console.log("lien", link.length, "caractères");

// Sombre et largeur moyenne
await page.emulateMedia({ colorScheme: "dark" }); await page.setViewportSize({ width: 1024, height: 768 }); await page.waitForTimeout(250); await page.screenshot({ path: `${shots}sombre.png` });
assert.ok(await page.evaluate(() => document.querySelector("#panel").scrollWidth <= document.querySelector("#panel").clientWidth), "le panneau déborde");
}

const seed = { v: 1, year: 2027, month: 0, count: 12, layers: [
  { type: "ponts", on: true }, { type: "scolaire", on: true, zone: "B" }, { type: "fetes", on: true },
  { type: "perso", name: "Congés", color: 6, style: "fond", items: [{ a: "2027-08-02", b: "2027-08-20", name: "Bretagne" }] },
  { type: "perso", name: "Anniversaires", color: 7, style: "rond", items: [{ a: "2027-03-12", b: "2027-03-12", name: "Léa" }] },
] };
async function sorties() {
const page = await open({}, seed);
// PDF et PNG dans plusieurs formats
const get = async label => { const [d] = await Promise.all([page.waitForEvent("download"), page.click(`#actions >> text=${label}`)]); const f = shots + d.suggestedFilename(); await d.saveAs(f); return f; };
const pdf = await get("Télécharger le PDF"); assert.match(pdf, /calendrier-2027-a4\.pdf$/);
const info = execFileSync("pdfinfo", [pdf]).toString(); assert.match(info, /Pages:\s+1\n/); assert.match(info, /841\.\d+ x 595\.\d+ pts \(A4\)/);
const words = execFileSync("pdftotext", ["-layout", pdf, "-"]).toString(); for (const w of ["2027", "Pentecôte", "Bretagne", "Anniversaires", "août"]) assert.ok(words.includes(w), w);
execFileSync("pdftoppm", ["-r", "120", "-png", pdf, `${shots}pdf`]);
const png = await readFile(await get("Image PNG")); assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [3508, 2480]);

for (const [format, w, h] of [["A3", 420, 297], ["A5", 210, 148], ["A1", 841, 594]]) {
  await page.selectOption("[data-k=format]", format);
  assert.match(execFileSync("pdfinfo", [await get("Télécharger le PDF")]).toString(), new RegExp(`Page size:\\s+${Math.floor(w * 72 / 25.4)}[.\\d]* x ${Math.floor(h * 72 / 25.4)}`));
}
const big = await readFile(await get("Image PNG")); console.log("PNG A1", big.readUInt32BE(16), "×", big.readUInt32BE(20), Math.round(big.length / 1e5) / 10, "Mo");

// Sans légende : ni année ni légende, et les cases prennent la place dans les quatre dispositions
await page.selectOption("[data-k=format]", "A4");
const cases = () => page.evaluate(async () => {
  const { sheet } = await import("./feuille.js"), { measure } = await import("./rendu.js"), { clean } = await import("./dates.js"), s = clean(JSON.parse(localStorage.getItem("annee-en-cases")), 0);
  return ["colonnes", "lignes", "mois", "semaines"].flatMap(layout => [true, false].map(landscape => { const { cells, h } = sheet({ ...s, layout, landscape }, measure); return { layout, landscape, size: cells[0].h, top: Math.min(...cells.map(c => c.y)), left: h - Math.max(...cells.map(c => c.y + c.h)) }; }));
});
const full = await cases(); await page.uncheck("[data-k=legend]"); const bare = await cases();
bare.forEach((c, i) => { const name = `${c.layout} ${c.landscape ? "paysage" : "portrait"}`; assert.ok(c.size > full[i].size * 1.02 && c.top < full[i].top - 5 && c.left < 12, `${name} : la place n'est pas reprise ${JSON.stringify([full[i], c])}`); });
const plain = execFileSync("pdftotext", ["-layout", await get("Télécharger le PDF"), "-"]).toString();
for (const w of ["2027", "Anniversaires", "Jours fériés"]) assert.ok(!plain.includes(w), w); assert.ok(plain.includes("Bretagne"));
await page.screenshot({ path: `${shots}sans-legende.png` });
await page.fill("[data-k=title]", "Notre année"); await page.screenshot({ path: `${shots}sans-legende-titre.png` });
await page.fill("[data-k=title]", ""); await page.check("[data-k=legend]");

// Impression : une seule page, au format choisi
await page.selectOption("[data-k=format]", "A4"); await page.click("[data-k=sens-Portrait]", { force: true });
await page.pdf({ path: `${shots}impression.pdf`, preferCSSPageSize: true, printBackground: true });
const printed = execFileSync("pdfinfo", [`${shots}impression.pdf`]).toString(); assert.match(printed, /Pages:\s+1\n/); assert.match(printed, /\(A4\)/);
execFileSync("pdftoppm", ["-r", "80", "-png", `${shots}impression.pdf`, `${shots}impression`]);

}

// Congés : le nombre à poser, ce qu'il reste, et les jours travaillés
async function conges() {
const page = await open();
await page.click("[data-k=add-c]"); assert.equal(await page.evaluate(() => document.activeElement.dataset.k), "p8-quota");
const quota = () => page.textContent(".quota b"); assert.equal(await quota(), "reste 25");
const drag = async (from, to) => { const a = await pointOf(page, from), b = await pointOf(page, to); await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(b.x, b.y, { steps: 4 }); await page.mouse.up(); };
await drag("2027-08-02", "2027-08-20");
assert.equal(await page.inputValue("#pop select"), "p8"); assert.equal(await page.textContent("#pop .note"), "15 jours à poser, il en restera 10.");
await page.screenshot({ path: `${shots}conges-pose.png` });
await page.keyboard.type("Bretagne"); await page.keyboard.press("Enter"); assert.equal(await quota(), "reste 10");
await drag("2027-05-03", "2027-05-07"); await page.keyboard.press("Enter"); assert.equal(await quota(), "reste 6"); // l'Ascension est fériée
await page.click("[data-k=p8-w2]"); assert.equal(await quota(), "reste 10"); assert.equal(await page.textContent("[data-count=p8]"), "15"); // sans les mercredis
await page.fill("[data-k=p8-quota]", "12.5"); await page.keyboard.press("Tab"); assert.equal(await quota(), "2,5 de trop");
await page.locator(".quota").scrollIntoViewIfNeeded(); await page.screenshot({ path: `${shots}conges.png` });
// Vider le groupe le conserve ; un groupe ordinaire peut devenir des congés
for (let i = 0; i < 2; i++) await page.click("li:has(.quota) .items .x >> nth=0");
assert.equal(await quota(), "reste 12,5");
await page.click("[data-k=add-c]"); assert.equal(await page.inputValue("[data-k=p9-name]"), "RTT");
}

const ics = `BEGIN:VCALENDAR
X-WR-CALNAME:Famille
BEGIN:VEVENT
UID:1
SUMMARY:Ski 🎿 à Gérardmer
DTSTART;VALUE=DATE:20270222
DTEND;VALUE=DATE:20270227
END:VEVENT
BEGIN:VEVENT
UID:2
SUMMARY:Léa
DTSTART;VALUE=DATE:19900312
RRULE:FREQ=YEARLY
END:VEVENT
BEGIN:VEVENT
UID:3
SUMMARY:Danse
DTSTART;TZID=Europe/Paris:20270106T170000
DTEND;TZID=Europe/Paris:20270106T180000
RRULE:FREQ=WEEKLY;COUNT=10
END:VEVENT
END:VCALENDAR`;
async function agenda() {
const page = await open({ permissions: ["clipboard-read", "clipboard-write"] }), files = `${shots}agendas/`;
await mkdir(files, { recursive: true });
await writeFile(`${files}famille.ics`, ics); await writeFile(`${files}travail.ics`, ics.replace("Famille", "Travail").replace("Ski 🎿 à Gérardmer", "Salon"));
await rm(`${files}google.zip`, { force: true }); execFileSync("zip", ["-qj", `${files}google.zip`, `${files}famille.ics`, `${files}travail.ics`]);
// Un fichier qui n'est pas un agenda
await page.click("[data-k=add-a]"); await page.screenshot({ path: `${shots}agenda-aide.png` });
await page.setInputFiles("#pop [type=file]", { name: "x.ics", mimeType: "text/calendar", buffer: Buffer.from("<html>") });
await page.waitForSelector("#pop .wrong:not([hidden])"); assert.match(await page.textContent("#pop .wrong"), /Aucun agenda dans ce fichier/);
// L'archive de Google : un agenda par ligne, sans les rendez-vous au départ
await page.setInputFiles("#pop [type=file]", `${files}google.zip`); await page.waitForSelector(".agendas li");
const rows = () => page.$$eval(".agendas .count", e => e.map(x => x.textContent));
assert.deepEqual(await rows(), ["2 en 2027", "2 en 2027"]); await page.check("[data-k=meetings]"); assert.deepEqual(await rows(), ["12 en 2027", "12 en 2027"]);
await page.uncheck("[data-k=meetings]"); await page.uncheck(".agendas li:nth-child(2) input"); await page.screenshot({ path: `${shots}agenda-choix.png` }); await page.click("#pop .main");
let l = (await stateOf(page)).layers.at(-1);
assert.deepEqual([l.type, l.name, l.items], ["agenda", "Famille", [{ a: "1990-03-12", b: "1990-03-12", name: "Léa", yearly: true }, { a: "2027-02-22", b: "2027-02-26", name: "Ski 🎿 à Gérardmer", yearly: false }]]);
assert.equal(await page.textContent("[data-count=p8]"), "6"); await page.screenshot({ path: `${shots}agenda.png` });
// Le même agenda importé à nouveau, déposé sur la page, se met à jour et garde nom et couleur
await page.fill("[data-k=p8-name]", "La famille"); await page.click("[data-k=p8-color]"); await page.click("#pop .colors label:nth-child(11)"); await page.keyboard.press("Escape");
await page.evaluate(text => { const d = new DataTransfer(); d.items.add(new File([text], "famille.ics")); document.querySelector("#paper").dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: d, clientX: 700, clientY: 300 })); }, ics.replace("20270227", "20270228"));
await page.waitForSelector(".agendas li"); await page.click("#pop .main");
const all = (await stateOf(page)).layers.filter(x => x.type === "agenda"); assert.deepEqual(all.map(x => [x.name, x.color, x.items[1].b]), [["La famille", 10, "2027-02-27"]]);
// Le lien laisse les agendas de côté, sauf demande
const read = async () => { await page.waitForTimeout(150); const link = await page.evaluate(() => navigator.clipboard.readText()), other = await newPage(); await other.goto(link); await other.waitForSelector("#paper svg"); await other.waitForFunction(() => !location.hash); const n = (await stateOf(other)).layers.filter(x => x.type === "agenda").length; await other.close(); return n; };
await page.click("text=Copier le lien"); await page.waitForSelector("text=sans les agendas importés"); assert.equal(await read(), 0);
await page.click("#toast button"); await page.waitForSelector("text=noms et dates compris"); assert.equal(await read(), 1);
// L'emoji, absent de la police, est bien dans le PDF
const [d] = await Promise.all([page.waitForEvent("download"), page.click("#actions >> text=Télécharger le PDF")]); await d.saveAs(`${shots}agenda.pdf`);
assert.match(execFileSync("pdfimages", ["-list", `${shots}agenda.pdf`]).toString(), /image/); execFileSync("pdftoppm", ["-r", "150", "-png", `${shots}agenda.pdf`, `${shots}agenda-pdf`]);
// Hors des années importées, la ligne le dit
for (let i = 0; i < 2; i++) await page.click("[data-k=next]"); assert.match(await page.textContent("li:has([data-k=p8-name]) .note"), /Importé de 2026 à 2028\. Pour 2029/);
}

// Poster : des A4 à assembler, au PDF comme à l'impression, dans les deux sens
async function affiche() {
const page = await open({}, { ...seed, layers: [...seed.layers, { type: "scolaire", on: true, zone: "A" }, { type: "scolaire", on: true, zone: "C" }] });
const count = f => [...execFileSync("pdfinfo", ["-f", "1", "-l", "99", f]).toString().matchAll(/Page +\d+ size: +([\d.]+) x ([\d.]+)/g)].map(m => `${Math.round(m[1] / 72 * 25.4)}×${Math.round(m[2] / 72 * 25.4)}`);
for (const [format, sens, n, size] of [["poster2", "Paysage", 2, "210×297"], ["poster4", "Paysage", 4, "297×210"], ["poster8", "Portrait", 8, "297×210"]]) {
  await page.selectOption("[data-k=format]", format); await page.click(`[data-k=sens-${sens}]`, { force: true });
  assert.match(await page.textContent("#hint"), new RegExp(`Poster de ${n} feuilles A4`));
  const [d] = await Promise.all([page.waitForEvent("download"), page.click("#actions >> text=Télécharger le PDF")]), f = shots + d.suggestedFilename(); await d.saveAs(f);
  assert.match(f, new RegExp(`calendrier-2027-poster-${n}-feuilles\\.pdf$`)); assert.deepEqual(count(f), Array(n).fill(size));
  await page.pdf({ path: `${shots}poster-imprime-${n}.pdf`, preferCSSPageSize: true, printBackground: true }); assert.deepEqual(count(`${shots}poster-imprime-${n}.pdf`), Array(n).fill(size));
  if (n === 4) await page.screenshot({ path: `${shots}poster.png` });
}
assert.equal(await page.evaluate(() => document.querySelector("#sheets").childElementCount), 0);
}

// Thèmes : essayer, chercher, créer le sien, le retrouver, l'envoyer ; cases sans lignes ; explications
async function themes() {
const page = await open({ permissions: ["clipboard-read", "clipboard-write"] }, seed), state = () => stateOf(page), ink = () => page.$eval("#paper svg text", e => e.getAttribute("fill"));
await page.click("[data-k=scolaireB-info]"); assert.match(await page.textContent("#pop"), /Strasbourg.*Hiver/s); await page.screenshot({ path: `${shots}info.png` }); await page.click("#pop >> text=Fermer");
await page.click("[data-k=themes]"); await page.check("[data-k=theme-miami]"); assert.equal((await state()).palette, "miami"); assert.equal(await ink(), "#1D002E"); assert.ok(await page.isVisible(".gallery"));
// Aucun nom de thème coupé au milieu d'un mot
for (const width of [320, 360, 390, 820, 1024, 1440]) {
  await page.setViewportSize({ width, height: 900 });
  assert.deepEqual(await page.$$eval(".gallery .palettes label > span:last-child", all => all.filter(e => { const t = e.firstChild, r = document.createRange(); return [...t.data.matchAll(/[^ -]+/g)].some(m => { r.setStart(t, m.index); r.setEnd(t, m.index + m[0].length); return r.getClientRects().length > 1; }); }).map(e => e.textContent)), [], `noms coupés à ${width}`);
}
await page.waitForTimeout(150); await page.screenshot({ path: `${shots}themes.png` });
await page.fill(".gallery input[type=text]", "bresil"); assert.deepEqual(await page.$$eval(".gallery label:not([hidden])", e => e.filter(x => !x.closest("[hidden]")).map(x => x.dataset.name)), ["Brésil"]);
await page.fill(".gallery input[type=text]", "zzz"); assert.ok(await page.isVisible("text=Aucun thème à ce nom.")); await page.click(".jump >> text=Drapeaux"); await page.waitForTimeout(100);
assert.ok(await page.$$eval(".gallery img", e => e.filter(i => i.complete && i.getBoundingClientRect().top < innerHeight && i.getBoundingClientRect().top > 0).every(i => i.naturalWidth > 0))); await page.screenshot({ path: `${shots}themes-drapeaux.png` });
await page.check("[data-k=theme-fr]"); assert.match(await page.textContent("[data-k=theme-new]"), /à partir de « France »/); await page.click("[data-k=theme-new]");
await page.keyboard.type("Bleu nuit"); await page.fill("[data-k=well-paper]", "#101828"); await page.fill("[data-k=well-ink]", "#ffffff"); await page.fill("[data-k=well-2]", "#ff8800"); await page.fill("[data-k=well-s1]", "#ffcc00");
let s = await state(); assert.deepEqual([s.palette, s.theme.name, s.theme.paper, s.theme.colors[2], s.theme.stripe], ["perso", "Bleu nuit", "#101828", "#FF8800", ["#000091", "#FFCC00", "#E1000F"]]); assert.equal(await ink(), "#FFFFFF");
await page.screenshot({ path: `${shots}theme-creation.png` }); await page.click("#pop >> text=Terminé");
// Le thème reste rangé quand on en change, après un rechargement aussi
await page.check("[data-k=pal-douce]", { force: true }); await page.reload(); await page.waitForSelector("#paper svg"); await page.click("[data-k=themes]"); await page.check("[data-name='Bleu nuit'] input"); await page.click("#pop >> text=Terminé"); assert.equal((await state()).theme.paper, "#101828");
// Il voyage dans le lien et se range chez la personne qui le reçoit
await page.click("text=Copier le lien"); await page.waitForSelector("#toast:not([hidden])"); const link = await page.evaluate(() => navigator.clipboard.readText()), other = await newPage(); await other.goto(link); await other.waitForSelector("#paper svg"); await other.waitForFunction(() => !location.hash);
assert.deepEqual(await other.evaluate(() => JSON.parse(localStorage.getItem("annee-en-cases-themes")).map(t => t.name)), ["Bleu nuit"]); await other.close();
// Supprimer, puis annuler
await page.click("[data-k=theme-edit]"); await page.click("#pop >> text=Supprimer"); assert.equal((await state()).palette, "franche"); await page.click("#toast button"); assert.equal((await state()).theme.name, "Bleu nuit");
// Sans lignes : plus un trait dans la grille, dans les quatre dispositions ; bandeau au choix
await page.check("[data-k=cells-jointes]", { force: true });
for (const layout of ["colonnes", "lignes", "mois", "semaines"]) { await page.check(`[data-k=layout-${layout}]`, { force: true }); assert.equal(await page.$$eval("#paper svg > line", e => e.filter(l => l.getAttribute("x1") === l.getAttribute("x2") || l.getAttribute("y1") === l.getAttribute("y2")).length), 0, layout); await page.screenshot({ path: `${shots}sans-lignes-${layout}.png` }); }
const count = () => page.$$eval("#paper svg > rect", e => e.filter(x => x.getAttribute("fill") === "#FFCC00").length), before = await count(); assert.ok(before > 0); await page.uncheck("[data-k=ribbon]"); assert.equal(await count(), 0); await page.check("[data-k=ribbon]");
const [d] = await Promise.all([page.waitForEvent("download"), page.click("#actions >> text=Télécharger le PDF")]); await d.saveAs(`${shots}theme.pdf`); execFileSync("pdftoppm", ["-r", "90", "-png", `${shots}theme.pdf`, `${shots}theme-pdf`]);
}

// Tablette : la feuille est fixe, le doigt choisit plusieurs jours d'un geste
async function tablette() {
const page = await open({ viewport: { width: 1180, height: 820 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }, seed);
const a = await pointOf(page, "2027-06-07"), b = await pointOf(page, "2027-06-18"), cdp = await page.context().newCDPSession(page);
const touch = (type, p) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: p ? [p] : [] });
await touch("touchStart", a); for (let i = 1; i <= 5; i++) await touch("touchMove", { x: a.x + (b.x - a.x) * i / 5, y: a.y + (b.y - a.y) * i / 5 }); await touch("touchEnd");
await page.waitForSelector("#pop:not([hidden])"); assert.deepEqual(await page.$$eval("#pop [type=date]", e => e.map(x => x.value)), ["2027-06-07", "2027-06-18"]);
await page.screenshot({ path: `${shots}tablette.png` });
await page.setViewportSize({ width: 820, height: 1180 }); await page.tap("#pop >> text=Annuler"); await page.waitForTimeout(150); await page.screenshot({ path: `${shots}tablette-debout.png` });
assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 820);
}

async function telephone() {
const phone = await open({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }, seed);
await phone.screenshot({ path: `${shots}mobile.png` });
assert.equal(await phone.evaluate(() => document.documentElement.scrollWidth), 390);
await phone.tap("#paper"); await phone.waitForSelector("#pop:not([hidden])"); await phone.screenshot({ path: `${shots}mobile-ajout.png` });
await phone.tap("#pop >> text=Annuler"); await phone.tap("[data-k=add-c]"); await phone.selectOption("[data-k=format]", "poster4"); await phone.screenshot({ path: `${shots}mobile-entier.png`, fullPage: true });
await phone.selectOption("[data-k=format]", "A4"); await phone.tap("[data-k=themes]"); await phone.waitForSelector(".gallery"); await phone.tap("[data-name='Bi']"); await phone.waitForTimeout(200); await phone.screenshot({ path: `${shots}mobile-themes.png` });
const box = await phone.$eval("#paper", e => e.getBoundingClientRect().toJSON()), pop = await phone.$eval("#pop", e => e.getBoundingClientRect().toJSON()); assert.ok(box.top >= 0 && box.bottom <= pop.top + 2, `la feuille est cachée par les thèmes : ${box.bottom} > ${pop.top}`);
await phone.tap("[data-k=theme-new]"); await phone.screenshot({ path: `${shots}mobile-creation.png` }); await phone.tap("#pop >> text=Terminé"); await phone.tap("[data-k=scolaireA-info]"); await phone.screenshot({ path: `${shots}mobile-info.png` }); await phone.tap("#pop >> text=Fermer");
await phone.tap("[data-k=add-a]"); await phone.waitForSelector("#pop .steps"); await phone.screenshot({ path: `${shots}mobile-agenda.png` });
assert.equal(await phone.evaluate(() => document.documentElement.scrollWidth), 390);
await phone.keyboard.press("Escape");
// La barre du bas est fixe : un bouton coupé n'élargit pas la page, il faut le mesurer.
for (const width of [320, 360, 390]) { await phone.setViewportSize({ width, height: 740 }); assert.ok(await phone.$$eval(".actions .btn", (all, w) => all.every(b => b.getBoundingClientRect().right <= w - 8 && b.scrollWidth <= b.clientWidth), width), `barre coupée à ${width}`); }
}

const results = await Promise.allSettled([edition, sorties, conges, agenda, affiche, themes, tablette, telephone].map(async f => { const t = performance.now(); try { await f(); console.log(f.name, "réussi,", Math.round(performance.now() - t), "ms"); } catch (e) { console.log(f.name, "ÉCHEC", e.message.slice(0, 600), e.stack.match(/ui\.mjs:\d+/g)?.at(-1)); throw e; } }));

if (problems.length) { console.log(problems); results.push({ status: "rejected" }); }
await browser.close(); server.close();
process.exitCode = results.some(r => r.status === "rejected") ? 1 : 0;
