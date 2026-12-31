import { expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { clean, datesOf, day, defaults, explain, toIso } from "../docs/dates.js";
import { BASE, catalogue, cleanTheme, distance, ribbon, themeOf } from "../docs/themes.js";

const today = day(2026, 11, 31);

test("chaque thème a douze couleurs distinctes, lisibles sur son papier, et son drapeau existe", () => {
  const ids = catalogue().map(t => t.id); expect(new Set(ids).size).toBe(ids.length);
  for (const t of catalogue()) {
    expect([t.id, t.colors.length, t.colors.every(c => /^#[0-9A-F]{6}$/.test(c))]).toEqual([t.id, 12, true]);
    if (BASE.includes(t)) continue;
    const strong = [2, 4, 5, 6, 7, 8, 9, 10, 11].map(i => t.colors[i]);
    const least = Math.min(...strong.flatMap((a, i) => strong.slice(i + 1).map(b => distance(a, b))));
    expect([t.id, least >= 0.085, strong.every(c => distance(c, t.paper) > 0.12), distance(t.colors[0], t.colors[1]) > 0.05]).toEqual([t.id, true, true, true]);
    if (t.flag) expect([t.id, existsSync(new URL(`../docs/${t.flag}`, import.meta.url))]).toEqual([t.id, true]);
  }
});

test("le bandeau suit l'ordre du drapeau, quel que soit le nombre de mois", () => {
  const fr = catalogue().find(t => t.id === "fr");
  expect(ribbon(fr, 12)).toEqual([...Array(4).fill("#000091"), ...Array(4).fill("#FFFFFF"), ...Array(4).fill("#E1000F")]);
  expect(ribbon(fr, 3)).toEqual(["#000091", "#FFFFFF", "#E1000F"]);
  const miami = catalogue().find(t => t.id === "miami"), all = ribbon(miami, 12);
  expect([all[0], all[11], new Set(all).size]).toEqual(["#3D5FCD", "#FF954C", 12]);
});

test("un thème personnel voyage avec le calendrier ; un thème abîmé rend le thème de départ", () => {
  const { colors, stripe, paper, ink } = catalogue().find(t => t.id === "fierte-bi"), theme = { id: "t1", name: "À moi", colors, stripe, blend: false, paper, ink };
  const s = clean({ ...defaults(today), palette: "perso", theme }, today);
  expect(themeOf(s)).toEqual(theme); expect(clean(JSON.parse(JSON.stringify(s)), today)).toEqual(s);
  for (const bad of [undefined, { ...theme, colors: colors.slice(1) }, { ...theme, colors: colors.map(() => "red;x") }]) expect(clean({ ...defaults(today), palette: "perso", theme: bad }, today)).toEqual(defaults(today));
  expect(cleanTheme({ ...theme, id: "<b>", name: 4, ink: "x", stripe: ["#ffffff", 3] })).toMatchObject({ id: "recu", name: "", ink: "#1B2130", stripe: ["#FFFFFF"] });
  expect(clean({ ...defaults(today), palette: "inconnu" }, today).palette).toBe("franche");
});

test("les anciens calendriers gardent leur séparation et leur thème", () => {
  const old = o => clean({ v: 1, ...o }, today);
  expect([old({ spaced: true }).cells, old({ spaced: false }).cells, old({ cells: "jointes" }).cells, old({ palette: "douce" }).palette]).toEqual(["separees", "grille", "jointes", "douce"]);
});

test("explications : académies, dates de l'année affichée même quand la ligne est éteinte", () => {
  const s = defaults(today), layer = id => s.layers.find(l => l.id === id), list = id => datesOf(s, layer(id)).map(([a, b, name]) => `${toIso(a)} ${toIso(b)} ${name}`);
  expect(explain(layer("scolaireB"))[0]).toContain("Strasbourg"); expect(explain(layer("samedi"))).toBeNull();
  expect(list("scolaireC").slice(1, 4)).toEqual(["2027-02-06 2027-02-21 Hiver", "2027-04-03 2027-04-18 Printemps", "2027-05-06 2027-05-09 Pont de l’Ascension"]);
  expect(list("feries").length).toBe(13); expect(list("ponts").map(d => d.slice(0, 10))).toEqual(["2027-05-07", "2027-11-12"]);
});
