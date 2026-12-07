# L4-L7 词库扩建 · 阶段决策记录

2026-12-07，分支 feat/l4-l7-words（worktree word-beat-l4l7，起点 6f3c7b8）

## 词源与口径（用户裁决 2026-12-07）
- **D1 按实际差集**：每档词表 = 考纲累计差集（zk→gk→cet4→cet6 减去已收词），不凑整数
- **D2 严格按考纲**：词的档位由最精确考纲 tag 唯一决定（zk→L4，gk→L5，cet4→L6，cet6→L7）
- **D3 补 lv 回收**：无 lv 老词中考纲内的补档位
- 词源：ECDICT 完整版 `source/ecdict.csv`（62.9MB，skywind3000），tag 列为第 8 列（index 7，**不是 13**）
- zk=中考 1603 词（csv 解析口径）

## 敏感词口径（2026-12-07 用户裁决：只保 L1-L3）
- **L1-L3 过滤已生效**：L2 生产时剔了 9 个（damn/beer/wine/drug/jail/war/blood/kill/hang）
- **L4+ 不踢**：初中及以上档按考纲全收（blood/war/gun 等中考词是正常学习内容）
- 曾经的 blacklist.json 已删除，wordlist-l4.json 恢复全量 491 词

## words.json 手术（本次完成）
- 占位词条 lv4-7 ×100：69 个档位按 D2 校正（zk 词从 lv5-7 归位 lv4 等；perseverance 无考纲保持 lv7）
- 无 lv 词条 ×100：96 个 zk 内补 lv=4；pizza/dinosaur/bear/blue 保持无 lv
- 删 26 条冗余：21 个无 lv 副本（词已有占位词条）+ 5 条 lv2 错档词（color/quiet/bright/slow/deep，考纲属 lv4-6）
- 词条 1595 → 1569；分布 lv1=400 / lv2=417 / lv3=573 / lv4=146 / lv5=19 / lv6=8 / lv7=2 / 无lv=4

## 占位词条遗留问题（`patch-sents-list.txt`，待补句）
- 100 个占位词条只有 2 句（正式词条 3 句），g 组合混乱（(4,4)×28、(2,3)×22、(3,3)×23……g 值域 1-4）
- 游戏消费口径 `pickSentence`：`s.g <= GRADE` 过滤 + 空 pool fallback 全部句子（index.html:628），g=4 不炸但不合三句阶梯
- **补句规格**：现有 2 句按词数重标 g（4-6词=g1 / 6-9词=g2 / 10-14词=g3），缺哪档补哪句，产出 3 句 g=[1,2,3]

## L4 主管线
- 词表 `wordlist-l4.json` 479 词（491 差集 - 12 敏感词），pos 列由生产 agent 标注（ECDICT pos 列全空）
- 批次 `batches/slice-{0..9}.txt` 50 词/批；标杆 20 词在 `bench/`
- 流程：标杆验收 → 放量生产（agent 并发 ≤3 防 429）→ validate → merge → 图标三档 → genvoice → 分批提交

## 坑
- ECDICT csv 的 tag 列 index 7；pos 列全空
- zsh heredoc 里 python 的 `w.sents` 属性写法会炸（dict 用 `w['sents']`）
- git diff -U0 解析多行 JSON 词条不可行，用 `git show HEAD:words.json` 全量对比
- Counter 对比词条用 (word, lv, sents签名) 三元组，lv 变化会误报「消失」——先看 lv 变化再看删除
