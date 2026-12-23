# 🃏 塔罗·灵境 | Tarot Vision V8.1 · AURELIA DUET

一个双击就能打开的沉浸式塔罗 Web 应用：**单 HTML、双真牌库、内嵌 Three.js、核心离线可用、无安装、无服务器**。鼠标就是完整玩法，摄像头手势是可选增强。

> `main` 当前稳定版为 **V8.1 AURELIA DUET**（小版本）。在 V8.0 的「**真实双牌库**」之上，这一版把鉴赏与抽牌体验补齐：**全牌鉴赏点击放大浏览**、**抽卡界面内直接切换三套内置默认声景**、**燃尽旧牌时卡牌被火线蚀穿、所卜文字随星尘一起消散**。默认仍从「灵境韦特」开始，在 **灵境外观 → 塔罗牌组** 切换完整 78 张**马赛木刻**。手机适配按安排延后，本版仍是桌面优先。

## 🎴 两个牌组，一套牌桌

| | 灵境韦特 RWS | 马赛木刻 Marseille |
| --- | --- | --- |
| 画面 | 1909 RWS 经典 78 张场景画 | 1700 年代 LEQUART PARIS 老牌木刻扫描，78 张真迹 |
| 画风 | 紫夜鎏金 / 羊皮古籍 / 月银水晶 / 绯红秘仪 四款装帧 | 旧纸原色、粗粝黑线、矿物套印色；只保留「原版木刻」装帧 |
| 牌背 | 随四境场景变换的鎏金星盘牌背 | 原创 **Astrolabe Woodcut** 旧纸靛蓝星盘木刻牌背 |
| 获取 | 默认按需联网加载；可选安装 RWS 离线牌面包 | **完整 78 张已内嵌单文件，断网开箱即用** |
| 牌序 | 韦特式：VIII 力量、XI 正义 | 历史牌序：VIII 正义 / XI 力量；宫廷 11=Cavalier 骑士、12=Valet 侍从、13=Reine 王后、14=Roi 国王 |

两个牌组共享同一套牌义（78 张完整中文关键词、正逆位）、同一批场景与交互；牌组只改变整副画风、历史题记、牌背与可用装帧。

## 📸 V8.1 实机验收截图

以下均来自断网无头 Chrome 的 V8.1 最终构建（1440×900；更多见 [docs/screenshots/v8.1](docs/screenshots/v8.1)，V8.0 双牌库截图存档于 [docs/screenshots/v8.0](docs/screenshots/v8.0)）：

| 全牌鉴赏 · 点击放大浏览（当前分组前后翻阅） | 抽卡界面 · 直接切换内置声景 BGM |
| --- | --- |
| ![鉴赏大图浏览](docs/screenshots/v8.1/gallery-viewer.png) | ![抽卡中切换内置BGM](docs/screenshots/v8.1/ingame-bgm.png) |
| **聚焦三牌燃尽 · 卡面沿火线蚀去，所卜文字化星** | **牌桌燃尽 · 3D 正面材质级溶解 + 余烬亮边** |
| ![聚焦燃尽化星](docs/screenshots/v8.1/focus-burn.png) | ![牌面火线蚀穿](docs/screenshots/v8.1/card-dissolve.png) |

## ✨ V8.1 新特性（小版本）

- **全牌鉴赏 → 点击放大浏览**：点击任意一张牌（或键盘 Enter / 空格）打开大图浏览层：左侧高清牌面（跟随当前牌组/装帧），右侧显示大阿卡纳或花色序号、中英文牌名、**正位 + 逆位牌义**；支持上一张/下一张按钮与 `←` / `→` 键，按当前筛选分组循环翻阅；`Esc` 先关大图、再关画廊，点击暗处关闭。大图加载失败仍自动回退星象牌面；鉴赏卡片支持 Tab 聚焦与无障碍标签。
- **抽卡界面内直接切换内置默认 BGM**：左侧状态栏新增「♪ 声景 BGM」选择器，可在抽卡过程中随时切换 **星夜神殿 / 月影回廊 / 晨曦圣所 / 纯静夜**，或继续选择本地曲库；与开始页选择器、本地存储、本地曲库播放状态双向同步。切换只更换声景，不中断当前抽牌/牌阵；本地曲库仍可从抽牌界面打开添加与切换。
- **燃尽旧牌 ·「所卜 · 皆化星尘」**：
  - 3D 主牌加装噪声火线消逝材质：普通状态完全不改变牌面；燃尽时牌面从底部向上被火焰蚀出孔洞与缺口，亮边发光，最终整张牌化尽（正面与牌背材质均支持）。普通牌桌点击「重新洗牌」、或聚焦中点击「燃尽旧牌·重新抽取」都会触发。
  - 聚焦三牌与右侧牌阵缩略图改用逐像素/多边形锯齿火线裁切消逝：从完整牌面逐渐被自下而上的不规则火线吞没，不是简单淡出；牌框/文字同步化烬，背景透出。
  - 已翻开牌的名称、正逆位与核心牌义会化作 **「所卜 · 皆化星尘」** 的灵光文字，随余烬上升、散开、消失；落定牌/日志同步淡出，5 秒后完成净化并翻开新牌。未翻开的牌背不会剧透。
