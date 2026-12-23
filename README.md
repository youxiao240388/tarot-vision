# 🃏 塔罗·灵境 | Tarot Vision V8.0 · AURELIA DUET

一个双击就能打开的沉浸式塔罗 Web 应用：**单 HTML、双真牌库、内嵌 Three.js、核心离线可用、无安装、无服务器**。鼠标就是完整玩法，摄像头手势是可选增强。

> `main` 当前稳定版为 **V8.0 AURELIA DUET**。最大变化：终于有第二副**真正不同画风**的完整 78 张牌——真实历史公有领域的 **马赛塔罗木刻**，不是把 RWS 换滤镜。默认仍从「灵境韦特」开始，在 **灵境外观 → 塔罗牌组** 中切换。

## 🎴 两个牌组，一套牌桌

| | 灵境韦特 RWS | 马赛木刻 Marseille |
| --- | --- | --- |
| 画面 | 1909 RWS 经典 78 张场景画 | 1700 年代 LEQUART PARIS 老牌木刻扫描，78 张真迹 |
| 画风 | 紫夜鎏金 / 羊皮古籍 / 月银水晶 / 绯红秘仪 四款装帧 | 旧纸原色、粗粝黑线、矿物套印色；只保留「原版木刻」装帧 |
| 牌背 | 随四境场景变换的鎏金星盘牌背 | 原创 **Astrolabe Woodcut** 旧纸靛蓝星盘木刻牌背 |
| 获取 | 默认按需联网加载；可选安装 RWS 离线牌面包 | **完整 78 张已内嵌单文件，断网开箱即用** |
| 牌序 | 韦特式：VIII 力量、XI 正义 | 历史牌序：VIII 正义 / XI 力量；宫廷 11=Cavalier 骑士、12=Valet 侍从、13=Reine 王后、14=Roi 国王 |

两个牌组共享同一套牌义（78 张完整中文关键词、正逆位）、同一批场景与交互；牌组只改变整副画风、历史题记、牌背与可用装帧。

## 📸 V8.0 实机验收截图

以下均来自断网无头 Chrome 的 V8.0 最终构建（1440×900；更多见 [docs/screenshots/v8.0](docs/screenshots/v8.0)）：

| 塔罗牌组 + 随牌组变化的装帧 | 马赛木刻 3D 抽牌（内嵌真迹） |
| --- | --- |
| ![牌组选择面板](docs/screenshots/v8.0/appearance-marseille.png) | ![马赛木刻抽牌](docs/screenshots/v8.0/marseille-reveal.png) |
| **原创星盘木刻牌背** | **全牌鉴赏 · 马赛木刻 78 张** |
| ![马赛牌背](docs/screenshots/v8.0/marseille-back.png) | ![马赛全牌鉴赏](docs/screenshots/v8.0/marseille-gallery.png) |
| **牌局中途切换牌组后重绘当前牌/牌阵** | **保留的 RWS 离线牌面包安装态** |
| ![牌局中切换](docs/screenshots/v8.0/live-switch-marseille.png) | ![RWS离线包](docs/screenshots/v8.0/offline-rws-installed.png) |

## ✨ V8.0 新特性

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
| 曲库 | 「♫ 我的曲库 / 本地曲库」添加或拖入音频；Esc 关闭弹窗/聚焦/鉴赏 |
| 鉴赏 | 开始页「浏览全牌阵」，可按大阿卡纳与四门筛选，跟随当前牌组 |

## 📦 离线资源与 Release

- **V8.0 单文件**：`tarot-vision-v8.0.html`（9,804,580 字节；SHA-256 `3814c8e9b5592bc77d1cb0257fa7e449c3abb54be3a768855b670f15a6a7e206`），内嵌完整马赛 78 张。
- **可选 RWS 离线包**：`tarot-vision-rws-offline-pack-v1.json`（4,864,996 字节；SHA-256 `f900fd874286c05abb44a7d007b6d0bab818f47a74d51d7986c2739e27953f94`）。只存本机，不上传。
- 两个附件、manifest 与校验文件都会随 `v8.0` GitHub Release 发布，由 tag 自动 Release 工作流构建/测试/上传。
- 手势模型仍需联网按需加载；核心鼠标玩法、合成声景、马赛全副牌与 RWS 离线包（若已安装）断网可用。

## 🗂️ 源文件 / 开发 / 构建

