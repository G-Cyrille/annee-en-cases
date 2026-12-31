import { expect, test } from "bun:test";
import { clean, countWork, datesOf, day, defaults, fromIso, holidays, longDate, mothersDay, range, readYear, toIso, weekNumber, yearLabel } from "../docs/dates.js";

const today = day(2026, 11, 31);
const setup = (over = {}, layers = {}) => {
  const s = { ...defaults(today), ...over };
  s.layers = s.layers.map(l => ({ ...l, ...(layers[l.type] ?? {}) }));
  return s;
};
const marked = (s, id) => [...readYear(s).days].filter(([, m]) => m.some(k => k.layer.id === id)).map(([n]) => toIso(n)).sort();

test("fériés 2027, avec et sans Alsace-Moselle", () => {
  expect(holidays(2027, false).map(h => toIso(h[0]))).toEqual(["2027-01-01", "2027-03-29", "2027-05-01", "2027-05-06", "2027-05-08", "2027-05-17", "2027-07-14", "2027-08-15", "2027-11-01", "2027-11-11", "2027-12-25"]);
  const added = holidays(2027, true).filter(h => !holidays(2027, false).some(k => k[0] === h[0]));
  expect(added).toEqual([[fromIso("2027-03-26"), "Vendredi saint"], [fromIso("2027-12-26"), "Saint-Étienne"]]);
});

test("Pâques et fête des mères sur les années pièges", () => {
  expect(toIso(holidays(2038, false)[1][0])).toBe("2038-04-26");
  expect(toIso(holidays(2035, false)[1][0])).toBe("2035-03-26");
  expect(toIso(mothersDay(2027))).toBe("2027-05-30");
  expect(toIso(mothersDay(2026))).toBe("2026-05-31");
  expect(toIso(mothersDay(2023))).toBe("2023-06-04"); // le dernier dimanche de mai est la Pentecôte
});

test("numéros de semaine ISO aux bords d'année", () => {
  expect(["2026-12-31", "2027-01-03", "2027-01-04", "2024-12-30", "2028-01-01"].map(d => weekNumber(fromIso(d)))).toEqual([53, 53, 1, 1, 52]);
});

test("ponts : un jour ouvré seul entre deux jours de repos", () => {
  expect(marked(setup({}, { ponts: { on: true } }), "ponts")).toEqual(["2027-05-07", "2027-11-12"]);
});

test("ponts plus longs : chaque cran ajoute les siens, jamais une semaine ordinaire", () => {
  const list = (max: number, over = {}, alsace = true) => {
    const s = setup(over, { ponts: { on: true, max }, feries: { alsace } });
    return datesOf(s, s.layers.find(l => l.type === "ponts")).map(([a, b, name]) => `${toIso(a).slice(5)} ${toIso(b).slice(5)} ${parseInt(name)}`);
  };
  const one = ["05-07 05-07 4", "11-12 11-12 4"], two = [...one, "07-12 07-13 5", "07-15 07-16 5"], three = [...two, "05-03 05-05 6", "11-08 11-10 6"];
  expect(list(1)).toEqual(one);
  expect(list(2)).toEqual(two.sort());
  expect(list(3)).toEqual(three.sort());
  expect(list(4)).toEqual([...three, "03-22 03-25 10", "03-30 04-02 10", "05-18 05-21 9", "11-02 11-05 9"].sort());
  // Sans le Vendredi saint, la semaine d'avant Pâques redevient ordinaire.
  expect(list(4, {}, false)).not.toContain("03-22 03-25 10");
  // Un pont à cheval sur deux années n'est coloré que sur la feuille affichée.
  expect(marked(setup({ year: 2026, month: 11, count: 3 }, { ponts: { on: true, max: 4 } }), "ponts")).toEqual(["2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24", "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31"]);
});

test("ponts : un réglage absent ou faux revient à un jour", () => {
  const max = (v?: unknown) => clean({ v: 1, layers: [{ type: "ponts", on: true, max: v }] }, today).layers.find(l => l.type === "ponts").max;
  expect([max(), max(0), max(5), max("2"), max(3)]).toEqual([1, 1, 1, 1, 3]);
});

test("année glissante de septembre à août", () => {
  const s = setup({ year: 2026, month: 8 });
  const y = readYear(s);
  expect([toIso(y.start), toIso(y.end), yearLabel(s)]).toEqual(["2026-09-01", "2027-08-31", "2026-2027"]);
  expect(y.counts.get("feries")).toBe(13);
});

const zones = (...on) => { const s = setup(); for (const l of s.layers) if (l.type === "scolaire") l.on = on.includes(l.zone); return s; };
test("vacances scolaires d'une zone, puis des trois ensemble", () => {
  const b = marked(zones("B"), "scolaireB");
  expect(b).toContain("2027-02-20"); expect(b).not.toContain("2027-02-19"); expect(b).toContain("2027-03-07"); expect(b).not.toContain("2027-03-08");
  const labels = (s, d) => readYear(s).days.get(fromIso(d)).filter(m => m.layer.type === "scolaire").map(m => m.layer.zone + m.label);
  expect(labels(zones("B"), "2027-02-20")).toEqual(["BVacances d’hiver"]);
  expect(labels(zones("A", "B", "C"), "2027-02-20")).toEqual(["A", "BHiver zone B", "C"]);
  expect(labels(zones("A", "B", "C"), "2027-10-23")).toEqual(["AVacances de la Toussaint", "B", "C"]);
});