- **未包含**：手机版适配按你的安排延后，本版仍为桌面鼠标优先；BGM 曲风、牌库与 RWS 离线包内容均保持兼容。

## ✨ V8.0 基础特性（大版本）

- **多牌库架构（Deck / Scene / Style 三层解耦）**
  - `Deck` 决定整副 78 张画风、牌序、牌背、可用装帧与素材来源。
  - `Scene` 只负责四境氛围（星夜神殿 / 月光森林 / 琥珀黄昏 / 深海圣所）。
  - `Style` 只在当前牌组内部改变材质与呈现；每种牌组有各自的可用装帧并独立记忆。
- **马赛牌组真正离线**：78 张 540px 透明 WebP（约 6.65 MB）内嵌进 HTML；抽牌、3D 正面/牌背、已落定牌阵、聚焦三牌、全牌鉴赏、离线抽牌全部使用内嵌真迹。单文件约 **9.8 MB**，比上一版大，换来的是一整副随时可用的木刻牌。
- **全流程牌组切换**：开始页药丸显示当前牌组；外观面板有真实牌面缩略图的牌组选择；支持在牌局中途切换，当前 3D 牌与已经落定的牌阵会即时重绘为新牌组。
- **保留可选离线牌面包**：现在只服务 RWS 名画，文件名 `tarot-vision-rws-offline-pack-v1.json`；导入浏览器 IndexedDB 后韦特也断网可见。马赛不需要它。
- **舍弃 ORACLE 实验**：深度解读、牌阵提问、引导式解读只留在 `v8.0-demo.*` 预发布历史中，不进入 V8.0 正式版。
- 延续 V7.x 稳定能力：返回主页/牌局恢复、鼠标/可选 MediaPipe 手势、曲库 ID3 标签/封面/拖拽/排序/持久化、78 张鉴赏筛选、省电/减少动态、选项界面原生鼠标指针、手势骨架、纯合成塔罗声景、全牌离线兜底。

## 🚀 使用方式