```text
tarot-vision/
├── index.html                         # 构建产物：V8.0 单文件（已跟踪，约 9.8MB）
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
│   └── fixtures/tagged.mp3            # 自制 ID3/封面音频测试素材
├── docs/
│   ├── ART-CREDITS.md                 # 第三方艺术来源与授权
│   ├── NEON-DECK-COST.md              # 方向 C 原创霓虹完整 78 张成本评估
│   └── screenshots/v8.0/              # 真机/无头浏览器验收截图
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
node scripts/release-check.mjs --tag v8.0
```

重建马赛资产（原始扫描约 130MB，不入库）：
`python scripts/build_marseille_assets.py --source <解压的720px原始PNG目录>`；来源与 SHA 详见 `src/decks/marseille/SOURCES.md` / `manifest.json`。
`npm run test:e2e` 先跑 V7/V8 RWS 全流程回归，再跑多牌库专项；CI 与 tag Release 均执行这两套 + 静态测试，Release 会同时附上 RWS 离线包与 `.sha256`。

### 发版规则（用户约定）

- **大版本 `X.0`**：新增核心功能/内容体系（V8.0 = 真正多牌库 + 完整马赛第二副牌）；**小版本 `X.Y`**：优化/修复（如 V7.1、V7.2）。每个交付版本单独提交、打 tag、发布 Release 并保留历史资产。
- 发布前：改版本/标题 → `npm run build` → 归档 `versions/v8.0-aurelia-duet.html` → 更新校验/CHANGELOG/README → `npm run release:check --tag v8.0` → push main+tag → Actions 自动 Release → 回读克隆/下载校验。

## 📜 版本归档

| 版本 | 类型 | 说明 |
| --- | --- | --- |
| V5.1 Clean & Divine | 原始起点快照 | 用户交付的 `tl3-12.html`，原字节保留，tag `v5.1-clean-divine` |
| V6.0 AURUM | 大版本 | 单文件可靠性重构、鼠标闭环、声景与牌背；tag `v6.0-aurum` |
| V7.0 AURELIA | 大版本 | 精确握拳净化、本地曲库、四境四装帧；tag `v7.0-aurelia` |
| V7.1 AURELIA | 小版本 | 返回主页/恢复/曲库 ID3/筛选/偏好/工程化；tag `v7.1` |
| V7.2 AURELIA | 修复 | 选项界面恢复系统指针、防穿透误触；tag `v7.2` |
| **V8.0 AURELIA DUET** | **大版本（当前）** | **真实多牌库 + 内嵌完整马赛木刻 78 张 + 保留 RWS 离线包**；tag `v8.0` |

完整 64 位校验见 [versions/SHA256SUMS.txt](versions/SHA256SUMS.txt)；每次变更见 [CHANGELOG.md](CHANGELOG.md)。`v8.0-demo.1` / `v8.0-demo.2` 是已舍弃的 ORACLE 实验预发布，保留仅作历史，不属 main 稳定线。

## 🔎 美术来源 / 版权

- **马赛塔罗**：Wikimedia Commons 公有领域 Tarot de Marseille 老牌扫描，经 [mixvlad/TarotCards](https://github.com/mixvlad/TarotCards) 固定 commit `1017b5b692d0466567d530cf627d2bafc848ca62` 的 `tarot/marseille/720px` 获取，逐张核对 git blob SHA 与源元数据 `license: Public domain`。完整来源页/每张映射见 [src/decks/marseille/SOURCES.md](src/decks/marseille/SOURCES.md)。部分大牌保留古典裸体（如星星/世界），这是历史原迹；若发行场景需要全年龄版，应做遮饰或调整牌表。
- **RWS 名画**：1909 Rider–Waite–Smith，Pamela Colman Smith，公有领域；经 `images.weserv.nl` 按需加载，离线包提供本地缓存。
- **程序化星盘牌背（马赛用）**：本项目原创 Canvas 绘制，不来自历史牌组扫描；不是对任何受版权保护牌背的复制。
- 代码 MIT；依赖 Three.js r160 MIT。

## 🧭 关于方向 C（原创星蚀霓虹线稿）

三套样张仍保留在独立提案目录 `tarot-vision-style-lab/`（不混入本发行物）。完整的 78 张制作成本、分阶段方案与建议见 [docs/NEON-DECK-COST.md](docs/NEON-DECK-COST.md)。
