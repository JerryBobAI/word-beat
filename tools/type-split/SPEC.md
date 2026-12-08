# 词类大组拆分规范（2026-12-08）

五个词类大组（动作/思考认知/感受性格/外观描述/功能词）拆成 34 个子组，每组 ≤100 词。子组 id 直接用中文名（与现 groups 表 id 风格一致）。

## 子组清单

### 动作（11 组）
| id | 示例 |
|----|------|
| 移动出行 | walk run swim fly jump climb slide ride dive |
| 手部操作 | cut pour wipe twist press squeeze stir fold |
| 沟通表达 | say tell ask argue complain praise scold shout whisper |
| 日常家务 | cook wash clean sew knit tidy sweep iron |
| 身体反应 | breathe blink yawn tremble shiver sneeze blush stare |
| 社交行为 | help share invite greet celebrate borrow forgive hug |
| 建造修理 | build make create fix repair assemble construct |
| 冲突破坏 | break fight attack destroy hit cheat rob steal |
| 感知觉 | look see watch listen hear smell taste observe notice?（notice 归记忆注意更佳，感知觉收感知动词） |
| 消费交易 | buy sell pay spend cost afford rent hire |
| 抽象行为 | improve succeed fail manage apply belong depend occur |

### 思考认知（6 组）
| id | 示例 |
|----|------|
| 记忆注意 | remember forget remind ignore concentrate memorize |
| 判断评价 | judge compare measure estimate evaluate assess |
| 想象创造 | imagine invent design improvise dream visualize |
| 学习理解 | learn study understand explain practise grasp review |
| 观点态度 | think believe suppose doubt suspect agree object |
| 探究解决 | solve answer discover analyse investigate explore research |

### 感受性格（5 组）
| id | 示例 |
|----|------|
| 快乐积极 | happy glad cheerful delighted joyful excited proud confident?（confident 归性格特质） |
| 难过消极 | sad upset lonely gloomy miserable depressed bored |
| 惊恐惊讶 | afraid scared surprised shocked terrified panic |
| 情绪状态 | angry calm nervous relaxed tense annoyed jealous embarrassed |
| 性格特质 | brave generous stubborn kind shy polite lazy honest |

### 外观描述（6 组）
| id | 示例 |
|----|------|
| 大小长短 | big huge tiny long tall short wide narrow deep |
| 形状质感 | round flat rough smooth soft sharp straight curved |
| 明暗色彩 | bright dark pale shiny colorful dim glossy |
| 好坏评价 | good bad great terrible excellent awful perfect wonderful |
| 人的外观 | pretty handsome thin plump bald elegant ugly slim |
| 新旧程度 | new old fresh stale modern ancient original outdated |

### 功能词（6 组）
| id | 示例 |
|----|------|
| 代词 | I you we she they my mine themselves somebody whoever |
| 介词方位 | in on under between top bottom left right here there abroad |
| 连词疑问 | and but because what where why how although whether |
| 情态助动 | will can should must may could shall ought used |
| 程度方式副词 | very quite extremely absolutely always suddenly increasingly gently |
| 感叹交际 | hello bye yes ok wow ouch alas farewell greeting?（greeting 是名词→感叹交际可收） |

## 判定规则

1. **按词的实际词义与词性分**，不按它在旧组的位置
2. 一词只归一个子组（选最主要的语义）
3. **实词噪音清洗**：功能词组里混入的实词（easy/difficult/state/part/thing/conjunction/exclamation 这类）按实际语义归到最贴近的子组——形容词多归「好坏评价/新旧程度/大小长短」，名词动词归最贴近的内容子组
4. 动词 vs 形容词同形（relax/relaxed）：词条是哪种常用药哪种；是动词性归动作类，是状态描述归情绪状态
5. 每组 ≤100 词；某组接近 100 时把边缘词匀给相邻子组

## 输出格式

每片分 3 个批次文件（每批 ≤200 词），`assign-<片号>-<批号>.json`：

```json
{"walk":"移动出行","cut":"手部操作", ...}
```

每词必须有归属；确实无法判断的给 `"待定"`（build 时人工兜底，应尽量少于 5 个/片）。
