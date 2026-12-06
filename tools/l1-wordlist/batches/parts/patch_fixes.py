import io, os

BASE = "/Users/baoxiehao/Workspace/Creation/word-beat/tools/l1-wordlist/batches/parts"

# (file, old, new): 目标词所在 cz 块改映射到目标词 token 序号
FIXES = [
    ("part1.json", '"我们的学校", 2', '"我们的学校", 0'),
    ("part2.json", '"我们应该每天说英语", 5', '"我们应该每天说英语", 6'),
    ("part2.json", '"星期一上午", 5', '"星期一上午", 6'),
    ("part2.json", '"每个星期二都游泳", 2', '"每个星期二都游泳", 3'),
    ("part2.json", '"在星期二下午", 4', '"在星期二下午", 5'),
    ("part2.json", '"上个星期二", 0', '"上个星期二", 1'),
    ("part2.json", '"星期三", 4', '"星期三", 5'),
    ("part2.json", '"每个星期四来看我们", 4', '"每个星期四来看我们", 5'),
    ("part2.json", '"星期四", 6', '"星期四", 7'),
    ("part3.json", '"我们都觉得疲倦", 4', '"我们都觉得疲倦", 7'),
    ("part3.json", '"让每个人都很疲倦", 3', '"让每个人都很疲倦", 5'),
    ("part4.json", '"祝你今天愉快", 2', '"祝你今天愉快", 3'),
    ("part4.json", '"做了一个三明治", 2', '"做了一个三明治", 3'),
    ("part4.json", '"在三明治里", 6', '"在三明治里", 7'),
    ("part4.json", '"喝热茶", 1', '"喝热茶", 3'),
    ("part4.json", '"想喝一杯绿茶吗", 2', '"想喝一杯绿茶吗", 7'),
    ("part4.json", '"新鲜的面包", 1', '"新鲜的面包", 0'),
    ("part4.json", '"买新鲜的蔬菜", 1', '"买新鲜的蔬菜", 2'),
    ("part4.json", '"保持健康", 11', '"保持健康", 12'),
    ("part5.json", '"做美味的饺子", 1', '"做美味的饺子", 2'),
    ("part5.json", '"想喝什么", 4', '"想喝什么", 5'),
    ("part5.json", '"我们睡前喝热牛奶", 2', '"我们睡前喝热牛奶", 3'),
    ("part5.json", '"每个人都觉得渴", 4', '"每个人都觉得渴", 6'),
    ("part5.json", '"也不觉得渴", 10', '"也不觉得渴", 11'),
    ("part5.json", '"你特别喜欢的动物", 2', '"你特别喜欢的动物", 3'),
    ("part5.json", '"带自己的食物", 3', '"带自己的食物", 4'),
    ("part5.json", '"都在吃它们特别喜欢的食物", 7', '"都在吃它们特别喜欢的食物", 9'),
    ("part5.json", '"给亲爱的朋友写了一封信", 5', '"给亲爱的朋友写了一封信", 6'),
    ("part5.json", '"亲爱的孩子们", 5', '"亲爱的孩子们", 6'),
    ("part5.json", '"喜欢这首歌曲", 1', '"喜欢这首歌曲", 3'),
    ("part5.json", '"唱一首欢快的歌曲", 2', '"唱一首欢快的歌曲", 5'),
    ("part5.json", '"教我们一首关于四季的新歌曲", 3', '"教我们一首关于四季的新歌曲", 6'),
    ("part5.json", '"我们画自己的家人", 3', '"我们画自己的家人", 4'),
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
