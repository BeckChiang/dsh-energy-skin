# @beckchiang/dsh-energy-skin

给 [DeepSeek Harness](https://github.com/deepseek-ai) 的「能量」皮肤：半透明光层 + 色相偏移的 1+1=3 交叠高光 + 一条回答落定时跃出的像素鲸。灵感来自 [Google Design · Designing Google for the AI Era](https://design.google/library/google-ai-era-visual-identity)，但严格让出 DSH 自己的正文、输入框和毛玻璃——皮肤只画在 `z-index:0` 的最底层。

- **独立运行**：不装任何管理器也能用，开关是 `localStorage['dsh.energy.enabled']`。
- **接入管理器**：装了 [`@beckchiang/dsh-skin-manager`](https://github.com/BeckChiang/dsh-skin-manager) 时自动注册，启停和省电档在「设置 → 皮肤」里统一切换。
- **三档省电**：`full` / `balanced` / `low`，`low` 零常驻动画，手机与 Linux 低配可用；`prefers-reduced-motion` 优先。

设计细节见 [docs/DESIGN.md](docs/DESIGN.md)。

## 安装

```bash
# 从本地源码安装（DSH profile 里登记为 link 依赖）
plugin_manager install_bundle <工作区绝对路径>/plugins/energy-skin
```

或直接安装 npm 包（发布后）：

```bash
npm i @beckchiang/dsh-energy-skin
```

`package.json` 的 `dsh` 字段声明了 `bundle.patch` 与 `client.platform: web`，DSH 重新加载页面后生效。

## 使用

### 独立模式

装好即生效（缺省开启）。常用开关：

```js
// 浏览器控制台
window.__energySkin.disable()   // 写 dsh.energy.enabled='0'，下次加载不起效
window.__energySkin.enable()
window.__energySkin.leap()      // 手动让鲸鱼跃一次，方便调试
```

关掉后刷新页面即回到原生外观。管理器在场时它不再自挂舞台（避免两套背景重叠），由管理器决定。

### 接入管理器

1. 安装 [`@beckchiang/dsh-skin-manager`](https://github.com/BeckChiang/dsh-skin-manager)。
2. 设置 → 皮肤 → 「能量（Google AI 时代）」→ 启用。
3. 同一面板里切 `auto / full / balanced / low`；`auto` 会按设备能力判定。

### 省电档

| 档 | 适用 | 表现 |
|---|---|---|
| `full` | 桌面独显 | 双光团漂移 + 交叠高光呼吸 + 鲸跃（位移+水花） |
| `balanced` | 笔记本/触屏 | 模糊与不透明度降低，漂移保留 |
| `low` | 手机、Linux 低配、电池 | 静态光晕，无漂移；鲸跃退化为 450ms 亮度闪 |

## 开发

```bash
node test/smoke.mjs   # 19 项冒烟，零依赖，不需要浏览器
```

冒烟覆盖：独立模式挂载、关闭键生效、宿主注册不抢舞台、`mount → setMode → pulse → ready → idle → destroy` 链路。

## 约定

- 舞台由宿主提供时**只往里面画**，不自己 `insertBefore` 全屏节点。
- 所有 DOM / storage 调用都包了 `try/catch`：皮肤出错只影响背景，不影响 DSH。
- 不读取会话正文，`tokenUsage` 只取 `outputTokens` 的数值用于驱动状态。

## License

MIT © BeckChiang。像素鲸为本项目原创绘制；「跃出」节律参考 DSH 新会话头图的 SMIL 形变技法，未复制其品牌字形，与 DeepSeek 官方无关联。
