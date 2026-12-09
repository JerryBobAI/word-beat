# 单词节拍 Word Beat

给 6-8 岁孩子的单词音游：词的音节结构直接变成下落式谱面——banana 不是七个字母，是三拍。打中音节即朗读，整词完成亮 victory。

在线玩：[onemac.fun/study/word-beat/](https://onemac.fun/study/word-beat/) ｜ 档案页：[onemac.fun/works/word-beat/](https://onemac.fun/works/word-beat/)

Word Beat is a browser rhythm game for 6–8 year olds: the syllables of a word become falling notes. Hit a note and the syllable is spoken; clear the word and it plays back. No signup, no uploads — everything runs in one HTML file.

## 玩法

- 1,595 词、7 个难度档，键盘 D F J K 四车道或触屏点按
- 判定窗口、连击与朗读时轴都绑在音节上，谱面数据按 chart JSON schema 组织（`words.json`）
- 记录留本地，无账号无上传

## 本地运行

零构建单文件，任何静态服务器伺服根目录即可：

```bash
npx serve .        # 或 python3 -m http.server
```

## 结构

```
index.html    全部游戏逻辑（单文件）
words.json    词库 + 音节切分 + 谱面数据
voice/        词与音节朗读音频（13,928 个片段，切片自 1,596 个音频文件，约 200 MB）
bgm.mp3       背景音乐 loop（20.2s = 32 拍 @96 BPM，与节拍器网格锁相；-30 LUFS 轻柔垫底，TTS 朗读时 duck 到 55%）
icons.json    PWA 图标清单
tools/        词表与谱面生成工具
```

## 部署（onemac.fun）

源仓库是权威，one-mac 的 `public/word-beat/` 由其 `scripts/sync-sites.sh` 同步；`voice/` 音频不进 one-mac git，线上由 worker 从 R2 桶 `onemac-audio/word-beat/voice/` 兜底。更新音频后需：

```bash
npx wrangler r2 object put onemac-audio/word-beat/voice/<file> --remote
```

GitHub 仓库：[JerryBobAI/word-beat](https://github.com/JerryBobAI/word-beat)，MIT License。仓库包含约 200 MB 预生成音频；只需要代码时可 `git clone --filter=blob:none` 浅取，或 `git sparse-checkout set index.html words.json tools`。

## License

MIT
