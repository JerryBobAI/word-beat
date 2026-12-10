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

## L5 档开工（2026-12-07）
- 词表 `wordlist-l5.json` 1804 词（gk tag 3677 − 已收 − 3 个带点缩写 mr./ms./no.），与 L4 词表零重叠；重算与规划期 diff-plan.json 差集一致（仅 3 缩写差异）
- 批次 `batches-l5/` 37 批（slice-N.txt 为 word|lv 格式）；校验器 `validate-l5.cjs`（validate-l4.cjs 改目录）；汇总器 `merge-l5.cjs`（bench-l5/ + 37 批，lv=5）
- 敏感词不踢（L4+ 口径），abortion 等照收
- 标杆批 bench-l5/ 20 词先行（slice-0 前 20），validate 全绿后放量 37 批

## cance 脏词形事故（2026-12-07）
- ECDICT csv 里 `cance` 单独成条且带 gk tag（cancer 的错拼变体；cancer 本尊是 zk tag 已收 words.json lv2）→ 混进 wordlist-l5
- 修正：wordlist-l5.json 1804→1803；slice-6.txt 删该行（49 行）；batch-6a.json 删词条（24 词）
- 连锁影响：slice-6 行数变奇后 merge 的固定对半切（ceil(49/2)=25）与产物（a=24+b=25）错位——batch-6b 交付后按新切分把词条在 6a/6b 间重新分流（前 25 行词=6a，其余=6b），merge 校验自然通过
- 教训：差集词表落盘前先过一遍「同 csv 内其他常见词的错拼变体」检查；diff-1 启发式（去尾字母成词）信噪比太低不可用，直接对 csv 原文抽查 tag 罕见词
### L7-013 attent 古体词保留（2026-12-08）
- ecdict.csv 原生词条（"v. t. Attentive; heedful. / [古]注意的, 留意的"，cet6 标签），非 csv 错拼
- 裁决：保留原形入表，zh「专心的」pos adj；不 patch 成 attentive（词表与考纲对齐优先，patch 无收益）
### L6-013 reservior 换形 reservoir（2026-12-08）
- ecdict.csv 双条目并存：reservior（错拼头词，cet4 tag，释义正常）+ reservoir（正确形）→ reservior 混进 L6 差集
- 与 cance（无 tag 释义垃圾，直接删）不同：reservior 有正常释义，选换形不删词——词数 1535/slice 行数/22b 切分全不动
- 操作：slice-22.txt 第 21 行 reservior|6→reservoir|6；batch-22a.json word/syllables(res-er-voir)/tones(2,1,4)/三句 token 同步换
- L7 差集也含 reservoir：merge-l7 幂等去重会跳过，无害；届时 L7 slice 不改
### L7-014 cigaret 删词（2026-12-08）
- ecdict.csv 双条目：cigaret（cet6 ky tag）+ cigarette（gk cet4 tag）——正确形 cigarette 早期档已收进 words.json，cigaret 属重复错拼变体
- 与 reservior 不同（reservoir 未在库 → 换形），cigarette 已在库 → 不能换形（会重复），照 cance 先例删词
- 操作：slice-3.txt 删第 31 行（50→49 行，ceil(49/2)=25，a 半 1-25 不变，b 半变 26-49=24 词）；batch-3b.json 删词条（25→24）；3a/3b 复验 ALL GREEN
- L7 总词数 1738→1737，半批总数 70 不变（批 3 = a25 + b24）

### L6-014 systematical 删词（2026-12-08）

- 现象：slice-27 原样含 systematical，batch-27a agent 照常收录后交主会话裁决
- 词源：ecdict.csv 双条目并存——systematic（gk tag，「a. 有系统的」）与 systematical（「a. Of or pertaining to system」，无考纲 tag）
- 裁决：正确形 systematic 已在游戏 words.json（gk 档）→ 换形会重复，照 cigaret 先例（L7-014）删词
- 操作：slice-27 删 systematical 行（50→49 行，ceil(49/2)=25，a=25/b=24）；batch-27a 删该词条（24 词）
- 连锁：新 a 半第 25 词 = 原 b 半首词 textile；27b 按原 b 半 25 词派发（textile→tragedy），交付后主会话把 textile 词条挪入 batch-27a（25 词），27b 剩 24 词对齐新 b 半——同 cance/slice-6 重分配先例

### L7-015 equipe 保留（2026-12-08）

- 现象：slice-9 原样含 equipe，batch-9b agent 照常收录后交主会话裁决
- 词源：ecdict.csv 独立词条——`n. <法>运动队（或比赛队）及其装备`，cet6 tag，词形变化 d:equiped
- 裁决：不是错拼变体（是词典正式收录的法语借词，同 encore/ballet 类），带 cet6 考纲 tag，不在游戏 words.json 无重复冲突——按 attent 先例保留，D2「严格按考纲定档」原样收录
- 操作：无改动，batch-9b 25 词维持原样

### keep_no_lv 四词保留无档（2026-12-10 复核归档）

- 现象：words.json 7,133 词中 bear/blue/dinosaur/pizza 四词无 `lv` 字段，游戏侧 `(lv || 1)` 兜底当 L1
- 来路：recoup-lv4.json 的 `keep_no_lv` 名单——L4 补录合并时对这四个低龄词有意不赋档（非事故）
- 裁决：保留现状。兜底路径与显式 L1 行为一致（发牌池/累计档/计数全部 `(lv||1)` 口径），改数据零收益
- 游戏 side note：2026-12-10 发牌排序改 seenMap 前的回归测试即用 pizza 做 L1 due 词验证
