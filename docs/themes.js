// Les thèmes. Chacun donne deux couleurs principales et quelques autres ; les douze couleurs de la feuille en sont déduites.
// Ordre des douze : samedis, dimanches, fériés, ponts, zone B, fêtes, date 1, zone C, zone A, dates 2 à 4.

const WHITE = "#FFFFFF", INK = "#1B2130";

// --- Couleurs : OKLab, où une distance correspond à une différence visible ---------

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
const toHex = c => `#${c.map(v => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, "0")).join("")}`.toUpperCase();
const lab = hex => {
  const [r, g, b] = rgb(hex).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const [l, m, s] = [0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b, 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b, 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b].map(Math.cbrt);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
};
const fromLab = ([L, a, b]) => {
  const [l, m, s] = [L + 0.3963377774 * a + 0.2158037573 * b, L - 0.1055613458 * a - 0.0638541728 * b, L - 0.0894841775 * a - 1.291485548 * b].map(v => v ** 3);
  return toHex([4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map(v => v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055));
};
export const distance = (a, b) => { const p = lab(a), q = lab(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
export const mix = (a, b, k) => { const p = lab(a), q = lab(b); return fromLab(p.map((v, i) => v + (q[i] - v) * k)); };
/** Même teinte, à une clarté donnée et avec une part de sa vivacité. */
const tone = (hex, L, k = 1) => { const [, a, b] = lab(hex); return fromLab([L, a * k, b * k]); };

const FRANCHE = ["#DCE7F5", "#B3CBE9", "#E9505A", "#F08F96", "#F5BF2C", "#F08BB8", "#3FAF82", "#8A6FD8", "#2FA9C2", "#F0883A", "#A3B52F", "#9A6B4F"];

/** Complète un thème : ses propres couleurs d'abord, puis leurs nuances, puis celles du thème de départ, sans deux couleurs trop proches. */
function complete({ soft, strong, rest, paper }) {
  // Un jaune assombri vire au kaki : plus la couleur est claire, plus ses nuances de week-end le restent.
  const pale = Array.isArray(soft) ? 0 : Math.min(1, Math.max(0, (lab(soft)[0] - 0.7) / 0.16));
  const colors = Array(12), light = Array.isArray(soft) ? soft : [tone(soft, 0.935 + 0.035 * pale, 0.26 + 0.1 * pale), tone(soft, 0.845 + 0.075 * pale, 0.52 + 0.16 * pale)];
  [colors[0], colors[1]] = light; colors[2] = strong; colors[3] = mix(strong, paper, 0.45);
  const seen = c => distance(c, paper) > 0.13, own = [...rest, ...(Array.isArray(soft) ? [] : [soft])];
  const pool = [...own, ...own.map(c => tone(c, 0.72)), ...FRANCHE.slice(4), ...own.map(c => tone(c, 0.42)), tone(strong, 0.38), ...FRANCHE.slice(4).map(c => tone(c, 0.42))].filter(seen), order = [6, 4, 8, 7, 5, 9, 10, 11];
  for (const slot of order) {
    const taken = [2, ...order].map(i => colors[i]).filter(Boolean);
    const far = c => Math.min(1.6 * distance(c, colors[1]), ...taken.map(t => distance(c, t)));
    colors[slot] = pool.find(c => far(c) >= 0.12) ?? pool.find(c => far(c) >= 0.085) ?? pool.reduce((a, b) => far(b) > far(a) ? b : a);
  }
  return colors;
}

// --- Catalogue ----------------------------------------------------------------------

const hexes = s => s ? s.split(" ").map(c => `#${c.length === 3 ? [...c].map(x => x + x).join("") : c}`.toUpperCase()) : [];
/** identifiant, nom, couleur des week-ends (ou ses deux nuances), couleur des fériés, autres couleurs, bandeau des mois, options */
const make = ([id, name, soft, strong, rest = "", stripe = "", more = {}]) => {
  const s = hexes(soft), spec = { soft: s.length > 1 ? s : s[0], strong: hexes(strong)[0], rest: hexes(rest), paper: more.paper ?? WHITE };
  let colors;
  return { id, name, paper: spec.paper, ink: more.ink ?? INK, stripe: hexes(stripe), blend: more.blend === true, flag: more.flag, get colors() { return colors ??= complete(spec); } };
};
const plain = (id, name, colors) => ({ id, name, colors, paper: WHITE, ink: INK, stripe: [], blend: false });
const flags = (list, prefix = "") => list.map(([id, ...r]) => make([prefix + id, ...r, { flag: `drapeaux/${prefix}${id}.svg` }]));
const blend = { blend: true };

export const BASE = [
  plain("franche", "Franche", FRANCHE),
  plain("douce", "Douce", ["#EAEFF7", "#D3DEEF", "#F6B1B1", "#F4B9B4", "#FADF97", "#F6C9DD", "#BCE2CD", "#D3C8F0", "#B9E1E9", "#FBD0AB", "#DCE5A8", "#DDC9BB"]),
  plain("profonde", "Profonde", ["#DBE1EA", "#9DB0CB", "#A12B3F", "#C4707C", "#D39A1C", "#B5487F", "#1F6B52", "#4B3A8C", "#16687C", "#B65A1D", "#6B7A1E", "#5E4033"]),
  plain("grise", "Noir et blanc", ["#EDEDED", "#D3D3D3", "#4A4A4A", "#8F8F8F", "#969696", "#7D7D7D", "#2B2B2B", "#555555", "#C4C4C4", "#6E6E6E", "#B4B4B4", "#161616"]),
];

export const GROUPS = [
  ["Inspirés de 2026", [
    ["miami", "Miami néon", "FFE4E1 FFC0CF", "DB35BB", "FF954C 3D5FCD 8A3DC1 19B5B0 FD5C88 FFC94D 5B1A6E", "3D5FCD 8A3DC1 DB35BB FD5C88 FF954C", { blend: true, ink: "#1D002E" }],
    ["araignee", "Araignée", "2450A6", "D8202B", "16264F 5E93E0 8C1119 9AA5B8", "D8202B 1B3F91 D8202B 1B3F91"],
    ["odyssee", "L’Odyssée", "C79A5B", "9C3A1F", "0F5566 E0A73A 6B7F4F 35A0AA 5B3A29", "0F4C5C 2F9CA6 E0C48A B5651D", { blend: true, paper: "#FDFAF3", ink: "#1C2B33" }],
    ["vilain", "Super-vilain", "5F9C7A", "12703F", "B9903F 565E68 7A1F2B 2F4DA0 8CCB6B", "0B3B24 1F8A4C A9BDB1", blend],
    ["jouets", "Coffre à jouets", "4FA3E0", "D7263D", "F9C80E 6B3FA0 8BC53F 8B5A2B F08A24", "F9C80E D7263D 4FA3E0 8BC53F 6B3FA0"],
    ["plombier", "Plombier galactique", "5B78E0", "E52521", "FBD000 43B047 049CD8 6A4BC4 F48FB6", "E52521 FBD000 43B047 049CD8"],
    ["kpop", "K-pop", "B46BE0", "E0218A", "F7B733 22B8CF 5B2A9D 3F5BD9 FF86C4", "5B2A9D E0218A F7B733 22B8CF", { blend: true, ink: "#24103D" }],
    ["etrange", "Nuit étrange", "7C86A6", "D9141B", "232A55 C9A05B 3E7A7F 7D1A2A E8743B", "1B1F3B 5B1226 E0141B", { blend: true, ink: "#16131A" }],
    ["moonwalk", "Moonwalk", "A3A3AB", "B3121D", "C9A227 1F1F23 6E7280 3F6BB5 7A1730", "1A1A1D B3121D C9A227"],
    ["epee", "Épée de légende", "D0AE4C", "2E7D3B", "2A62C4 B3262A 6B4E9B 8A5A2B 4FB4C8", "2E9E4F B3262A 2A62C4", { paper: "#FEFCF5", ink: "#22301F" }],
    ["monstres", "Petits monstres", "4C84D2", "E3350D", "FFCB05 3FA65A 2A4B9B 7B4FA3 F29A3F", "FFCB05 3D7DCA E3350D FFCB05"],
    ["jungle", "Jungle tachetée", "F7D117", "1C1C1C", "E4572E 2F9E44 2B8CC4 8A5A2B F59E1B", "F7D117 1C1C1C F7D117 1C1C1C F7D117 1C1C1C"],
    ["banane", "Banane", "FCE029", "1F5FA8", "3A3A3C 8E8E93 D0342C 7B3FA0 5FB0E5 F2A100", "FCE029 FCE029 1F5FA8"],
    ["desert", "Désert", "D9A566", "B5451B", "1F6FB2 7A4B2A E38B2C 4B4A54 8C9A6B", "F0C98B D9822B 7A2E12", { blend: true, paper: "#FEF9F1", ink: "#2E2118" }],
    ["neige", "Sports d’hiver", "5FB3E6", "EE334E", "FCB131 00A651 0081C8 1A1A1A 6F4BA0", "0081C8 FCB131 1A1A1A 00A651 EE334E"],
    ["turquoise", "Eau turquoise", "85CED1", "EE6A5B", "1F7A80 F7C873 7D6FB3 3E9E6E E3A0B9", "CDECEC 85CED1 2C8C92", blend],
  ].map(make)],
  ["Fiertés", flags([
    ["arcenciel", "Arc-en-ciel", "004CFF", "E40303", "FF8C00 008026 732982 FFED00 004CFF", "E40303 FF8C00 FFED00 008026 004CFF 732982"],
    ["progres", "Progrès", "5BCEFA", "E40303", "F5A9B8 784F17 008026 FF8C00 732982 004CFF FFED00", "FFF F5A9B8 5BCEFA 784F17 1A1A1A E40303 FF8C00 FFED00 008026 004CFF 732982"],
    ["bi", "Bi", "9B4F96", "D60270", "0038A8 9B4F96", "D60270 D60270 9B4F96 0038A8 0038A8"],
    ["trans", "Trans", "5BCEFA", "F5A9B8", "2B9FD0 D45D7D 5BCEFA", "5BCEFA F5A9B8 FFF F5A9B8 5BCEFA"],
    ["pan", "Pan", "21B1FF", "FF218C", "FFD800 21B1FF", "FF218C FFD800 21B1FF"],
    ["lesbienne", "Lesbienne", "D162A4", "D52D00", "A30262 FF9A56 B55690 EF7627", "D52D00 EF7627 FF9A56 FFF D162A4 B55690 A30262"],
    ["gay", "Gay", "7BADE2", "078D70", "5049CC 26CEAA 3D1A78 98E8C1", "078D70 26CEAA 98E8C1 FFF 7BADE2 5049CC 3D1A78"],
    ["nonbinaire", "Non-binaire", "FCF434", "9C59D1", "F0E000 2C2C2C", "FCF434 FFF 9C59D1 2C2C2C"],
    ["asexuel", "Asexuel", "A3A3A3", "800080", "B87AC0 2C2C2C A3A3A3", "1A1A1A A3A3A3 FFF 800080"],
    ["aromantique", "Aromantique", "A7D379", "3DA542", "A7D379 2C2C2C A9A9A9", "3DA542 A7D379 FFF A9A9A9 1A1A1A"],
    ["genderfluid", "Genderfluid", "FF76A4", "C011D7", "2F3CBE FF76A4 2C2C2C", "FF76A4 FFF C011D7 1A1A1A 2F3CBE"],
    ["genderqueer", "Genderqueer", "B57EDC", "4A8123", "B57EDC 7A3FB0", "B57EDC FFF 4A8123"],
    ["agenre", "Agenre", "B9B9B9", "2C2C2C", "8FCB5A B9B9B9", "1A1A1A B9B9B9 FFF B8F483 FFF B9B9B9 1A1A1A"],
    ["intersexe", "Intersexe", "FFD800", "7902AA", "E5B800 C58BE0", "FFD800 FFD800 7902AA FFD800 FFD800"],
  ], "fierte-")],
  ["Drapeaux", [...flags([
    ["fr", "France", "000091", "E1000F", "000091", "000091 FFF E1000F"],
    ["be", "Belgique", "FFD90C", "F31830", "FFD90C 1F1F1F", "1A1A1A FFD90C F31830"],
    ["ch", "Suisse", "DA1A12", "DA1A12", "5C6470 8A1A12", "DA1A12 FFF DA1A12"],
    ["lu", "Luxembourg", "00A1DE", "ED2939", "00A1DE", "ED2939 FFF 00A1DE"],
    ["de", "Allemagne", "FFCC00", "DD0000", "FFCC00 1F1F1F", "1A1A1A DD0000 FFCC00"],
    ["it", "Italie", "009246", "CE2B37", "009246", "009246 FFF CE2B37"],
    ["es", "Espagne", "F1BF00", "AA151B", "F1BF00 C8641A", "AA151B F1BF00 F1BF00 AA151B"],
    ["pt", "Portugal", "006600", "D8120F", "006600 FFD500 003399", "006600 006600 D8120F D8120F D8120F"],
    ["gb", "Royaume-Uni", "012169", "C8102E", "012169", "012169 FFF C8102E FFF 012169"],
    ["ie", "Irlande", "009A49", "FF7900", "009A49", "009A49 FFF FF7900"],
    ["nl", "Pays-Bas", "21468B", "AE1C28", "FF7F00 21468B", "AE1C28 FFF 21468B"],
    ["at", "Autriche", "C8102E", "C8102E", "5C6470", "C8102E FFF C8102E"],
    ["pl", "Pologne", "DC143C", "DC143C", "5C6470", "FFF DC143C"],
    ["cz", "Tchéquie", "11457E", "D7141A", "11457E", "FFF 11457E D7141A"],
    ["hu", "Hongrie", "388D00", "D43516", "388D00", "D43516 FFF 388D00"],
    ["ro", "Roumanie", "00319C", "DE2110", "FFDE00 00319C", "00319C FFDE00 DE2110"],
    ["ua", "Ukraine", "FFD500", "0057B8", "FFD500", "0057B8 FFD500"],
    ["gr", "Grèce", "0D5EAF", "0D5EAF", "5BA3E0", "0D5EAF FFF 0D5EAF FFF 0D5EAF FFF 0D5EAF FFF 0D5EAF"],
    ["dk", "Danemark", "C8102E", "C8102E", "5C6470", "C8102E FFF C8102E C8102E"],
    ["se", "Suède", "FECB00", "005293", "FECB00", "005293 FECB00 005293 005293"],
    ["no", "Norvège", "002664", "ED2939", "002664", "ED2939 FFF 002664 FFF ED2939 ED2939"],
    ["fi", "Finlande", "002F6C", "002F6C", "6F97CC", "FFF 002F6C FFF FFF"],
    ["is", "Islande", "003897", "D72828", "003897", "003897 FFF D72828 FFF 003897 003897"],
    ["eu", "Europe", "FFCC00", "003399", "FFCC00", "003399 003399 FFCC00 003399 003399"],
    ["us", "États-Unis", "192F5D", "BD3D44", "192F5D", "192F5D 192F5D BD3D44 FFF BD3D44 FFF BD3D44"],
    ["ca", "Canada", "D52B1E", "D52B1E", "5C6470", "D52B1E FFF FFF D52B1E"],
    ["br", "Brésil", "F8E509", "229E45", "2B49A3 F8E509", "229E45 F8E509 2B49A3 F8E509 229E45"],
    ["ar", "Argentine", "74ACDF", "F6B40E", "74ACDF 85340A", "74ACDF FFF 74ACDF"],
    ["co", "Colombie", "FFDE00", "DA0010", "00148E FFDE00", "FFDE00 FFDE00 00148E DA0010"],
    ["cl", "Chili", "0039A6", "D52B1E", "0039A6", "0039A6 FFF D52B1E"],
    ["pe", "Pérou", "D91023", "D91023", "5C6470", "D91023 FFF D91023"],
    ["ma", "Maroc", "006233", "C1272D", "006233", "C1272D C1272D 006233 C1272D C1272D"],
    ["dz", "Algérie", "006233", "D21034", "006233", "006233 D21034 FFF"],
    ["tn", "Tunisie", "E70013", "E70013", "5C6470", "E70013 FFF E70013"],
    ["sn", "Sénégal", "0B7226", "BC0000", "FFD900 0B7226", "0B7226 FFD900 BC0000"],
    ["ci", "Côte d’Ivoire", "FF9A00", "009E60", "FF9A00", "FF9A00 FFF 009E60"],
    ["cm", "Cameroun", "FCD116", "CE1126", "007A5E FCD116", "007A5E CE1126 FCD116"],
    ["ml", "Mali", "FFDE00", "CE1126", "009A00 FFDE00", "009A00 FFDE00 CE1126"],
    ["mg", "Madagascar", "007E3A", "FC3D32", "007E3A", "FFF FC3D32 007E3A"],
    ["cd", "Congo (RDC)", "007FFF", "CE1021", "F7D618 007FFF", "007FFF F7D618 CE1021 F7D618 007FFF"],
    ["za", "Afrique du Sud", "007847", "E1392D", "FFB915 000C8A 1F1F1F 007847", "E1392D FFF 007847 FFB915 1A1A1A 007847 FFF 000C8A"],
    ["lb", "Liban", "00A850", "EE161F", "00A850", "EE161F FFF 00A850 FFF EE161F"],
    ["tr", "Turquie", "E30A17", "E30A17", "5C6470", "E30A17 E30A17 FFF E30A17"],
    ["am", "Arménie", "0033A0", "D90012", "F2A800 0033A0", "D90012 0033A0 F2A800"],
    ["in", "Inde", "FF9933", "128807", "000088 FF9933", "FF9933 FFF 128807"],
    ["cn", "Chine", "FFDE00", "EE1C25", "FFDE00", "EE1C25 FFDE00 EE1C25 EE1C25"],
    ["jp", "Japon", "BC002D", "BC002D", "5C6470", "FFF BC002D FFF"],
    ["kr", "Corée du Sud", "0047A0", "CD2E3A", "0047A0 1F1F1F", "CD2E3A 0047A0"],
    ["vn", "Vietnam", "FFDE00", "DA251D", "FFDE00", "DA251D FFDE00 DA251D"],
    ["au", "Australie", "00008B", "D8101E", "00008B", "00008B D8101E 00008B 00008B"],
  ]), ...flags([
    ["alsace", "Alsace", "D8232A", "D8232A", "6B8E3D C9A227 7A4A2E", "D8232A FFF"],
    ["bretagne", "Bretagne", "8E8E93", "1F1F1F", "8E8E93 2F7FB5", "1A1A1A FFF 1A1A1A FFF 1A1A1A FFF"],
    ["paysbasque", "Pays basque", "009B48", "D52B1E", "009B48", "D52B1E FFF 009B48 FFF D52B1E"],
    ["savoie", "Savoie", "CE1126", "CE1126", "5C6470 3E7FA8", "CE1126 FFF CE1126"],
  ], "region-")]],
  ["Ambiances", [
    ["nuit", "Nuit", "222B42 35415F", "FF6B6B", "FFD166 7BDFF2 B497FF 5FD39A FF9ECF FFA552 5B8DEF", "", { paper: "#141A29", ink: "#EDF1F8" }],
    ["creme", "Papier crème", "C8A27A", "B5533C", "6E8B74 D9A441 4F6D7A 8E5B6E A3A05A", "", { paper: "#FBF5E9", ink: "#3B2F26" }],
    ["printemps", "Printemps", "9BCF8E", "E86A92", "F7CF5A 4FA695 B79AE0 FF9E7A 4F8F4B", "9BCF8E F7CF5A F4A3BC", blend],
    ["mer", "Bord de mer", "4FB7D6", "F25F4C", "F6C65B 1B6E8C 2FB5A0 F49AA5 8E6FB5", "F6C65B FBE3B2 4FB7D6 1B6E8C", blend],
    ["automne", "Automne", "D98E3F", "A63A1E", "E0B13C 6B7F3A 7A4A2E D9742B 4E6B6A", "E0B13C C8692B 7A2B1E", blend],
    ["montagne", "Montagne", "7FA7C9", "C4583A", "2F5D50 E3B04B 4C6A92 8AA67C 7C6A8A", "2F5D50 7FA7C9 DCE8F2", blend],
    ["foret", "Forêt", "8DB48E", "2F6B3F", "D9A441 8A5A3C A8C256 B5533C 4E7C8C", "1F4A2C 5E9455 C7D7A0", blend],
    ["lavande", "Lavande", "A793D6", "6C4AB6", "7FA37C E9C46A D77FA1 4F6F52 9AB7E0", "E4DBF7 A793D6 6C4AB6", blend],
    ["cerisiers", "Cerisiers", "F4A9C0", "D64575", "7FA86B 6B4E57 F5C77E 7FB0D6 A35C9E", "FBD9E3 F08CAE C23B6B", blend],
    ["vignes", "Vignes d’Alsace", "C9B458", "7B1E3A", "6B8E3D D9A441 4A5D3A B5651D 7C99AD", "6B8E3D D9B84A 7B1E3A", blend],
    ["noel", "Noël", "2F7D4F", "C1272D", "D4A937 17452C 7FB3C8 8C5A3C", "C1272D FFF 2F7D4F FFF C1272D FFF 2F7D4F FFF"],
    ["halloween", "Halloween", "F08A24", "2A2233", "F08A24 6B2FA0 8BC34A D4381F", "F08A24 2A2233 6B2FA0 F08A24 2A2233 6B2FA0"],
    ["annees70", "Années 70", "E3A857", "C4461F", "7A4A2A 2F6F73 E0892B 5E7A3C E9C46A", "7A4A2A C4461F E0892B E9C46A 5E7A3C", { paper: "#FDF8EC", ink: "#3A2618" }],
    ["annees80", "Années 80", "8A5CF0", "FF2E93", "00C2D6 FFB000 3A1C8C FF7A45 B14AED", "2B1B6B FF2E93 FFB000", { blend: true, ink: "#1E1140" }],
    ["bonbon", "Bonbon", "FF9CC8", "FF4F8B", "4CC9F0 FFD23F 9B5DE5 06C795 FF8C42", "FF4F8B FFD23F 06C795 4CC9F0 9B5DE5"],
    ["cafe", "Café", "B08968", "6F4518", "D4A373 8A9A5B B5533C 3E2A1C 6E8CA0", "E6CCB2 B08968 5A3515", { blend: true, ink: "#2B1D12" }],
    ["contraste", "Daltonisme", "56B4E9", "D55E00", "F0C800 0072B2 009E73 CC79A7 E69F00 1F1F1F", ""],
  ].map(make)],
];

const ALL = new Map([...BASE, ...GROUPS.flatMap(([, list]) => list)].map(t => [t.id, t]));
export const themeExists = id => ALL.has(id);
export const catalogue = () => [...ALL.values()];
/** Thème de la feuille : du catalogue, ou créé par la personne et rangé dans le calendrier lui-même. */
export const themeOf = state => state.palette === "perso" ? state.theme : ALL.get(state.palette);

const HEX = /^#[0-9a-f]{6}$/i;
/** Relit un thème venu d'un lien ou d'un ancien enregistrement ; null s'il n'est pas utilisable. */
export function cleanTheme(raw) {
  if (!raw || !Array.isArray(raw.colors) || raw.colors.length !== 12 || !raw.colors.every(c => HEX.test(c))) return null;
  const hex = (v, or) => HEX.test(v) ? v.toUpperCase() : or;
  return {
    id: /^[\w-]{1,24}$/.test(raw.id) ? raw.id : "recu", name: typeof raw.name === "string" ? raw.name.slice(0, 40) : "", colors: raw.colors.map(c => c.toUpperCase()),
    paper: hex(raw.paper, WHITE), ink: hex(raw.ink, INK), stripe: (Array.isArray(raw.stripe) ? raw.stripe : []).filter(c => HEX.test(c)).slice(0, 12).map(c => c.toUpperCase()), blend: raw.blend === true,
  };
}

/** Couleurs du bandeau, une par mois : aplats dans l'ordre du drapeau, ou dégradé. */
export function ribbon({ stripe, blend }, n) {
  if (!stripe.length) return [];
  return Array.from({ length: n }, (_, i) => {
    if (!blend || stripe.length < 2) return stripe[Math.floor(i * stripe.length / n)];
    const at = n > 1 ? i * (stripe.length - 1) / (n - 1) : 0, k = Math.min(stripe.length - 2, Math.floor(at));
    return mix(stripe[k], stripe[k + 1], at - k);
  });
}