1. 下载 [index.html](index.html) 或用 [Releases](https://github.com/youxiao240388/tarot-vision/releases) 中对应版本的单文件；用现代 Edge/Chrome 打开，无需服务器。
2. 开始页显示「当前牌组」。点标题下方牌组药丸或左上「✦ 灵境外观 · 牌组/场景/牌面」打开设置。
3. 在 **塔罗牌组** 选「马赛木刻」→ 关掉设置 →「开启灵视」。无需网络即可抽完整马赛 78 张。
4. 想用韦特并希望断网也显名画：开始页点「⤓ 韦特牌面离线包 · 可选」下载并安装 JSON。
5. 喜欢哪副牌、哪种装帧/场景，浏览器会各自记住。

| 输入 | 操作 |
| --- | --- |
| 鼠标 / 触控板 | 移动悬浮 → 单击翻开 → 再双击落定 → 点「命运牌阵」展开三牌 |
| 返回 / 结束 | 左栏「⌂ 主页」或 `H`；主页可「继续灵视」或「结束本次牌局」 |
| 牌组 / 外观 | 开始页「当前牌组」药丸或「✦ 灵境外观」→ 塔罗牌组 / 抽取场景 / 牌面装帧 |
| 手势（可选） | 开启摄像头 → 悬浮移牌 → 捏合翻牌 → 握拳落定 → 左右挥手聚焦 |
| 曲库 / 声景 | 开始页或抽卡界面左栏切换内置 BGM；「♫ 我的曲库 / 本地曲库」添加或拖入音频；Esc 关闭弹窗/聚焦/鉴赏 |
| 鉴赏 | 开始页「浏览全牌阵」，按大阿卡纳与四门筛选；点击任意牌放大，`←` `→` 翻当前分组，Esc 先关大图再关画廊 |

## 🌀 V8.1 燃尽效果说明

- 普通牌桌点「↺ 重新洗牌」或聚焦界面点「✦ 燃尽旧牌 · 重新抽取」触发；烧的是当前牌桌的 3D 牌与右栏已落定的旧牌、日志以及已经翻开的当次预言。
- 牌面不会一瞬间消失：先泛金发光 → 下缘被不规则火线/噪声蚀出缺口与孔洞 → 最后化为余烬升腾；同时出现 **「所卜 · 皆化星尘」** 与各条已翻开牌的名称/正逆位/关键词，文字在上升中逐渐发散。约 5 秒完成净化并自动翻开新牌。
- 支持省电/减少动态偏好仍会执行净化逻辑；视觉颗粒数由原 V7 粒子系统按 `lowPowerMode` 控制。

## 📦 离线资源与 Release

- **V8.1 单文件**：`tarot-vision-v8.1.html`（9,830,787 字节；SHA-256 `f89a7fd22d236c584ebf19b7348aba27ddc910f271905e8e71747a75a1282513`），内嵌完整马赛 78 张；V8.0 旧单文件仍保留在各自 Release 与 `versions/`。
- **可选 RWS 离线包**：`tarot-vision-rws-offline-pack-v1.json`（4,864,996 字节；SHA-256 `f900fd874286c05abb44a7d007b6d0bab818f47a74d51d7986c2739e27953f94`）。只存本机，不上传。
- 附件、manifest 与校验文件都会随 `v8.1` GitHub Release 发布，由 tag 自动 Release 工作流构建/测试/上传；RWS 离线包内容与 V8.0 相同（同一 4,864,996 字节 / 同一 SHA），两个版本通用。
- 手势模型仍需联网按需加载；核心鼠标玩法、合成声景、马赛全副牌与 RWS 离线包（若已安装）断网可用。

## 🗂️ 源文件 / 开发 / 构建

```text
tarot-vision/
├── index.html                         # 构建产物：V8.1 单文件（已跟踪，约 9.83MB）
├── build-manifest.json                # 版本、字节数、SHA、输入哈希、78 张马赛计数
├── src/
│   ├── template.html / app.js         # UI 骨架 / 多牌库逻辑与运行时合成
│   ├── vendor/three.min.js            # 内嵌 Three.js r160 (MIT)
│   └── decks/marseille/
│       ├── *.webp                     # 78 张 540px 透明 WebP（6,652,116 字节）
│       ├── manifest.json              # 语义ID→源文件/尺寸/hash/来源
│       └── SOURCES.md                 # 扫描来源、版权、映射与裸体说明
├── packs/                             # 可选 RWS 离线牌面包 + SHA256SUMS
├── scripts/
│   ├── build.mjs                      # 确定性构建：嵌入 Three + app + 78 马赛 WebP
│   ├── build_marseille_assets.py      # 源 PNG → 去灰底/透明/缩放/WebP + 映射
│   ├── build_offline_pack.py          # RWS 离线包重建
│   └── release-check.mjs              # tag/版本/manifest/归档资产门禁
├── tests/
│   ├── static.test.mjs                # 构建复现、标记、归档、78资产映射/pack
│   ├── e2e.mjs                        # RWS 回归 14 场景（断网无头 Chrome）
│   ├── e2e-decks.mjs                  # V8 多牌库 + RWS pack 8 组场景
│   ├── e2e-v81.mjs                    # V8.1 鉴赏大图/内置BGM/燃尽消逝 8 组场景
│   └── fixtures/tagged.mp3            # 自制 ID3/封面音频测试素材
├── docs/
│   ├── ART-CREDITS.md                 # 第三方艺术来源与授权
│   ├── NEON-DECK-COST.md              # 方向 C 原创霓虹完整 78 张成本评估
│   └── screenshots/{v8.0,v8.1}/       # 无头浏览器验收截图
├── .github/workflows/{ci,release}.yml
├── versions/                          # 不可变历史快照 + SHA256SUMS
└── README.md / CHANGELOG.md / LICENSE
```

常用命令（Node ≥20；应用运行/构建零第三方 npm 依赖）：

```bash
npm run build          # 生成 index.html + build-manifest.json（含全部马赛数据 URI）
npm run build:check    # 校验已提交 index 与源码+78资产一致
npm test               # 静态/归档/RWS pack/Marseille 资产映射完整性
npm run test:e2e       # 需要本机 Chrome/Chromium；CHROME_PATH 可指定；E2E_SCREENSHOTS=1 存图
npm run verify         # build:check + npm test
node scripts/release-check.mjs --tag v8.1
```

重建马赛资产（原始扫描约 130MB，不入库）：
`python scripts/build_marseille_assets.py --source <解压的720px原始PNG目录>`；来源与 SHA 详见 `src/decks/marseille/SOURCES.md` / `manifest.json`。
`npm run test:e2e` 依次跑 RWS 全流程回归（14 场景）、多牌库 + RWS pack 专项（8 组）、V8.1 鉴赏/内置 BGM/燃尽消融专项（8 组），共 30 个浏览器场景；CI 与 tag Release 均执行全套 + 静态测试，Release 会同时附上 RWS 离线包与 `.sha256`。

### 发版规则（用户约定）

- **大版本 `X.0`**：新增核心功能/内容体系（V8.0 = 真正多牌库 + 完整马赛第二副牌）；**小版本 `X.Y`**：优化/修复/体验补全（如 V7.1、V7.2、V8.1）。每个交付版本单独提交、打 tag、发布 Release 并保留历史资产。
- 发布前：改版本/标题 → `npm run build` → 归档 `versions/v8.1-aurelia-duet.html` → 更新校验/CHANGELOG/README → `npm run release:check --tag v8.1` → push main+tag → Actions 自动 Release → 回读克隆/下载校验。

## 📜 版本归档

| 版本 | 类型 | 说明 |
| --- | --- | --- |
| V5.1 Clean & Divine | 原始起点快照 | 用户交付的 `tl3-12.html`，原字节保留，tag `v5.1-clean-divine` |
| V6.0 AURUM | 大版本 | 单文件可靠性重构、鼠标闭环、声景与牌背；tag `v6.0-aurum` |
| V7.0 AURELIA | 大版本 | 精确握拳净化、本地曲库、四境四装帧；tag `v7.0-aurelia` |
| V7.1 AURELIA | 小版本 | 返回主页/恢复/曲库 ID3/筛选/偏好/工程化；tag `v7.1` |
| V7.2 AURELIA | 修复 | 选项界面恢复系统指针、防穿透误触；tag `v7.2` |
| V8.0 AURELIA DUET | 大版本 | 真实多牌库 + 内嵌完整马赛木刻 78 张 + 保留 RWS 离线包；tag `v8.0` |
| **V8.1 AURELIA DUET** | **小版本（当前）** | **鉴赏点击放大浏览 + 抽卡界面切换内置声景 + 燃尽旧牌「所卜化星尘」消逝效果**；tag `v8.1` |

完整 64 位校验见 [versions/SHA256SUMS.txt](versions/SHA256SUMS.txt)；每次变更见 [CHANGELOG.md](CHANGELOG.md)。`v8.0-demo.1` / `v8.0-demo.2` 是已舍弃的 ORACLE 实验预发布，保留仅作历史，不属 main 稳定线。

## 🔎 美术来源 / 版权

- **马赛塔罗**：Wikimedia Commons 公有领域 Tarot de Marseille 老牌扫描，经 [mixvlad/TarotCards](https://github.com/mixvlad/TarotCards) 固定 commit `1017b5b692d0466567d530cf627d2bafc848ca62` 的 `tarot/marseille/720px` 获取，逐张核对 git blob SHA 与源元数据 `license: Public domain`。完整来源页/每张映射见 [src/decks/marseille/SOURCES.md](src/decks/marseille/SOURCES.md)。部分大牌保留古典裸体（如星星/世界），这是历史原迹；若发行场景需要全年龄版，应做遮饰或调整牌表。
- **RWS 名画**：1909 Rider–Waite–Smith，Pamela Colman Smith，公有领域；经 `images.weserv.nl` 按需加载，离线包提供本地缓存。
- **程序化星盘牌背（马赛用）**：本项目原创 Canvas 绘制，不来自历史牌组扫描；不是对任何受版权保护牌背的复制。
- 代码 MIT；依赖 Three.js r160 MIT。

## 🧭 关于方向 C（原创星蚀霓虹线稿）

三套样张仍保留在独立提案目录 `tarot-vision-style-lab/`（不混入本发行物）。完整的 78 张制作成本、分阶段方案与建议见 [docs/NEON-DECK-COST.md](docs/NEON-DECK-COST.md)。
