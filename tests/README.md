# tests/

游戏本体零构建零依赖；这里只是测试资产，`npm test` 一键全跑。

| 文件 | 用例数 | 依赖 | 覆盖 |
|---|---|---|---|
| `wbsync-test.mjs` | 25 | 无（node 直调 worker + 内存 KV mock） | `/api/wb-sync` 全部语义：生成/查询/合并（并集、max、更早 due、set 后写者赢）、异形闸、读写双限流 |
| `fix-test.mjs` | 7 | Playwright + 8137 | 回归：跳词 resume、conf 邻接、due 置顶、themePool 对账、deck 兜底、boot 冒烟 |
| `lazy-sync-test.mjs` | 18 | Playwright + 8137（API 自 mock） | voice 懒加载、同步码前端全流程（生成/输入/设置同步/icon 命中）、回归 6 |
| `cz-order-test.mjs` | 5 | Playwright + 8137 | hero 标题 zh 行逐字还原整句翻译（21399 句全量走查）+ 退灰行率护栏 + echo chunk 不受影响 |
| `run-all.mjs` | — | — | 总入口：自动起 8137 → 依次三套 → 收尾清理 |
| `lan-server.mjs` | — | — | 局域网真机预览服务器（8160）：静态伺服仓库根 + `/api/wb-sync` 转交 one-mac worker（内存 KV，重启即清） |

## 环境事实（本机）

- Playwright **不在全局**：借 `~/Workspace/Creation/cat-chores/node_modules`，ESM import 不认 NODE_PATH，脚本内直接绝对路径 import——机器路径不同就改各文件头部 import 行
- 前端测试走 `http://localhost:8137`（run-all 自动起停）
- 局域网预览：`npm run lan`，手机连同一 WiFi 访问终端里打印的地址

## 纪律（实锤沉淀）

- 同步码测试码**别用歧义字符**（IMP01K 会被无歧义字母表正则滤成 3 位）——用 `[2-9A-HJKMNP-Z]`
- 断言远端状态时在 Node 侧读 mock KV，别在 `page.evaluate` 里引用 Node 作用域（会 ReferenceError）
- 改 `mergeSync`（前端）必须同步改 `wbSyncMerge`（worker）——两端同构，改一处必改另一处
