# 能量皮肤设计说明

对标 [Google Design · Designing Google for the AI Era](https://design.google/library/google-ai-era-visual-identity) 的「能量」语言，但**只用在不挡 DSH 的地方**：正文、输入框、侧栏、毛玻璃全部留给 DSH 原生设计，皮肤只画在最底层（`z-index:0`，`pointer-events:none`）。

## 1. 三个可迁移的原则

1. **能量是状态，不是装饰。** 原文里能量的四种读法是 pulsing（待机）/ gathering presence（在听）/ shifting（在想）/ receding（想完了）。皮肤把这四拍映射成三档光强与一次鲸跃，不做无关的满屏动画。
2. **色相偏移，不是线性插值。** 两团光各自用「高明度配对 + 向色相偏移」的端点：红 `#ff4d6d` 向暖粉偏、蓝 `#2f7dff` 向电光青偏。交叠处用一个 `screen` 混合的青色高光（`#00e5d4`），这就是原文的 **1+1=3**——它只出现在两团光交汇的位置，而不是全屏铺一层青色。
3. **动效服务理解。** 鲸跃只在「这一轮回答落定」和「空态进入」时发生一次，其余时间光线以 26s/31s 的慢漂移呼吸；不做循环粒子。

## 2. 图层与状态

| 层 | 作用 | 数值 |
|---|---|---|
| `.en-base` | 深底 + 两团极暗的径向底光 | `#05060a` 起底 |
| `.en-layer.a` | 暖色能量团 | 26s 漂移，66px 模糊，`screen` |
| `.en-layer.b` | 冷色能量团 | 31s 漂移，66px 模糊，`screen` |
| `.en-cross` | 1+1=3 交叠高光 | 9s 呼吸；thinking 时 3.2s、responding 时提亮 |
| `.en-fish` | 像素鲸 + 水花 | 9×5 网格，6px 单元 |

`data-en` 状态与光强的对应：

- `idle`：默认强度，9s 呼吸。
- `thinking`：交叠高光加快到 3.2s、更亮，暗示「正在想」。
- `responding`：两层光提亮到 .78，高光接近满强，跟着 token 流推进。
- `ready`：高光回落，鲸跃一次，1.8s 后回 `idle`。

状态来源只有一个：`conversation.composer.dock` 插槽里读 `useProjection('tokenUsage')`，本轮 `outputTokens` 增长就进 `responding`，静默 1.1s 判定落定。拿不到 projection 时皮肤退回纯静态光层，不报错、不写任何 DSH 数据。

## 3. 鲸鱼（复用 DSH 头图技法，重画像素版）

DSH 新会话头图的鲸鱼不是 GIF，而是 **SMIL 对同一条 `<path>` 的 `d` 做形变**：`FISH_LOGO_PATH → HERO_SWIM_UP_PATH → FISH_LOGO_PATH → HERO_SWIM_DOWN_PATH → FISH_LOGO_PATH`，`keyTimes 0;0.35;0.55;0.75;1`、`dur 1.6s`、spline 缓动，配合 1.6s 的 CSS 摆动，产生「跃出」的错觉。

本皮肤**只迁移节律，不复制品牌字形**：像素鲸是原创的 9×5 方块组合，跃出用 CSS 位移 + 旋转（`1.15s`，`cubic-bezier(.22,.8,.3,1)`，上冲 104px、回落带 8° 甩尾），水花是三个延迟 0/60/120ms 的小方块。低端模式下不做位移，只做 450ms 的亮度闪，保证反馈仍在。

## 4. 省电档

| 档 | 光层 | 鲸跃 | 目标设备 |
|---|---|---|---|
| `full` | 双团漂移 + 全模糊 + 呼吸 | 位移 + 水花 | 桌面独显 |
| `balanced` | 模糊降到 44px、不透明度降，漂移保留 | 位移 + 水花 | 笔记本/触屏 |
| `low` | 动画全关，只留静态光晕 | 亮度闪 450ms | 手机、Linux 低配、电池 |

`auto` 判定顺序：`prefers-reduced-motion` → `pointer: coarse` → `hardwareConcurrency <= 4`。`prefers-reduced-motion` 为真时**任何档位**都不位移。

## 5. 独立运行

- 没有 `@beckchiang/dsh-skin-manager` 时，`client.js` 自己挂一层全屏 stage，开关是 `localStorage['dsh.energy.enabled']`（缺省开，写 `0` 关）。`window.__energySkin.enable()/disable()/leap()` 可以即时控制。
- 有管理器时只 `register()` 适配器，挂载/销毁/切档全交给宿主；发现宿主后先销毁自己的 stage，**绝不同时存在两套舞台**。
- 管理器的省电档通过 `setMode()` 和 `dsh-skin-mode` 事件同步；独立模式的档位读同一个 `dsh.skin.mode`。

## 6. 不做的事

- 不改 `#root` 结构、不给 `body` 加 `transform`/`filter`。
- 不接管滚动条、不覆盖 DSH 的毛玻璃与语义词表（14 个 alias token 一个不动）。
- 不复制 DeepSeek 品牌鲸鱼 path，不暗示官方关联。
