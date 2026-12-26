# 单词节拍 Word Beat

给孩子的单词音游：词的音节结构直接变成下落式谱面——banana 不是七个字母，是三拍。词库从一年级启蒙词一路供到高考/CET，孩子长大，词库跟着长。打中音节即朗读，整词完成亮 victory。

在线玩：[onemac.fun/study/word-beat/](https://onemac.fun/study/word-beat/) ｜ 档案页：[onemac.fun/works/word-beat/](https://onemac.fun/works/word-beat/)

![单词节拍首页，按空格开始拼读](docs/screenshots/home.jpg)

<details>
<summary>national 的三个音节沿不同轨道落下</summary>

![national 的三个音节沿不同轨道落下](docs/screenshots/play.jpg)

</details>

Word Beat is a browser rhythm game for kids: the syllables of a word become falling notes. Hit a note and the syllable is spoken; clear the word and it plays back. The word bank grows with the child, from grade-school starters to CET-6 exam lists. No signup — everything runs in one HTML file.

## 玩法

- 7,133 词、7 个难度档（L5/L6/L7 词表分别取高考、CET4、CET6 考纲差集），键盘 D F J K 四车道或触屏点按
- 判定窗口、连击与朗读时轴都绑在音节上，谱面数据按 chart JSON schema 组织（`words.json`）
- 一条词学完五步链：词谱 → 整词朗读 → 麦克风跟读回放 → 句子谱 → 打字关 → 跟读
- 主题背诵：场景/词类/词根/词族/混淆五类入口，混淆对同局相邻对照，词卡册点卡可从所在组开局
- 错词回炉：漏掉的词按艾宾浩斯 1/2/4/7/15 天梯无感回流局首
- 词卡册收集页：掌握/救援/见过/剪影四态卡，支持存 PNG 与系统分享
- 记录与设置默认留本地；可选 6 位同步码跨设备合并，无账号无邮箱（设置 → 关于 → 跨设备同步：↑生成发出 / ↓输入收进）——进度只做并集/最大值合并（任何设备都无法覆盖另一台），设置跟随最近改动的一方

## 本地运行

零构建单文件，任何静态服务器伺服根目录即可：

```bash
npx serve .        # 或 python3 -m http.server
```

## 结构

```
index.html    全部游戏逻辑（单文件）
words.json    词库 + 音节切分 + 谱面数据（7,133 词）
themes.json   主题组（19 场景 + 48 词类）、混淆对、词族对、词根表
voice/        词与音节朗读音频（63,345 个片段，切片自 2,541 个音频文件，约 1.1 GB）
bgm.mp3       背景音乐 loop（20.2s = 32 拍 @96 BPM，与节拍器网格锁相；-30 LUFS 轻柔垫底，TTS 朗读时 duck 到 55%）
icons.json    词卡插画 path 库（2,134 组矢量图案）
tools/        词表、主题标注与语音切片生成工具（一键重建：`node tools/build-all.cjs`）
tests/        测试资产（npm test 一键全跑：worker 单测 28 + 前端回归 26 + 数据断言；仅仓库内，线上产物不含）
```

## 词库维护

改词表/词根/标注源头（`themes-extra` / `fam-base` / `fam-final` / `roots-final` / `conf-*` / `type-split/`）后，一键重建全链条：

```bash
node tools/build-all.cjs       # 8 步重建 + 端到端断言（全本地，秒级）
node tools/build-all.cjs --verify   # 只断言不重建，快速自检
```

链条顺序固化在脚本里，收尾用「源头数据重算 vs 产物严格等值」断言兜底——漏跑/倒序的静默坏（2026-12-08 两轮实锤）直接现形；`npm test` 末位也含该校验。扩词后补语音另跑 `node tools/genvoice-incr.cjs`（本地 say 合成，只补缺失片段）。

## 部署（onemac.fun）

源仓库是权威，one-mac 的 `public/word-beat/` 由其 `scripts/sync-sites.sh` 同步；`voice/` 音频不进 one-mac git，线上由 worker 从 R2 桶 `onemac-audio/word-beat/voice/` 兜底。更新音频后需：

```bash
npx wrangler r2 object put onemac-audio/word-beat/voice/<file> --remote
```

GitHub 仓库：[JerryBobAI/word-beat](https://github.com/JerryBobAI/word-beat)，MIT License。仓库包含约 1.1 GB 预生成音频；只需要代码时可 `git clone --filter=blob:none` 浅取，或 `git sparse-checkout set index.html words.json themes.json tools`。

## License

MIT
