# 🃏 塔罗·灵境 | Tarot Vision V7.2 · AURELIA

一个可以双击直接打开的沉浸式塔罗牌 Web 应用：**单 HTML、内嵌 Three.js、核心离线可用、无安装、无构建负担、无服务器**。鼠标是完整玩法，摄像头手势是可选增强。

> `main` 根目录的 [index.html](index.html) 是当前稳定版 **V7.2 AURELIA**。仓库原有 v5.0–v5.2 提交/标签与本轮 V5.1 → V6.0 → V7.0 → V7.1 → V7.2 快照全部保留，见 [版本归档](#-版本归档)。

## 🖱️ V7.2 更新（鼠标指针修复）

- **选项界面恢复系统指针**：在灵境外观、本地曲库、全牌鉴赏、鼠标模式的牌阵聚焦中，不再隐藏系统鼠标；弹窗背景、说明文字、滑杆、下拉框与按钮上都能明确看到指针位置（按钮为手型，文本/背景为默认箭头）。
- **关闭后自动回到牌桌光环**：关闭弹窗/鉴赏/聚焦后，鼠标模式恢复绿色光环并定位到最后一次指针位置，不需要移动一下鼠标才出现。
- **防止穿透误触**：弹窗打开期间鼠标移动、按下、双击不再驱动牌桌抽牌/翻牌；只有弹窗外的牌桌画面才显示自定义光环。
- 修复根因：自定义光环的层级低于弹窗被遮住，而 `body { cursor: none }` 又隐藏了系统指针，导致只在有 `cursor:pointer` 的按钮附近才看得到鼠标。

## ✨ V7.1 稳定版能力（优化小版本）

- **返回主页 & 牌局恢复**：游戏内「⌂ 主页」或按 `H` 回到开始界面，隐藏牌局、**停止摄像头/手势推理、暂停背景音乐**，但保留牌阵、牌面与日志；点「继续灵视」原样继续。
- **结束本次牌局**：回到主页后可显式结束，清空本次牌阵/日志，下次以全新状态开始。
- **曲库更完整**：读取 MP3 内嵌 ID3 元数据（歌名、歌手、专辑、封面），显示在“我的音乐”和曲目列表；支持拖拽文件添加、↑/↓ 手动排序、记住上次曲目/进度/循环与随机、刷新后恢复。
- **鉴赏筛选**：全部 78 / 大阿卡纳 22 / 权杖 14 / 圣杯 14 / 宝剑 14 / 星币 14 一键筛选。
- **手势引导**：摄像头预览叠加实时手部骨架与指尖标记，颜色反馈悬浮/捏合/握拳状态。
- **体验偏好**：可选省电性能模式（降低 DPR 与粒子数、停部分背景动画）和减少动态效果，立即生效并记忆。
- **工程化发布**：源码与发行物分离、确定性单文件构建、静态/完整性测试、零依赖无头 Chrome 端到端回归、GitHub Actions CI 与 tag 自动 Release。

## ✨ 稳定版完整能力

- **四款实体牌装帧** — 同一套 78 张 RWS 名画可切换星夜鎏金 / 羊皮古籍 / 月银水晶 / 绯红秘仪；三维牌在运行时逐张合成圆角牌基、嵌条、星钉、纸纹/丝绒光与色调，有牌身厚度和金属侧边。
- **四境联动场景** — 星夜神殿、月光森林、琥珀黄昏、深海圣所；换景联动深空、星云、星尘、标题、面板、解读浮台、光标与重绘牌背。
- **本地音乐曲库** — 多选或拖拽添加本地音频，播放/暂停、上下首、进度、列表/单曲循环、随机、移除、清空；IndexedDB 保存于本机浏览器，不上传。
- **精确握拳净化** — 聚焦三牌时四指全部折回收拢并连续保持约半秒才燃尽，松开立即取消；底部显示「还没握紧」与进度百分比。
- **鼠标优先** — 移动悬浮、单击翻牌、双击落定、右侧展开三牌、重新洗牌/净化均可纯鼠标完成；不自动请求摄像头。
- **可选手势** — 点击才按需加载 MediaPipe Hands，权限/网络失败自动回落鼠标；悬浮、捏合、握拳、挥手。
- **塔罗声景与 78 张解读** — Web Audio 算法混响、里拉/星铃/颂钵等纯合成；校订 78 张中文关键词；名画不可达时本地星象牌兜底。

## 🚀 使用方式

1. 下载 [index.html](index.html)，或从 [Releases](https://github.com/youxiao240388/tarot-vision/releases) 获取对应版本单文件。
2. 用现代 Edge / Chrome 直接打开，无需服务器。
3. 点击「开启灵视」用鼠标抽牌；想体验手势再点左栏「开启手势追踪（可选）」并允许摄像头。

| 输入 | 操作 |
| --- | --- |
| 鼠标 / 触控板 | 移动悬浮 → 单击翻开 → 再双击落定 → 点「命运牌阵」展开三牌 |
| 鼠标净化 | 左栏「重新洗牌」或聚焦页「燃尽旧牌 · 重新抽取」 |
| 返回 / 结束 | 左栏「⌂ 主页」或 `H`；在主页可「继续灵视」或「结束本次牌局」 |
| 手势 | 悬浮移牌 → 捏合翻牌 → 握拳落定 → 左右挥手聚焦/返回 |
| 手势净化 | 聚焦视图四指完全收拢到掌心并保持约 0.5 秒；底部显示进度，松开取消 |
| 外观 | 「✦ 灵境外观」切换场景、牌面、省电/减少动态 |
| 曲库 | 「♫ 我的曲库 / 本地曲库」添加或拖入本地音频；Esc 关闭弹窗/聚焦/鉴赏 |
| 鉴赏 | 开始页「全牌鉴赏」，可按大阿卡纳与四门筛选 |

## 🛠️ 工程结构与本地开发

```text
tarot-vision/
├── index.html                         # 构建产物：最新可双击单文件（已跟踪）
├── build-manifest.json                # 版本、字节数、SHA-256、输入哈希
├── package.json / package-lock.json   # 脚本与可复现安装；运行时/构建均零第三方 npm 依赖
├── src/
│   ├── template.html                  # 可直接编辑的 HTML/CSS 骨架与内联占位符
│   ├── app.js                         # 应用逻辑（音频/牌库/交互/主题/曲库）
│   └── vendor/three.min.js            # 内嵌 Three.js r160（MIT）
├── scripts/
│   ├── build.mjs                      # Node>=20 确定性单文件构建：npm run build / build:check
│   └── release-check.mjs              # Tag、版本、manifest、归档资产一致性门禁
├── tests/
│   ├── static.test.mjs                # node:test 静态、构建复现、旧快照字节完整性
│   ├── e2e.mjs                        # 零 npm 依赖的无头 Chrome CDP 回归（网络全断）
│   └── fixtures/tagged.mp3            # 自制带 ID3/封面测试音频
├── .github/workflows/
│   ├── ci.yml                         # push/PR：构建检查、测试、离线浏览器回归、截图 artifact
│   └── release.yml                    # 推 v* tag：门禁 → 测试 → gh release create
├── versions/                          # 不可变版本快照、SHA256SUMS、归档说明
├── CHANGELOG.md / README.md / LICENSE
```

常用命令（Node 20+，无需 `npm install` 运行时包）：

```bash
npm run build              # src → index.html + build-manifest.json
npm run build:check        # 校验已提交 index 与源码一致（CI 门禁）
npm test                   # 静态与旧快照完整性
npm run test:e2e           # 本机 Chrome/Edge 无头端到端（可设 CHROME_PATH；E2E_SCREENSHOTS=1 留存截图）
npm run verify             # build:check + npm test
node scripts/release-check.mjs --tag v7.2
```

E2E 使用 Node 22 内置 `WebSocket` 直接讲 Chrome DevTools Protocol，不需要 Playwright/Puppeteer；浏览器内阻断外网以验证核心离线路径。GitHub Actions 的 `Release` 工作流对每个 `v*` tag 自动验证并创建 Release；带连字符的 tag（如预发布 demo）会自动标记为 prerelease。

### 发版规则

- **大版本 `X.0`**：新增核心功能/内容体系；**小版本 `X.Y`**：优化、修复或体验增强。
- 每交付一个版本：更新 `package.json` 版本/标题 → `npm run build` → 归档 `versions/<tag>-<codename>.html` → 更新 `SHA256SUMS.txt`、`CHANGELOG.md`、本 README → 通过 `npm run release:check` → 提交并推 `main` 与 annotated tag → Actions 自动创建 Release，最后回读校验远端。

## 📁 版本归档

| 版本 | 仓库文件 | 字节数 | SHA-256 | Tag / Release |
| --- | --- | ---: | --- | --- |
| V5.1 Clean & Divine（交付起点原始快照） | [v5.1-clean-divine.html](versions/v5.1-clean-divine.html) | 60,075 | `AF5D85DB…DDEB565353` | `v5.1-clean-divine` |
| V6.0 AURUM | [v6.0-aurum.html](versions/v6.0-aurum.html) | 790,448 | `0F0C383B…C74550E3E290` | `v6.0-aurum` |
| V7.0 AURELIA | [v7.0-aurelia.html](versions/v7.0-aurelia.html) | 869,821 | `039A45F4…F4FEA6EB0A43` | `v7.0-aurelia` |
| V7.1 AURELIA | [v7.1-aurelia.html](versions/v7.1-aurelia.html) | 892,927 | `9857cc80…ea6deb97434ffb` | `v7.1` |
| **V7.2 AURELIA（当前稳定版）** | [v7.2-aurelia.html](versions/v7.2-aurelia.html) · [index.html](index.html) | 见 `build-manifest.json` | 见 `versions/SHA256SUMS.txt` | `v7.2` |

**关于历史线：** 仓库原有 v5.0–v5.2 提交/标签保持不动（`v5.2` 仍指向旧版 `index.html` 的提交 `0df97a7`）。`v5.1-clean-divine` 是本轮 AI 改造前收到的原始 `tl3-12.html` 字节级快照，与原有 tag `v5.1` 并非同一份文件；V6/V7 从该起点继续演进。完整 64 位校验见 [versions/SHA256SUMS.txt](versions/SHA256SUMS.txt)。

## 📄 许可证

MIT License，见 [LICENSE](LICENSE)。内嵌 Three.js 同为 MIT；RWS 塔罗画作使用公有领域图像；测试用 MP3 为脚本自合成、无第三方录音。
