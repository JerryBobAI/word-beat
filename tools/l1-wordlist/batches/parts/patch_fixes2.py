import io, os

BASE = "/Users/baoxiehao/Workspace/Creation/word-beat/tools/l1-wordlist/batches/parts"

FIXES = [
    ("part2.json", '"星期五", 5', '"星期五", 6'),
    ("part3.json", '"星期六", 4', '"星期六", 5'),
    ("part3.json", '"星期六上午", 5', '"星期六上午", 6'),
    ("part3.json", '"上个星期六", 0', '"上个星期六", 1'),
    ("part3.json", '"星期日", 2', '"星期日", 3'),
    ("part3.json", '"每个星期日", 5', '"每个星期日", 6'),
    ("part3.json", '"出来玩吧", 1', '"出来玩吧", 3'),
    ("part3.json", '"我们在外面打羽毛球", 3', '"我们在外面打羽毛球", 4'),
    ("part3.json", '"在公园里", 7', '"在公园里", 8'),
    ("part3.json", '"小公园", 1', '"小公园", 2'),
    ("part4.json", '"几乎每一天都有阳光", 4', '"几乎每一天都有阳光", 5'),
    ("part4.json", '"做水果沙拉", 2', '"做水果沙拉", 4'),
]

applied = 0
for fname, old, new in FIXES:
    path = os.path.join(BASE, fname)
    with io.open(path, encoding="utf-8") as f:
        text = f.read()
    n = text.count(old)
    if n != 1:
        print(f"SKIP {fname}: {old!r} count={n}")
        continue
    with io.open(path, "w", encoding="utf-8") as f:
        f.write(text.replace(old, new))
    applied += 1

print(f"applied {applied}/{len(FIXES)} fixes")
