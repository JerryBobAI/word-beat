import json, re, sys, os, glob

BASE = "/Users/baoxiehao/Workspace/Creation/word-beat/tools/l1-wordlist/batches"
PARTS = sorted(glob.glob(os.path.join(BASE, "parts", "b5-p*.json")))
OUT = os.path.join(BASE, "batch-5.json")

FIX = {",": "，", ".": "。", "?": "？", "!": "！",
       ":": "：", ";": "；", "(": "（", ")": "）"}

def fix_zh(s):
    return "".join(FIX.get(ch, ch) for ch in s)

with open(os.path.join(BASE, "slice-5.txt"), encoding="utf-8") as f:
    expected = [line.strip().split("|")[0] for line in f if line.strip()]

entries = []
fixed = 0
for p in PARTS:
    with open(p, encoding="utf-8") as f:
        part = json.load(f)
    for e in part:
        raw = json.dumps(e, ensure_ascii=False)
        e["zh"] = fix_zh(e["zh"])
        for s in e["sents"]:
            s["zh"] = fix_zh(s["zh"])
            s["cz"] = [[fix_zh(fr), ix] for fr, ix in s["cz"]]
        if json.dumps(e, ensure_ascii=False) != raw:
            fixed += 1
    entries.extend(part)

errors = []
def err(msg):
    errors.append(msg)

if len(entries) != 50:
    err(f"count={len(entries)} != 50")
for i, (e, w) in enumerate(zip(entries, expected)):
    if e.get("word") != w:
        err(f"[{i}] word={e.get('word')} expected {w}")

HALF = re.compile(r"[,.\?!;:()]")
CJK = re.compile(r"[一-鿿]")

def stem(tok):
    tok = tok.lower()
    if tok.endswith("'s"):
        tok = tok[:-2]
    if tok.endswith("ies") and len(tok) > 4:
        return tok[:-3] + "y"
    for suf in ("es", "ed", "ing", "s"):
        if tok.endswith(suf) and len(tok) - len(suf) >= 3:
            return tok[:-len(suf)]
    return tok

def token_stems(t):
    return [stem(re.sub(r"[^\w']", "", tok)) for tok in t.split(" ")]

openers = {}
for i, e in enumerate(entries):
    w = e["word"]
    tag = f"[{i}:{w}]"
    zh = e["zh"]
    if len(zh) > 6:
        err(f"{tag} zh too long: {zh}")
    if re.search(r"[A-Za-z0-9]", zh):
        err(f"{tag} zh has ASCII: {zh}")
    if not CJK.search(zh):
        err(f"{tag} zh no CJK: {zh}")
    if HALF.search(zh):
        err(f"{tag} zh half-width punct: {zh}")
    syl = e["syllables"]
    if "".join(s.strip().lower() for s in syl) != w:
        err(f"{tag} syllable join {syl} != {w}")
    tones = e["tones"]
    if len(tones) != len(syl):
        err(f"{tag} tones len != syl len")
    for tv in tones:
        if not (1 <= tv <= 5):
            err(f"{tag} tone out of range: {tv}")
    if e.get("lv") != 1:
        err(f"{tag} lv != 1")
    sents = e["sents"]
    if [s["g"] for s in sents] != [1, 2, 3]:
        err(f"{tag} g sequence wrong")
    starts = []
    for s in sents:
        t, z, g = s["t"], s["zh"], s["g"]
        toks = t.split(" ")
        n = len(toks)
        lo, hi = {1: (4, 6), 2: (6, 9), 3: (10, 14)}[g]
        if not (lo <= n <= hi):
            err(f"{tag} g{g} token count {n}")
        if re.search(r"[一-鿿]", t):
            err(f"{tag} g{g} t has CJK")
        if HALF.search(z):
            err(f"{tag} g{g} zh half-width punct: {z}")
        if not re.search(r"[。！？]$", z):
            err(f"{tag} g{g} zh ending: {z}")
        starts.append(t.split(" ")[0])
        frags = [c[0] for c in s["cz"]]
        pos = 0
        ok = True
        for fr in frags:
            idx = z.find(fr, pos)
            if idx < 0:
                ok = False
                err(f"{tag} g{g} cz fragment out of order: {fr}")
            else:
                pos = idx + len(fr)
        if not ok:
            continue
        zh_s = re.sub(r"[，。！？、；：]", "", z)
        if "".join(frags) != zh_s:
            err(f"{tag} g{g} cz frags {''.join(frags)!r} != zh {zh_s!r}")
        for fr, ix in s["cz"]:
            if not (0 <= ix < n):
                err(f"{tag} g{g} cz index {ix} out of 0..{n-1}")
        stems = token_stems(t)
        wstem = stem(w)
        hit = any(stems[ix] == wstem or stems[ix].startswith(wstem)
                  or wstem.startswith(stems[ix]) for fr, ix in s["cz"] if ix < n)
        if not hit:
            err(f"{tag} g{g} no cz pair maps to target token (stems={stems})")
    key = " ".join(x.lower() for x in starts)
    if key in ("i we the", "the the the", "i i the", "we we the"):
        err(f"{tag} opener homogeneity: {starts}")
    openers[w] = starts

if errors:
    print(f"FAIL: {len(errors)} problems")
    for e in errors:
        print(" -", e)
    sys.exit(1)

with open(OUT, "w", encoding="utf-8") as f:
    json.dump(entries, f, ensure_ascii=False, indent=2)
    f.write("\n")

long_syl = [(e["word"], len(e["syllables"])) for e in entries if len(e["syllables"]) > 4]
mx = max(len(e["syllables"]) for e in entries)
print(f"OK: 50 entries written to {OUT} (normalized {fixed} entries)")
print("long words (>4 syllables):", long_syl if long_syl else "none")
print("max syllables:", mx)
