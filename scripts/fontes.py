"""Fabrique les fontes statiques de docs/fonts depuis Radio Canada variable (OFL).
Usage : python3 scripts/fontes.py RadioCanada[wdth,wght].ttf
Les chiffres tabulaires deviennent les chiffres par défaut : jsPDF n'applique pas les options OpenType."""
import sys
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.subset import Subsetter, Options

UNICODES = list(range(0x20, 0x7F)) + list(range(0xA0, 0x180)) + [0x2013, 0x2014, 0x2018, 0x2019, 0x201C, 0x201D, 0x2022, 0x2026, 0x202F, 0x20AC, 0x2192, 0x2212, 0xD7]
for name, wght, wdth in [("regular", 400, 100), ("bold", 700, 100), ("condensed", 500, 75)]:
    f = TTFont(sys.argv[1])
    f = instantiateVariableFont(f, {"wght": wght, "wdth": wdth})
    subst = {}
    for rec in f["GSUB"].table.FeatureList.FeatureRecord:
        if rec.FeatureTag == "tnum":
            for i in rec.Feature.LookupListIndex:
                for st in f["GSUB"].table.LookupList.Lookup[i].SubTable:
                    st = getattr(st, "ExtSubTable", st)
                    subst.update(getattr(st, "mapping", {}))
    for t in f["cmap"].tables:
        for d in range(0x30, 0x3A):
            if t.cmap.get(d) in subst:
                t.cmap[d] = subst[t.cmap[d]]
    o = Options(); o.layout_features = ["kern", "mark", "ccmp"]; o.hinting = False; o.name_IDs = ["*"]
    s = Subsetter(o); s.populate(unicodes=UNICODES); s.subset(f)
    f.save(f"docs/fonts/{name}.ttf")
    print(name, "tnum" if subst else "sans tnum", {f["hmtx"][f.getBestCmap()[d]][0] for d in range(0x30, 0x3A)})
