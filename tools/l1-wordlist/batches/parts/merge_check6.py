import json, re, sys, os

BASE = "/Users/baoxiehao/Workspace/Creation/word-beat/tools/l1-wordlist/batches"
PARTS = [os.path.join(BASE, "parts", f"b6-p{i}.json") for i in range(1, 7)]
OUT = os.path.join(BASE, "batch-6.json")

with open(os.path.join(BASE, "slice-6.txt"), encoding="utf-8") as f:
    expected = [line.strip().split("|")[0] for line in f if line.strip()]

entries = []
for p in PARTS:
    with open(p, encoding="utf-8") as f:
        entries.extend(json.load(f))

errors = []
def err(msg):
    errors.append(msg)

# 1. count + order
if len(entries) != 50:
    err(f"count={len(entries)} != 50")
if len(expected) != 50:
    err(f"slice count={len(expected)}")
for i, (e, w) in enumerate(zip(entries, expected)):
    if e.get("word") != w:
        err(f"[{i}] word={e.get('word')} expected {w}")

HALF_PUNCT = re.compile(r"[,.\?!;:][^\x00-\x7f]|[^\x00-\x7f][,.\?!;:]|[,.\?!;:]$")

def stem(tok):
    tok = tok.lower()
    for suf in ("'s",):
        if tok.endswith(suf):
            tok = tok[:-2]
    for suf in ("ies",):
        if tok.endswith(suf) and len(tok) > 4:
            return tok[:-3] + "y"
    for suf in ("es", "ed", "ing", "s"):
        if tok.endswith(suf) and len(tok) - len(suf) >= 3:
            return tok[: -len(suf)]
    return tok

def token_stems(t):
    return [stem(re.sub(r"[^\w']", "", tok)) for tok in t.split(" ")]

for i, e in enumerate(entries):
    w = e["word"]
    tag = f"[{i}:{w}]"
    zh = e["zh"]
    if len(zh) > 6:
        err(f"{tag} zh too long: {zh}")
    if re.search(r"[A-Za-z]", zh):
        err(f"{tag} zh has ASCII: {zh}")
    if HALF_PUNCT.search(zh):
        err(f"{tag} zh half-width punct: {zh}")
    syl = e["syllables"]
    if "".join(s.strip().lower() for s in syl) != w:
        err(f"{tag} syllable join {''.join(syl)} != {w}")
    tones = e["tones"]
    if len(tones) != len(syl):
        err(f"{tag} tones len {len(tones)} != syl len {len(syl)}")
    for tv in tones:
        if not (1 <= tv <= 5):
            err(f"{tag} tone out of range: {tv}")
    if e.get("lv") != 1:
        err(f"{tag} lv != 1")
    sents = e["sents"]
    if len(sents) != 3:
        err(f"{tag} sents count {len(sents)}")
    gs = [s["g"] for s in sents]
    if gs != [1, 2, 3]:
        err(f"{tag} g sequence {gs}")
    for s in sents:
        t, z, g = s["t"], s["zh"], s["g"]
        toks = t.split(" ")
        n = len(toks)
        limits = {1: (4, 6), 2: (6, 9), 3: (10, 14)}
        lo, hi = limits[g]
        if not (lo <= n <= hi):
            err(f"{tag} g{g} token count {n}")
        if re.search(r"[一-鿿]", t):
            err(f"{tag} g{g} t has CJK")
        if HALF_PUNCT.search(z):
            err(f"{tag} g{g} zh half-width punct: {z}")
        if not re.search(r"[。！？]$", z):
            err(f"{tag} g{g} zh ending: {z}")
        cz = s["cz"]
        frags = [c[0] for c in cz]
        joined = "".join(frags)
        pos = 0
        ok_order = True
        for fr in frags:
            idx = z.find(fr, pos)
            if idx < 0:
                ok_order = False
                err(f"{tag} g{g} cz fragment not in order: {fr}")
            else:
                pos = idx + len(fr)
        if not ok_order:
            continue
        zh_stripped = re.sub(r"[，。！？、；：]", "", z)
        joined_stripped = re.sub(r"[，。！？、；：]", "", joined)
        if joined_stripped != zh_stripped:
            err(f"{tag} g{g} cz frags {joined_stripped!r} != zh {zh_stripped!r}")
        for fr, ix in cz:
            if not (0 <= ix < n):
                err(f"{tag} g{g} cz index {ix} out of 0..{n-1}")
        stems = token_stems(t)
        wstem = stem(w)
        hit = False
        for fr, ix in cz:
            ts = stems[ix] if ix < n else ""
            if ts == wstem or ts.startswith(wstem) or wstem.startswith(ts):
                hit = True
                break
        if not hit:
            err(f"{tag} g{g} no cz pair maps to target token (stems={stems})")

if errors:
    print(f"FAIL: {len(errors)} problems")
    for e in errors:
        print(" -", e)
    sys.exit(1)

with open(OUT, "w", encoding="utf-8") as f:
    json.dump(entries, f, ensure_ascii=False, indent=2)
    f.write("\n")

# report
# cz gap stats: pairs whose token is NOT the target (informational)
gaps = 0
for i, e in enumerate(entries):
    wstem = stem(e["word"])
    for s in e["sents"]:
        stems = token_stems(s["t"])
        for fr, ix in s["cz"]:
            ts = stems[ix] if ix < len(stems) else ""
            if not (ts == wstem or ts.startswith(wstem) or wstem.startswith(ts)):
                gaps += 1
long_syl = [(e["word"], len(e["syllables"])) for e in entries if len(e["syllables"]) > 4]
print(f"OK: 50 entries written to {OUT}")
print(f"cz pairs total={sum(len(s['cz']) for e in entries for s in e['sents'])}, non-target-mapped={gaps}")
print("long words (>4 syllables):", long_syl if long_syl else "none")
print("max syllables:", max(len(e["syllables"]) for e in entries))
