# Tarot de Marseille — 来源、历史映射与处理说明

本目录是 V8.0 内嵌的完整 **78 张马赛塔罗木刻** 牌组资产，与 `manifest.json` 一一对应。

## 来源与授权

- **图像**：Wikimedia Commons 的 **Tarot de Marseille — Single Cards** 公有领域扫描，LEQUART PARIS 历史老牌（可见牌面“LEQUART PARIS”边款）。
- **获取渠道**：[mixvlad/TarotCards](https://github.com/mixvlad/TarotCards)，路径 `tarot/marseille/720px/`。
- **固定版本**：commit `1017b5b692d0466567d530cf627d2bafc848ca62`（2026-12-23 获取；上游之后可能改动，本资产以该 commit 的 git blob SHA 为准）。
- **授权**：`tarot/marseille/metadata.json` 对每张牌标注 `license: Public domain`；例如：
  - `07_Le_Chariot.png` ← Commons `File:T7 Tarot.png`
  - `18_La_Lune.png` ← Commons `File:T18 Tarot.png`
  - `Cups03.png` ← Commons `File:3C Tarot.png`
  - 全部 78 张的 `source_file`、`source_url`、`license` 记录在原始 metadata 中；本仓库的获取/校对脚本以 git blob SHA（`blob <bytes>\\0<data>` 的 SHA-1）逐张校验下载数据。
- 上游仓库的代码为 MIT；牌组扫描按其 metadata 为 **Public domain**。历史牌面作者/年代以 Wikimedia Commons 各文件页说明为准。上线前若用于商业发行，建议对 Commons 授权页再做一次当时状态复核。
- **关于裸体**：原迹中部分大牌含传统古典裸体（例如 `17_L_Etoile`、`21_Le_Monde`）；本牌组忠实保留公有领域原画，不做裁切/涂抹。若需全年龄发行，应另行遮饰或替换这些牌。

## 历史牌序 → App 语义牌号

App 的牌号按 Rider–Waite 语义固定，牌组在取图时完成历史差异映射：

- **VIII / XI 对调**：马赛 `08_La_Justice.png`（正义 VIII）→ `ar11`；`11_La_Force.png`（力量/Force XI）→ `ar08`。
- **宫廷牌按实际扫描内容**：`11 = Cavalier（骑士）`、`12 = Valet（侍从）`、`13 = Reine（王后）`、`14 = Roi（国王）`。因此 app 的 `kn` 骑士 → 源文件 `*11`，`pa` 侍从 → `*12`，`qu` → `*13`，`ki` → `*14`。
- 其余大牌名与 RWS 语义一一对应（愚者…世界）；小牌 Ace–10 按点数对应 `01..10`，花色缩写：`wa` Wands 权杖、`cu` Cups 圣杯、`sw` Swords 宝剑、`pe` Pents 星币。

完整映射由 `scripts/build_marseille_assets.py` 的 `MAJOR_MAP/MINOR_MAP` 定义，并写入 `manifest.json` 的 `cards[].id/source`。

## 图像处理（不改变画风）

`scripts/build_marseille_assets.py` 将上游 720px PNG（约 1.5–1.8 MB/张，几何约 720×1355–1373）转为：

- 去除与图像边界连通的**中性灰扫描仪底色**（`sat<15 & mean>180` 的边界连通区域），保留旧纸、黑框与彩色画面；
- 缩至宽 **540px**，等比高度约 1010–1030px，保留透明圆角；
- 编码 **WebP quality 80 / method 6 / alpha_quality 90**；78 张合计 **6,652,116 字节**（约 6.34 MB）。

**没有**套用 RWS 的蓝紫/冷月/绯红滤镜，也没有重绘或 AI 放大。3D 主牌只额外做了深色旧皮革镶边与等比放置；全牌鉴赏/牌阵缩略图直接使用这些透明 WebP。`manifest.json` 记录每张的 `bytes`、优化后 `sha256`、`sourceSha256`。

## 牌背

马赛牌组使用的 **Astrolabe Woodcut** 牌背为 V8.0 原创 Canvas 矢量/程序化绘制（旧纸底、靛蓝星盘、十六芒罗盘、花环、赭红/旧金饰带），**不是**来自上述扫描或任何第三方牌背。随四境场景切换保持木刻牌背身份。

## 再生成

```bash
# 先按下文从固定 commit 下载 720px PNG 到任意目录（约130MB，不入库）
python scripts/build_marseille_assets.py --source path/to/marseille/720px
npm run build
npm test
```

上游文件列表和 SHA 记录可由 GitHub API `/repos/mixvlad/TarotCards/contents/tarot/marseille/720px?ref=<commit>` 与 git blobs API 重新获取；本资产是在 2026-12-23 通过该固定版本生成。
