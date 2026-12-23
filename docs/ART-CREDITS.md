# 美术来源与授权 · V8.0 AURELIA DUET

## 1. 马赛塔罗木刻（内嵌，`src/decks/marseille/`）

- **作品**：Tarot de Marseille，LEQUART PARIS 历史牌组扫描（公有领域）。
- **一手来源**：Wikimedia Commons — Tarot de Marseille (Single Cards)。上游整理仓库为 [mixvlad/TarotCards](https://github.com/mixvlad/TarotCards)，固定 commit `1017b5b692d0466567d530cf627d2bafc848ca62`，路径 `tarot/marseille/720px`。
- **授权依据**：该仓库 `tarot/marseille/metadata.json` 对全部 78 张标注 `license: Public domain`；其仓库代码为 MIT，但牌组扫描独立标为 Public Domain。
- **校验**：下载的 78 个上游 PNG 均验证文件字节数与 GitHub git blob SHA（`blob <len>\\0<content>` 的 SHA-1）一致；优化后的 WebP 逐张 SHA-256 记录在 `src/decks/marseille/manifest.json`。源文件元数据详情与历史牌序映射见 `src/decks/marseille/SOURCES.md`。
- **处理**：只去除与边界连通的中性灰扫描仪底色、缩到540px、透明圆角、WebP压缩；未调色、未重绘、未AI放大。3D 正面额外加深色皮革镶边；原画本身的法文题记保留。
- **裸体说明**：原牌组中部分大牌（如 XVII 星星、XXI 世界）为传统裸体人物；V8.0 保留历史原貌。若发行场景需要全年龄版，应另行审查/遮饰或调整牌表。

## 2. 韦特–史密斯 RWS 名画（RWS 牌组）

- 1909 Rider–Waite–Smith tarot，artwork by Pamela Colman Smith，公有领域。
- 运行时从 sacred-texts.com 的公有领域图像经 `images.weserv.nl` 缩放/WebP 按需读取。
- 可选离线包 `packs/rws-offline-pack-v1.json` 仅缓存同一组 78 张图像，供用户本机离线使用；来源说明嵌入包内 `license` 字段。

## 3. 程序化视觉与牌背

- V7 四境牌背、V8 马赛 **Astrolabe Woodcut** 牌背、RWS 四款运行时装帧、渐变/粒子/光环/UI 等均由本项目 Canvas/Three.js/CSS 代码原创绘制。
- 马赛牌背不使用任何历史牌背扫描或第三方受版权保护的牌背设计。

## 4. 代码依赖与字体

- Three.js r160，MIT，内嵌 `src/vendor/three.min.js`（版权与许可随其头部保留）。
- 项目自身代码 MIT，见 `LICENSE`。
- 界面与牌面运行时使用本机常见字体（Constantia / Palatino / Microsoft YaHei / Bahnschrift 等）；未分发字体文件。马赛原画的印刷字是扫描的一部分，不涉及字体再分发。
- 方向 C 样张目录 `tarot-vision-style-lab/` 是独立选型资料，不随 V8.0 运行/离线包分发；其中霓虹样张为本项目原创，穆夏风底图为 AI 概念稿且授权待确认，详见该目录 README。
