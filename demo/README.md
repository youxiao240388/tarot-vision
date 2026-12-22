# ORACLE LAB 实验资产说明

本目录只属于 `experiment/v8-oracle-demo`（当前预发布 `v8.0-demo.2`；`v8.0-demo.1` 保留作历史），不属于 V7.2 稳定发行物。

| 文件 | 用途 |
| --- | --- |
| `tarot-vision-v8.0-demo.2.html` | 当前可双击运行的完整单文件 demo（含鼠标指针修复），与根 `index.html` 字节一致 |
| `tarot-vision-v8.0-demo.1.html` | 上一版 demo 历史快照 |
| `tarot-vision-offline-pack-v8.0-demo.1.json` | 可选的 78 张牌面离线包（WebP base64 + 单张 SHA-256；数据与格式未变，沿用 v8.0-demo.1 文件名） |
| `SHA256SUMS.txt` | 上述两份资产的 SHA-256 |
| `screenshots/` | 断网无头 Chrome 端到端回归中截取的评估图 |

## 离线牌面包

- 格式标识 `tarot-vision-offline-pack`，版本 1，78 个键与 `TAROT_DECK` id 一一对应（`ar00`–`ar21`、`wa/cu/sw/pe` 各 14 张）。
- 合法载荷：每张 `RIFF....WEBP`，原图合计约 3.64MB；JSON 约 4.86MB。
- 版权：Rider–Waite–Smith 1909 塔罗画作由 Pamela Colman Smith 创作，在美国属公有领域；取自 sacred-texts.com，经 images.weserv.nl 缩到 400px 宽并转 WebP。本仓库仅作可选离线缓存，不主张新增版权。
- 重建：`python scripts/build_offline_pack.py --workers 8`（需要 `requests` 与网络；只做资产打包，不是应用运行时依赖）。
- 导入后只存用户浏览器 IndexedDB；无遥测、无上传。移除按钮会 revoke `blob:` URL 并删除记录。

## 验证

```bash
npm test             # 构建确定性、demo 标记、离线包 78×RIFF/WEBP/SHA、稳定版归档完整性
npm run test:e2e     # 断网无头 Chrome：牌阵提问、抽满固定牌阵、深度/引导解读、离线包全流程
```

测试音频/图片来源、局限与评估问题见仓库根 [README](../README.md)。