test("un ancien enregistrement garde sa zone et sa couleur", () => {
  const old = (zone, color) => clean({ v: 1, layers: [{ type: "scolaire", on: true, zone, color, style: "fond" }] }, today).layers.filter(l => l.type === "scolaire").map(l => [l.zone, l.on, l.color, l.style]);
  expect(old("B", 4)).toEqual([["A", false, 8, "bande"], ["B", true, 4, "fond"], ["C", false, 7, "bande"]]);
  expect(old("C", 4)[2]).toEqual(["C", true, 7, "fond"]);
  expect(old("C", "#112233")[2]).toEqual(["C", true, "#112233", "fond"]);
});

test("congés : seuls les jours travaillés et non fériés sont décomptés", () => {
  expect(countWork(fromIso("2027-08-02"), fromIso("2027-08-20"), true)).toBe(15);
  expect(countWork(fromIso("2027-12-24"), fromIso("2028-01-03"), true)).toBe(7); // Noël, Saint-Étienne et Jour de l’An tombent un week-end
  expect([true, false].map(alsace => countWork(fromIso("2027-03-22"), fromIso("2027-03-29"), alsace))).toEqual([4, 5]); // Vendredi saint
  const s = setup();
  s.layers.push({ id: "c", type: "perso", on: true, name: "Congés", color: 6, style: "fond", quota: 25, work: [0, 1, 3, 4], items: [{ a: "2027-08-02", b: "2027-08-20", name: "" }, { a: "2027-08-16", b: "2027-08-24", name: "" }] });
  expect(readYear(s).counts.get("c")).toBe(14); // deux périodes qui se chevauchent, sans les mercredis
});

test("répétition une semaine sur deux, sans rien avant son début", () => {
  const s = setup();
  s.layers.push({ id: "g", type: "repetition", on: true, name: "Garde", color: 6, style: "fond", days: [4, 5], every: 2, from: "2027-01-07" });
  expect(marked(s, "g").slice(0, 4)).toEqual(["2027-01-08", "2027-01-09", "2027-01-22", "2027-01-23"]);
});

test("période à cheval sur deux ans, répétée chaque année, nommée au début et à chaque mois", () => {
  const s = setup();
  s.layers.push({ id: "p", type: "perso", on: true, name: "Ski", color: 6, style: "fond", items: [{ a: "2020-12-30", b: "2021-01-02", name: "", yearly: true }] });
  expect(marked(s, "p")).toEqual(["2027-01-01", "2027-01-02", "2027-12-30", "2027-12-31"]);
  const label = d => readYear(s).days.get(fromIso(d)).find(m => m.layer.id === "p").label;
  expect([label("2027-01-01"), label("2027-01-02"), label("2027-12-30")]).toEqual(["Ski", "", "Ski"]);
});

test("une date passe devant un férié, un férié devant une période", () => {
  const s = setup();
  s.layers.push({ id: "p", type: "perso", on: true, name: "Congés", color: 6, style: "fond", items: [{ a: "2027-08-02", b: "2027-08-20", name: "" }, { a: "2027-07-14", b: "2027-07-14", name: "Bal" }] });
  const first = d => readYear(s).days.get(fromIso(d))[0].layer.id;
  expect([first("2027-08-15"), first("2027-08-08"), first("2027-07-14")]).toEqual(["feries", "p", "p"]);
});

test("un lien abîmé ou malveillant est ramené à un état valide", () => {
  expect(clean("x", today)).toEqual(defaults(today));
  const s = clean({ v: 1, year: 1e9, layout: "<b>", format: "libre", w: 1e9, h: -4, layers: [null, { type: "samedi", color: "url(x)" }, { type: "perso", name: 4, items: [{ a: "2027-02-31x" }, { a: "2027-03-04", b: "2027-03-01" }, null] }, { type: "repetition", days: [9, 2, 2], every: 0, from: "?" }] }, today);
  expect([s.year, s.layout, s.w, s.h, s.layers[0].color]).toEqual([2027, "colonnes", 1500, 80, 0]);
  expect(s.layers[8].items).toEqual([{ a: "2027-03-01", b: "2027-03-04", name: "", yearly: false }]);
  expect(s.layers[9]).toMatchObject({ days: [2], every: 1, from: "2027-01-01" });
  expect(clean(JSON.parse(JSON.stringify(s)), today)).toEqual(s);
});

test("dates écrites en français", () => {
  expect(longDate(fromIso("2027-08-01"))).toBe("dimanche 1er août 2027");
  expect(range(fromIso("2027-08-01"), fromIso("2027-08-20"))).toBe("1er → 20 août");
  expect(range(fromIso("2027-07-28"), fromIso("2027-08-01"))).toBe("28 juillet → 1er août");
});
