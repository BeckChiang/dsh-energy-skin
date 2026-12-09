# 第三方资源说明

## assets/breach-atlas.webp（鲸鱼帧图集）

- 来源：DeepSeek Harness 桌面端自带的官方首页动画资源
  `@deepseek-ai/dsh-client-ui-brand-official` 的 `breach-atlas.webp`（137 帧、192×108、12 列）。
- 用途：本皮肤把官方「鲸鱼跃出」的点阵动画移植到会话背景，图集按原样使用，未做二次修改。
- 归属：DeepSeek 品牌资源，版权属 DeepSeek。本仓库把它作为「在 DeepSeek Harness 内部运行的本机皮肤」的一部分随附。
- **发布提醒**：若要提交到公共插件市场，需先确认该品牌资源的分发许可；不确定时可在打包时移除 `assets/breach-atlas.webp` 并让 `WHALE_ATLAS_URL` 留空，皮肤会自动退回自绘像素鲸（`data-whale="fallback"` 路径）。
- 重建方式：`node scripts/build-atlas.mjs` 会把图集 base64 重新内联进 `client.js`。
