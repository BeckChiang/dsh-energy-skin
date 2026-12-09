# Changelog

## 0.2.1 (2026-12-09)

- 背景不再只有两团光：四层漂移光（a/b/c/d）、旋转光带、细点阵、6 个上浮光点，色相随时间轻微摆动（`hue-rotate`），交叠高光会缓慢游走。
- 深浅色各自一套调色板：浅色用高明度低饱和、`normal` 混合，深色用电光色相、`screen` 混合；鲸鱼颜色跟随主题（`--en-fish`）。
- 新增「鲸鱼大小」调节（0.5–2.0x，写 `localStorage dsh.energy.fish`，切换即时重排）。
- 状态更明显：思考时四层光提速并变亮，回答时光斑更亮、光带转快，落定时交叠出第三种颜色。
- 省电档与「减少动态效果」下只保留静态渐变与鲸鱼闪烁，不跑帧。

## 0.2.0 (2026-12-09)

- 深浅色适配：皮肤底色、光斑混合模式、鲸鱼画布颜色都跟随 DSH 主题（浅色不再是一片黑底）。
- 设置面板重做：CSS 变量取色，随主题切换；新增「鲸鱼跃出」开关、「恢复默认」、配色与舞台状态行。
- 界面浓淡范围从 35–95 放宽到 5–100，滑块右侧实时显示数值。
- 浮动按钮换成图形图标（四角星 + 光点，跟随主题着色），不再用汉字「能」。

本项目遵循 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本号用语义化版本。

## [0.1.0] - 2026-12-09

首个版本：Google「能量」风格的 DSH 皮肤。

### 新增

- 三层能量舞台：暖/冷双光团（26s / 31s 漂移）+ `screen` 混合的 1+1=3 青色交叠高光。
- 四态状态机（`idle / thinking / responding / ready`），由 `conversation.composer.dock` 插槽的 `tokenUsage.outputTokens` 驱动，静默 1.1s 判定回答落定。
- 像素鲸（9×5 网格）与三粒水花：回答落定与空态进入时跃一次；节律参考 DSH 新会话头图的 SMIL 形变技法，字形为原创重绘。
- 三档省电 `full / balanced / low`，`auto` 按 `prefers-reduced-motion` → `pointer: coarse` → 核数判定；`low` 档零常驻动画。
- 独立运行：无管理器时自挂全屏 stage，开关 `localStorage['dsh.energy.enabled']`，`window.__energySkin` 提供 enable/disable/leap。
- 接入 `@beckchiang/dsh-skin-manager` 的 `__DSHSkinHost` 契约：只 `register()`，挂载/销毁/切档交给宿主，发现宿主即销毁自己的舞台。
- `node test/smoke.mjs`：19 项零依赖冒烟。
