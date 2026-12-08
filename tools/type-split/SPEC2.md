# 第二轮：超编组分拣规范（2026-12-08）

第一轮六片打标合计后 12 个子组超 100 词（各片兜底噪音聚集）。本轮**只动超编组里的词**，把超编部分的词挪到新细分组或指定的相邻旧组。其他组的词一律不动。

## 新增子组（10 个）

| id | 从哪分流 | 示例 |
|----|---------|------|
| 变化过程 | 抽象行为 | improve increase decrease develop grow decline expand reduce |
| 致使因果 | 抽象行为 | cause lead affect result determine influence drive prompt |
| 程度副词 | 程度方式副词 | very extremely quite absolutely barely slightly almost deeply |
| 时间频率副词 | 程度方式副词 | always never usually suddenly finally eventually recently often |
| 能力才智 | 性格特质 | clever smart brilliant capable talented wise foolish dull |
| 比较选择 | 判断评价 | choose compare prefer pick select select elect select |
| 信任怀疑 | 观点态度 | doubt suspect trust convince confirm guarantee deny admit?（deny→沟通/信任均可） |
| 材质触感 | 形状质感 | soft hard smooth rough solid stiff tender sharp blunt |
| 空间名词 | 介词方位 | front back top bottom side middle edge corner surface position |
| 正面评价 | 好坏评价 | good great excellent wonderful perfect superb marvelous fine nice |
| 负面评价 | 好坏评价 | bad terrible awful horrible poor worse worst nasty dreadful |

（正面+负面二分「好坏评价」223 词，所以实际新增 11 个概念组，上表 11 行）

## 挪动规则

1. **只允许动这 12 个超编组里的词**：移动出行、手部操作、沟通表达、抽象行为、判断评价、学习理解、观点态度、性格特质、形状质感、好坏评价、介词方位、程度方式副词
2. 目标只能是：新增 11 组，或这些**指定的接收旧组**（未超编，有空间）：日常家务(30)、身体反应(63)、社交行为(80)、建造修理(43)、冲突破坏(91)、感知觉(29)、消费交易(24)、记忆注意(45)、想象创造(37)、探究解决(73)、快乐积极(70)、难过消极(68)、惊恐惊讶(26)、情绪状态(92)、大小长短(93)、明暗色彩(31)、人的外观(31)、新旧程度(34)、代词(68)、连词疑问(63)、情态助动(21)、感叹交际(26)
3. 每个接收组加词后 ≤100；每个产出组减词后 ≤100
4. 语义相近的词保持同组（同族不拆散：improve/improvement 同组、choose/choice 同组）
5. 泛指名词兜底池：超编组里那些「啥都能沾一点、哪都不贴」的词（如 realm/entity/essence/context/facet）→ 变化过程 除外后，落「抽象行为」留守组

## 目标

12 个超编组全部降到 ≤100。预期挪动 ~900-1100 词（不是全部重分——超编组里语义贴原组的留原地，只挪边缘词）。

## 输出格式

`override-<片号>.json`：只含**被挪动的词**：{"improve":"变化过程","front":"空间名词",...}
没被挪的词不出现。build 时 override 优先于第一轮结果。
