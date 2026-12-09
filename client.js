// 客户端模块会被拼进同一个 bundle：整体包进 IIFE，避免顶层声明与其他插件重名。
(function () {
// Client half of @beckchiang/dsh-energy-skin.
//
// 设计目标（详见 docs/DESIGN.md）：
//   · 把「能量」当成唯一隐喻：半透明光层 + 色相偏移的 1+1=3 交叠高光，不用满屏
//     装饰；DSH 自己的正文/输入框/毛玻璃全部原样保留，皮肤只画在最底层。
//   · 重用 DSH 新会话头图「鲸鱼跃出」的技法（1.6s 的形变/摆动节律），换成像素鲸，
//     在每次回答落定时跃一次，空态进入时也跃一次。
//   · 三档省电：full / balanced / low。low 档零常驻动画，只留静态光晕与一次性的
//     淡入——移动端、Linux 低配、电池模式都可用。
//
// 运行方式：
//   1. 有 @beckchiang/dsh-skin-manager 时：register 一份适配器，挂载/销毁/切档
//      全交给宿主（契约见 skin-manager 的 docs/CONTRACT.md）。
//   2. 没有管理器时：独立模式自己挂一层 stage；开关是 localStorage
//      `dsh.energy.enabled`（缺省开，写 '0' 关）。两者不会同时存在。
//
// 所有 DOM / storage / 回调都包了 try/catch：皮肤坏掉也不能影响 DSH 本身。

const MODULE_ID = '@beckchiang/dsh-energy-skin'
const SKIN_ID = 'energy'
const SKIN_NAME = '能量（Google AI 时代）'
const SKIN_VERSION = '0.1.2'
const ENABLED_KEY = 'dsh.energy.enabled'
const TINT_KEY = 'dsh.energy.tint'
const STYLE_ID = 'dsh-energy-skin-css'

// 9×5 像素鲸：'#' 身体、'o' 眼睛、'.' 透明。朝右，尾巴在左。
const PIXEL_ROWS = ['#........', '##..###..', '#########', '.###o###.', '..#####..']

const CSS = [
  '.en-root{position:absolute;inset:0;overflow:hidden;pointer-events:none;contain:layout paint;z-index:0;isolation:isolate;',
  'background:radial-gradient(120% 90% at 15% 8%,#1a0f2c 0%,transparent 55%),radial-gradient(120% 100% at 88% 12%,#04222f 0%,transparent 62%),#05060a}',
  '.en-layer{position:absolute;inset:-25%;filter:blur(64px);opacity:.5;mix-blend-mode:screen;will-change:transform,opacity}',
  '.en-layer.a{background:radial-gradient(34% 30% at 30% 36%,#ff4d6d 0%,rgba(255,77,109,0) 70%);animation:en-drift-a 26s ease-in-out infinite}',
  '.en-layer.b{background:radial-gradient(40% 34% at 70% 56%,#2f7dff 0%,rgba(47,125,255,0) 70%);animation:en-drift-b 31s ease-in-out infinite}',
  '.en-cross{position:absolute;inset:0;mix-blend-mode:screen;opacity:.55;filter:blur(46px);',
  'background:radial-gradient(26% 22% at 52% 46%,rgba(0,229,212,.5) 0%,rgba(0,229,212,0) 72%);animation:en-breathe 9s ease-in-out infinite}',
  '.en-root[data-en="thinking"] .en-cross{animation-duration:3.2s;opacity:.72}',
  '.en-root[data-en="thinking"] .en-layer{opacity:.62}',
  '.en-root[data-en="responding"] .en-layer{opacity:.78}',
  '.en-root[data-en="responding"] .en-cross{opacity:.95;filter:blur(34px)}',
  '.en-root[data-en="ready"] .en-cross{opacity:.85}',
  '.en-fish{position:absolute;left:50%;bottom:7%;width:0;height:0}',
  '.en-whale{display:grid;grid-template-columns:repeat(9,6px);grid-auto-rows:6px;color:#e6f6ff;opacity:.85;',
  'filter:drop-shadow(0 0 12px rgba(0,229,212,.4));translate:-50% 0}',
  '.en-whale i{display:block;width:6px;height:6px}',
  '.en-whale i.b{background:currentColor}',
  '.en-whale i.e{background:#04121c}',
  '.en-splash{position:absolute;left:50%;bottom:0;width:0;height:0;translate:-50% 0}',
  '.en-splash i{position:absolute;width:5px;height:5px;background:#9fe9ff;opacity:0}',
  '@keyframes en-drift-a{0%,100%{transform:translate3d(-2%,1%,0) scale(1)}50%{transform:translate3d(4%,-3%,0) scale(1.08)}}',
  '@keyframes en-drift-b{0%,100%{transform:translate3d(3%,-2%,0) scale(1.05)}50%{transform:translate3d(-3%,3%,0) scale(1)}}',
  '@keyframes en-breathe{0%,100%{opacity:.45;transform:scale(1)}50%{opacity:.8;transform:scale(1.06)}}',
  '@keyframes en-leap{0%{translate:0 0;rotate:0deg;opacity:0}12%{opacity:1}45%{translate:0 -92px;rotate:-12deg}',
  '60%{translate:0 -104px;rotate:-4deg}85%{translate:0 0;rotate:8deg;opacity:1}100%{opacity:0}}',
  '@keyframes en-splash{0%{opacity:0;transform:translate(0,0)}20%{opacity:.9}100%{opacity:0;transform:translate(var(--dx),-18px)}}',
  '.en-fish--leap .en-whale{animation:en-leap 1.15s cubic-bezier(.22,.8,.3,1)}',
  '.en-fish--leap .en-splash i{animation:en-splash .8s ease-out}',
  '.en-splash i:nth-child(1){--dx:-14px;animation-delay:0s}',
  '.en-splash i:nth-child(2){--dx:0px;animation-delay:.06s}',
  '.en-splash i:nth-child(3){--dx:14px;animation-delay:.12s}',
  '.en-root[data-en-mode="balanced"] .en-layer{filter:blur(44px);opacity:.42}',
  '.en-root[data-en-mode="balanced"] .en-cross{filter:blur(40px)}',
  '.en-root[data-en-mode="low"] .en-layer,.en-root[data-en-mode="low"] .en-cross{animation:none;filter:blur(40px);opacity:.34}',
  '.en-root[data-en-mode="low"] .en-cross{opacity:.3}',
  '.en-root[data-en-mode="low"] .en-whale{filter:none;opacity:.62}',
  '.en-root[data-en-mode="low"] .en-fish--leap .en-whale{animation:en-blink .45s ease-out}',
  '.en-root[data-en-mode="low"] .en-fish--leap .en-splash i{animation:none}',
  '@keyframes en-blink{0%{opacity:.2}40%{opacity:.9}100%{opacity:.62}}',
  '.en-root[data-en-motion="off"] .en-layer,.en-root[data-en-motion="off"] .en-cross{animation:none}',
  '.en-root[data-en-motion="off"] .en-fish--leap .en-whale{animation:en-blink .5s ease-out}',
  '.en-root[data-en-motion="off"] .en-fish--leap .en-splash i{animation:none}',
].join('')

function safe(fn, fallback) {
  try {
    return fn()
  } catch (_) {
    return fallback
  }
}

function ensureStyle(doc) {
  return safe(() => {
    if (doc.getElementById(STYLE_ID)) return true
    const style = doc.createElement('style')
    style.setAttribute('id', STYLE_ID)
    style.dataset = style.dataset || {}
    style.setAttribute('data-plugin', 'dsh-energy-skin')
    style.textContent = CSS
    doc.head.appendChild(style)
    return true
  }, false)
}

function readChoice(win) {
  return safe(() => {
    const raw = win.localStorage.getItem('dsh.skin.mode')
    return raw === 'full' || raw === 'balanced' || raw === 'low' ? raw : 'auto'
  }, 'auto')
}

function detectMode(win) {
  return safe(() => {
    const choice = readChoice(win)
    if (choice !== 'auto') return choice
    if (win.matchMedia && win.matchMedia('(prefers-reduced-motion: reduce)').matches) return 'low'
    if (win.matchMedia && win.matchMedia('(pointer: coarse)').matches) return 'low'
    const cores = win.navigator && win.navigator.hardwareConcurrency
    if (typeof cores === 'number' && cores <= 4) return 'balanced'
    return 'full'
  }, 'balanced')
}

function prefersReducedMotion(win) {
  return safe(() => Boolean(win.matchMedia && win.matchMedia('(prefers-reduced-motion: reduce)').matches), false)
}

/** 在给定容器里铺一层能量舞台，返回句柄（destroy / setMode / leap / setState）。 */
function createSurface(doc, win, container, ctx) {
  const root = doc.createElement('div')
  root.setAttribute('class', 'en-root')
  root.setAttribute('data-en', 'idle')

  const base = doc.createElement('div')
  base.setAttribute('class', 'en-base')
  root.appendChild(base)

  for (const name of ['a', 'b']) {
    const layer = doc.createElement('div')
    layer.setAttribute('class', 'en-layer ' + name)
    root.appendChild(layer)
  }

  const cross = doc.createElement('div')
  cross.setAttribute('class', 'en-cross')
  root.appendChild(cross)

  const fish = doc.createElement('div')
  fish.setAttribute('class', 'en-fish')
  const whale = doc.createElement('div')
  whale.setAttribute('class', 'en-whale')
  for (const row of PIXEL_ROWS) {
    for (const cell of row) {
      const dot = doc.createElement('i')
      if (cell === '#') dot.setAttribute('class', 'b')
      else if (cell === 'o') dot.setAttribute('class', 'e')
      whale.appendChild(dot)
    }
  }
  const splash = doc.createElement('div')
  splash.setAttribute('class', 'en-splash')
  for (let i = 0; i < 3; i += 1) splash.appendChild(doc.createElement('i'))
  fish.appendChild(whale)
  fish.appendChild(splash)
  root.appendChild(fish)
  container.appendChild(root)

  let mode = ctx && ctx.mode ? ctx.mode : detectMode(win)
  let motionOff = Boolean(ctx && ctx.reducedMotion) || prefersReducedMotion(win)
  let leapTimer = 0
  let destroyed = false

  function applyAttrs() {
    if (destroyed) return
    root.setAttribute('data-en-mode', mode)
    root.setAttribute('data-en-motion', motionOff ? 'off' : 'on')
  }

  function leap() {
    if (destroyed || mode === 'low' || motionOff) {
      // 低端/无障碍路径不做位移，只闪一下，保证「回答落定」有可感知反馈。
      root.setAttribute('data-en', 'ready')
      win.setTimeout(() => safe(() => root.setAttribute('data-en', 'idle')), 620)
      return
    }
    if (leapTimer) win.clearTimeout(leapTimer)
    safe(() => fish.setAttribute('class', 'en-fish en-fish--leap'))
    leapTimer = win.setTimeout(() => {
      leapTimer = 0
      safe(() => fish.setAttribute('class', 'en-fish'))
    }, 1250)
  }

  function setMode(next) {
    if (next !== 'full' && next !== 'balanced' && next !== 'low') return false
    mode = next
    applyAttrs()
    return true
  }

  function setState(next) {
    if (destroyed) return
    safe(() => root.setAttribute('data-en', next))
  }

  applyAttrs()

  return {
    root,
    setMode,
    setState,
    leap,
    getMode: () => mode,
    destroy() {
      destroyed = true
      if (leapTimer) safe(() => win.clearTimeout(leapTimer))
      safe(() => {
        if (root.parentNode) root.parentNode.removeChild(root)
      })
    },
  }
}

/** 状态机：tokenUsage 增长 → responding；静默 1.1s → ready + 鲸跃；再 1.8s → idle。 */
function createMachine(surface, win) {
  let last = 0
  let quiet = 0
  let settle = 0

  function clearTimers() {
    if (quiet) safe(() => win.clearTimeout(quiet))
    if (settle) safe(() => win.clearTimeout(settle))
    quiet = 0
    settle = 0
  }

  function pulse(tokens) {
    const n = typeof tokens === 'number' && tokens > 0 ? tokens : 0
    if (n <= last) return
    last = n
    surface.setState('responding')
    clearTimers()
    quiet = win.setTimeout(() => {
      quiet = 0
      surface.setState('ready')
      surface.leap()
      settle = win.setTimeout(() => {
        settle = 0
        surface.setState('idle')
      }, 1800)
    }, 1100)
  }

  function thinking() {
    surface.setState('thinking')
  }

  return {
    pulse,
    thinking,
    reset() {
      last = 0
      clearTimers()
      surface.setState('idle')
    },
    stop: clearTimers,
  }
}

/**
 * 表面层。画布底色由管理器让成透明后，如果界面面板仍按主题 token 画不透明底，
 * 舞台就会被整片盖住——这正是「挂上了但看不见」的成因。这里把最外层的界面
 * 表面换成半透明染色（和海洋皮肤同一思路，但更轻、更暗，适配能量的近黑底）。
 */
const SURFACE_ID = 'dsh-energy-surfaces'
const PANEL_ID = 'dsh-energy-panel'
const BUTTON_ID = 'dsh-energy-button'
const PANEL_STYLE_ID = 'dsh-energy-panel-css'

const PANEL_CSS = [
  '#dsh-energy-button{position:fixed;right:20px;bottom:20px;width:26px;height:26px;border-radius:999px;',
  'border:1px solid rgba(150,200,255,.32);background:rgba(12,15,20,.86);color:#cfe7ff;font:600 12px/1 ui-sans-serif,system-ui;',
  'cursor:pointer;z-index:6002;display:grid;place-items:center;backdrop-filter:blur(8px);box-shadow:0 6px 20px rgba(0,0,0,.35)}',
  '#dsh-energy-button:hover{border-color:rgba(190,225,255,.6);color:#fff}',
  '#dsh-energy-panel{position:fixed;right:20px;bottom:56px;width:268px;padding:14px 14px 12px;border-radius:14px;',
  'border:1px solid rgba(140,185,235,.24);background:rgba(9,12,16,.94);color:#dbe7f2;',
  'font:12.5px/1.6 ui-sans-serif,system-ui;z-index:6002;display:none;backdrop-filter:blur(14px);box-shadow:0 18px 50px rgba(0,0,0,.5)}',
  '#dsh-energy-panel.open{display:block}',
  '#dsh-energy-panel .en-p-title{display:flex;align-items:center;justify-content:space-between;font-weight:600;color:#f2f6fb}',
  '#dsh-energy-panel .en-p-title small{font-weight:400;color:#8ea6bd}',
  '#dsh-energy-panel .en-p-row{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:10px}',
  '#dsh-energy-panel .en-p-seg{display:flex;gap:4px}',
  '#dsh-energy-panel .en-p-seg button{padding:3px 8px;border-radius:7px;border:1px solid rgba(150,190,230,.24);',
  'background:transparent;color:#b9cddf;font:12px/1.4 inherit;cursor:pointer}',
  '#dsh-energy-panel .en-p-seg button.on{background:rgba(120,190,255,.18);border-color:rgba(160,215,255,.5);color:#eaf5ff}',
  '#dsh-energy-panel .en-p-act{padding:4px 10px;border-radius:8px;border:1px solid rgba(150,190,230,.26);',
  'background:rgba(255,255,255,.04);color:#dbe7f2;font:12px/1.4 inherit;cursor:pointer}',
  '#dsh-energy-panel .en-p-act:hover{background:rgba(120,190,255,.16)}',
  '#dsh-energy-panel .en-p-note{margin-top:10px;color:#8ea6bd;font-size:11.5px;line-height:1.55}',
  '#dsh-energy-panel .en-p-state{margin-top:8px;color:#7f97ad;font-size:11.5px;word-break:break-all}',
].join('')

function ensurePanelStyle(doc) {
  safe(() => {
    if (doc.getElementById(PANEL_STYLE_ID)) return
    const style = doc.createElement('style')
    style.setAttribute('id', PANEL_STYLE_ID)
    style.textContent = PANEL_CSS
    ;(doc.head || doc.documentElement).appendChild(style)
  })
}

const MODE_LABELS = { full: '完整', balanced: '均衡', low: '省电' }

/**
 * 和海洋皮肤同一位置的浮动设置按钮：切省电档、手动跃一次、看挂载现场。
 * 开关不在这里硬切挂载（会被管理器的生命周期覆盖），只做「停用并刷新」。
 */
function createPanel(doc, win, api) {
  return safe(() => {
    if (doc.getElementById(PANEL_ID)) return null
    ensurePanelStyle(doc)

    const button = doc.createElement('button')
    button.id = BUTTON_ID
    button.type = 'button'
    button.title = '能量皮肤设置'
    button.textContent = '能'

    const panel = doc.createElement('div')
    panel.id = PANEL_ID

    const title = doc.createElement('div')
    title.className = 'en-p-title'
    const t1 = doc.createElement('span')
    t1.textContent = '能量皮肤'
    const t2 = doc.createElement('small')
    t2.textContent = 'v' + SKIN_VERSION
    title.appendChild(t1)
    title.appendChild(t2)
    panel.appendChild(title)

    const modeRow = doc.createElement('div')
    modeRow.className = 'en-p-row'
    const modeLabel = doc.createElement('span')
    modeLabel.textContent = '省电档'
    const seg = doc.createElement('div')
    seg.className = 'en-p-seg'
    const modeButtons = {}
    for (const mode of ['full', 'balanced', 'low']) {
      const b = doc.createElement('button')
      b.type = 'button'
      b.textContent = MODE_LABELS[mode]
      b.addEventListener('click', () => api.setMode(mode))
      seg.appendChild(b)
      modeButtons[mode] = b
    }
    modeRow.appendChild(modeLabel)
    modeRow.appendChild(seg)
    panel.appendChild(modeRow)

    const tintRow = doc.createElement('div')
    tintRow.className = 'en-p-row'
    const tintLabel = doc.createElement('span')
    tintLabel.textContent = '界面浓淡'
    const tintInput = doc.createElement('input')
    tintInput.type = 'range'
    tintInput.min = '35'
    tintInput.max = '95'
    tintInput.step = '1'
    tintInput.value = String(api.getTint())
    tintInput.setAttribute('style', 'width:128px;accent-color:#7fc4ff')
    tintInput.addEventListener('input', () => api.setTint(Number(tintInput.value)))
    tintRow.appendChild(tintLabel)
    tintRow.appendChild(tintInput)
    panel.appendChild(tintRow)

    const actionRow = doc.createElement('div')
    actionRow.className = 'en-p-row'
    const leapButton = doc.createElement('button')
    leapButton.type = 'button'
    leapButton.className = 'en-p-act'
    leapButton.textContent = '跃一次'
    leapButton.addEventListener('click', () => api.leap())
    const offButton = doc.createElement('button')
    offButton.type = 'button'
    offButton.className = 'en-p-act'
    offButton.textContent = '停用并刷新'
    offButton.addEventListener('click', () => api.disable())
    actionRow.appendChild(leapButton)
    actionRow.appendChild(offButton)
    panel.appendChild(actionRow)

    const state = doc.createElement('div')
    state.className = 'en-p-state'
    panel.appendChild(state)

    const note = doc.createElement('div')
    note.className = 'en-p-note'
    note.textContent = api.hosted()
      ? '由皮肤管理器托管。挂载与生命周期以管理器为准，这里只管能量层自己的档位。'
      : '独立模式运行。接入皮肤管理器后，这份设置会被管理器接管调度。'
    panel.appendChild(note)

    button.addEventListener('click', () => {
      panel.classList.toggle('open')
      refresh()
    })

    function refresh() {
      const mode = api.getMode()
      for (const key of Object.keys(modeButtons)) {
        modeButtons[key].classList.toggle('on', key === mode)
      }
      const info = api.state()
      state.textContent = info
    }

    safe(() => doc.body.appendChild(button))
    safe(() => doc.body.appendChild(panel))

    return {
      refresh,
      destroy() {
        safe(() => {
          if (button.parentNode) button.parentNode.removeChild(button)
          if (panel.parentNode) panel.parentNode.removeChild(panel)
        })
      },
    }
  }, null)
}

function surfaceCss(tint) {
  const darkA = Math.min(0.95, Math.max(0.35, tint / 100))
  const lightA = Math.min(0.96, 0.5 + darkA * 0.45)
  const dark = `rgba(9, 11, 14, ${darkA.toFixed(2)})`
  const darkSoft = `rgba(12, 15, 19, ${Math.min(0.97, darkA + 0.02).toFixed(2)})`
  const light = `rgba(252, 251, 249, ${lightA.toFixed(2)})`
  const lightSoft = `rgba(248, 247, 245, ${Math.min(0.98, lightA + 0.02).toFixed(2)})`
  return `
html, body { background-color: transparent !important; }
body #root {
  --dsw-alias-bg-base: ${light} !important;
  --dsw-alias-bg-layer-1: ${lightSoft} !important;
  --dsw-alias-bg-layer-2: ${lightSoft} !important;
  --dsw-alias-bg-layer-3: ${lightSoft} !important;
  --dsw-alias-bg-module-platform: ${lightSoft} !important;
  --dsw-alias-bg-multi-select: ${lightSoft} !important;
  --dsw-specific-sidebar-fill: ${lightSoft} !important;
  --dsw-specific-selector: ${lightSoft} !important;
}
body[data-ds-dark-theme] #root {
  --dsw-alias-bg-base: ${dark} !important;
  --dsw-alias-bg-layer-1: ${darkSoft} !important;
  --dsw-alias-bg-layer-2: ${darkSoft} !important;
  --dsw-alias-bg-layer-3: ${darkSoft} !important;
  --dsw-alias-bg-module-platform: ${darkSoft} !important;
  --dsw-alias-bg-multi-select: ${darkSoft} !important;
  --dsw-specific-sidebar-fill: ${darkSoft} !important;
  --dsw-specific-selector: ${darkSoft} !important;
}
`
}

function ensureSurface(doc, tint) {
  safe(() => {
    const style = doc.getElementById(SURFACE_ID) || doc.createElement('style')
    style.setAttribute('id', SURFACE_ID)
    style.textContent = surfaceCss(tint)
    if (!style.parentNode) (doc.head || doc.documentElement).appendChild(style)
  })
}

function readTint(win) {
  return safe(() => {
    const raw = Number(win.localStorage.getItem(TINT_KEY))
    return Number.isFinite(raw) && raw >= 35 && raw <= 95 ? raw : 72
  }, 72)
}

function dropSurface(doc) {
  safe(() => {
    const style = doc.getElementById(SURFACE_ID)
    if (style && style.parentNode) style.parentNode.removeChild(style)
  })
}

function createAdapter(doc, win) {
  let machine = null
  let currentMode = 'auto'
  let panel = null
  return {
    id: SKIN_ID,
    name: SKIN_NAME,
    version: SKIN_VERSION,
    provider: '@beckchiang/dsh-energy-skin',
    capabilities: { powerModes: ['full', 'balanced', 'low'] },
    mount(stage, ctx) {
      const surface = createSurface(doc, win, stage, ctx || {})
      machine = createMachine(surface, win)
      currentMode = safe(() => surface.getMode(), 'auto')
      ensureSurface(doc, readTint(win))
      panel = createPanel(doc, win, {
        getMode: () => currentMode,
        setMode(mode) {
          currentMode = mode
          safe(() => surface.setMode(mode))
          if (panel) panel.refresh()
        },
        leap: () => safe(() => surface.leap()),
        getTint: () => readTint(win),
        setTint(v) {
          safe(() => win.localStorage.setItem(TINT_KEY, String(v)))
          ensureSurface(doc, v)
        },
        hosted: () => !!win.__DSHSkinHost,
        disable() {
          safe(() => win.localStorage.setItem(ENABLED_KEY, '0'))
          safe(() => win.location.reload())
        },
        state: () => {
          const info = safe(() => {
            const rect = stage && stage.getBoundingClientRect ? stage.getBoundingClientRect() : null
            return (
              (stage ? stage.clientWidth + '×' + stage.clientHeight : '0×0') +
              '，节点 ' +
              (stage ? stage.children.length : 0) +
              '，档位 ' +
              currentMode +
              (rect ? '，全屏 ' + (rect.width > 0 && rect.height > 0 ? '是' : '否') : '')
            )
          }, '—')
          return '舞台：' + info
        },
      })
      // 挂载现场的取证信息：管理器面板的「诊断」行会读它，用来区分
      // 「没挂上」「挂上了但容器是 0x0」「挂上且可见」。
      safe(() => {
        window.__energySkinMounted = {
          at: Date.now(),
          w: stage ? stage.clientWidth : 0,
          h: stage ? stage.clientHeight : 0,
          children: stage ? stage.children.length : 0,
          rect: stage && stage.getBoundingClientRect ? stage.getBoundingClientRect() : null,
        }
      })
      // 空态进入时跃一次：皮肤刚挂上时给一个「系统在呼吸」的信号。
      safe(() => {
        win.setTimeout(() => {
          if (machine) surface.leap()
        }, 700)
      })
      return {
        setMode(mode) {
          surface.setMode(mode)
        },
        destroy() {
          if (machine) machine.stop()
          machine = null
          if (panel) {
            panel.destroy()
            panel = null
          }
          surface.destroy()
          dropSurface(doc)
        },
      }
    },
    /** 供桥接组件调用：本轮输出 token 数 */
    pulse(tokens) {
      if (machine) machine.pulse(tokens)
    },
  }
}

function isEnabled(win) {
  return safe(() => {
    const raw = win.localStorage.getItem(ENABLED_KEY)
    return raw !== '0' && raw !== 'off' && raw !== 'false'
  }, true)
}

/** 独立模式：自己挂一层全屏 stage（管理器缺席时的路径）。 */
function mountStandalone(doc, win, adapter) {
  if (!isEnabled(win)) return null
  ensureStyle(doc)
  const stage = doc.createElement('div')
  stage.setAttribute('id', 'dsh-energy-standalone')
  stage.setAttribute(
    'style',
    'position:fixed;inset:0;z-index:0;overflow:hidden;pointer-events:none;contain:layout paint;',
  )
  const body = doc.body
  safe(() => body.insertBefore(stage, body.firstChild || null))
  const ctx = { mode: detectMode(win), reducedMotion: prefersReducedMotion(win) }
  const handle = adapter.mount(stage, ctx)
  return {
    handle,
    destroy() {
      safe(() => handle.destroy())
      safe(() => {
        if (stage.parentNode) stage.parentNode.removeChild(stage)
      })
    },
  }
}

window.__ModuleLoader__.load({
  id: MODULE_ID,
  factory(require) {
    const React = require('react')

    // 桥接：从 composer dock 的插槽里读本会话 tokenUsage，推给状态机。
    // 拿不到 projection 时什么都不做——皮肤退回纯静态光层，不报错。
    function EnergyPulse(props) {
      const useProjection = props && props.useProjection
      const usage = typeof useProjection === 'function' ? useProjection('tokenUsage') : undefined
      const tokens = usage && typeof usage.outputTokens === 'number' ? usage.outputTokens : 0
      React.useEffect(() => {
        try {
          if (typeof window.__energySkinPulse === 'function') window.__energySkinPulse(tokens)
        } catch (_) {
          /* 忽略 */
        }
      }, [tokens])
      return null
    }

    return {
      name: MODULE_ID,
      inject: ['slots'],
      apply(ctx) {
        const doc = window.document
        const win = window

        // 先注册桥接插槽：它同时是「本模块确实被执行了」的信号。以前这段在
        // apply 末尾，任何前置步骤抛错都会让桥接凭空消失，排查时无法区分
        // 「模块没加载」和「加载了但中途失败」（2026-12-09 排查记录）。
        safe(() =>
          ctx.slots.inject('conversation.composer.dock', () =>
            ctx.slots.register(
              { name: 'conversation.composer.dock', id: 'energy-skin-pulse', order: 950 },
              EnergyPulse,
            ),
          ),
        )

        ensureStyle(doc)

        const adapter = createAdapter(doc, win)

        window.__energySkinPulse = (tokens) => adapter.pulse(tokens)
        window.__energySkin = {
          id: SKIN_ID,
          enable() {
            safe(() => win.localStorage.setItem(ENABLED_KEY, '1'))
            return true
          },
          disable() {
            safe(() => win.localStorage.setItem(ENABLED_KEY, '0'))
            return true
          },
          leap() {
            safe(() => adapter.pulse(1))
          },
        }

        const host = safe(() => window.__DSHSkinHost, null)
        let standalone = null

        if (host && typeof host.register === 'function') {
          const ok = safe(() => {
            host.register(adapter)
            return true
          }, false)
          safe(() => {
            window.__energySkinStatus = ok ? 'registered' : 'register-failed'
          })
        } else {
          safe(() => {
            window.__energySkinStatus = 'standalone'
          })
          standalone = safe(() => mountStandalone(doc, win, adapter), null)
          const onReady = () => {
            safe(() => {
              if (standalone) {
                standalone.destroy()
                standalone = null
              }
            })
            safe(() => {
              const ready = window.__DSHSkinHost
              if (ready && typeof ready.register === 'function') ready.register(adapter)
            })
          }
          safe(() => window.addEventListener('dsh-skin-host-ready', onReady))
        }

        // 省电档变化时同步到独立模式的舞台（托管模式下宿主会调 handle.setMode）。
        safe(() =>
          window.addEventListener('dsh-skin-mode', (event) => {
            const mode = event && event.detail && event.detail.mode
            if (mode && standalone) safe(() => standalone.handle.setMode(mode))
          }),
        )
      },
    }
  },
})
})()
