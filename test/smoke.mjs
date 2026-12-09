// energy-skin 冒烟：不开浏览器，用最小 window/document/React 替身验证
//   1) 无管理器 → 独立模式挂 stage，带 3 层光 + 像素鲸
//   2) dsh.energy.enabled='0' → 独立模式不挂
//   3) 有管理器 → 只 register，不抢舞台；mount/setMode/leap/destroy 链路通
//   4) token 增长 → responding → ready（鲸跃）→ idle
// 用法：node test/smoke.mjs（node 20+，零依赖）
import { fileURLToPath, pathToFileURL } from 'node:url'
import { dirname, resolve } from 'node:path'
import { readFileSync } from 'node:fs'

const here = dirname(fileURLToPath(import.meta.url))
const CLIENT = resolve(here, '../client.js')

let failed = 0
function check(name, ok, extra) {
  if (ok) console.log(`  ok   ${name}`)
  else {
    failed++
    console.log(`  FAIL ${name}${extra ? ` — ${extra}` : ''}`)
  }
}

function makeNode(tag) {
  const node = {
    tagName: tag,
    parentNode: null,
    _attrs: {},
    children: [],
    _text: '',
    setAttribute(k, v) {
      this._attrs[k] = String(v)
    },
    getAttribute(k) {
      return k in this._attrs ? this._attrs[k] : null
    },
    removeAttribute(k) {
      delete this._attrs[k]
    },
    appendChild(child) {
      child.parentNode = this
      this.children.push(child)
      return child
    },
    insertBefore(child, ref) {
      child.parentNode = this
      const at = ref ? this.children.indexOf(ref) : -1
      if (at < 0) this.children.unshift(child)
      else this.children.splice(at, 0, child)
      return child
    },
    removeChild(child) {
      this.children = this.children.filter((c) => c !== child)
      child.parentNode = null
      return child
    },
    remove() {
      if (this.parentNode) this.parentNode.removeChild(this)
    },
  }
  Object.defineProperty(node, 'className', {
    get() {
      return this._attrs.class || ''
    },
    set(v) {
      this._attrs.class = String(v)
    },
  })
  Object.defineProperty(node, 'firstChild', {
    get() {
      return this.children[0] || null
    },
  })
  Object.defineProperty(node, 'textContent', {
    get() {
      return this._text
    },
    set(v) {
      this._text = String(v)
    },
  })
  return node
}

function makeDom() {
  const doc = { head: makeNode('head'), body: makeNode('body') }
  doc.createElement = (tag) => makeNode(tag)
  doc.createElementNS = (_ns, tag) => makeNode(tag)
  doc.getElementById = (id) => {
    let found = null
    const walk = (n) => {
      if (n.getAttribute && n.getAttribute('id') === id) found = n
      for (const c of n.children || []) walk(c)
    }
    walk(doc.body)
    walk(doc.head)
    return found
  }
  doc.querySelectorAll = () => []
  return doc
}

function makeWindow({ store = {}, reduce = false, coarse = false } = {}) {
  let now = 0
  let seq = 0
  const timers = new Map()
  const win = {
    document: makeDom(),
    localStorage: {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => {
        store[k] = String(v)
      },
      removeItem: (k) => {
        delete store[k]
      },
    },
    navigator: { hardwareConcurrency: 8 },
    matchMedia: (q) => ({
      matches: q.includes('reduced-motion') ? reduce : q.includes('coarse') ? coarse : false,
      addEventListener() {},
      removeEventListener() {},
    }),
    setTimeout: (fn, ms) => {
      const id = ++seq
      timers.set(id, { fn, at: now + (Number(ms) || 0) })
      return id
    },
    clearTimeout: (id) => {
      timers.delete(id)
    },
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => true,
    CustomEvent: class CustomEvent {
      constructor(type, init) {
        this.type = type
        this.detail = (init && init.detail) || {}
      }
    },
  }
  win.__flush = (ms = 0) => {
    now += ms
    for (;;) {
      const due = [...timers.entries()]
        .filter(([, t]) => t.at <= now)
        .sort((a, b) => a[1].at - b[1].at)
      if (!due.length) break
      for (const [id, t] of due) {
        timers.delete(id)
        t.fn()
      }
    }
  }
  return win
}

function installGlobals(win) {
  globalThis.window = win
  globalThis.document = win.document
  globalThis.localStorage = win.localStorage
  globalThis.CustomEvent = win.CustomEvent
}

function requireStub(name) {
  if (name !== 'react') throw new Error('unexpected require: ' + name)
  return {
    createElement: () => null,
    useEffect: () => {},
    useMemo: (fn) => fn(),
    useState: (v) => [v, () => {}],
  }
}

async function load(win, { host = null } = {}) {
  installGlobals(win)
  if (host) win.__DSHSkinHost = host
  let plugin = null
  win.__ModuleLoader__ = {
    load({ factory }) {
      plugin = factory(requireStub)
    },
  }
  await import(pathToFileURL(CLIENT).href + '?t=' + Math.random())
  return plugin
}

function makeHost(log) {
  const host = {
    version: 1,
    api: 'dsh-skin-host/1',
    register(adapter) {
      log.registered.push(adapter)
      return () => {}
    },
    unregister() {},
    activate() {
      return true
    },
    getSkins: () => [],
    getActive: () => null,
    getMode: () => 'full',
    getModeChoice: () => 'auto',
    setMode() {
      return true
    },
    onChange() {
      return () => {}
    },
  }
  return host
}

function kids(node) {
  return node && node.children ? Array.prototype.slice.call(node.children) : []
}

function byClass(node, cls) {
  return kids(node).filter((n) => String(n.getAttribute('class') || '').split(' ').indexOf(cls) >= 0)
}

function countCells(node) {
  return node.children.length
}

async function scenarioStandalone() {
  const store = {}
  const win = makeWindow({ store })
  const plugin = await load(win)
  check('导出插件名', plugin && plugin.name === '@beckchiang/dsh-energy-skin')
  check('inject 含 slots', Array.isArray(plugin.inject) && plugin.inject.includes('slots'))

  const slots = { inject: (name, fn) => fn(), register: () => () => {} }
  plugin.apply({ slots })
  win.__flush(1000)

  const stage = win.document.getElementById('dsh-energy-standalone')
  check('独立模式挂了 stage', Boolean(stage))
  const root = stage && stage.children[0]

  // 回归护栏：CSS 字符串里少一个 `}` 会把后面所有规则一起吞掉（0.7.4 就是这么「大量特效丢失」的）。
  {
    const src = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
    const from = src.indexOf('const CSS = [')
    const to = src.indexOf('].map', from) || src.indexOf('].join', from)
    const css = eval(src.slice(from + 'const CSS = '.length, (src.indexOf('].map', from) > 0 ? src.indexOf('].map', from) : src.indexOf('].join', from)) + 1)).join('')
    let depth = 0
    let strays = 0
    for (const ch of css) {
      if (ch === '{') depth += 1
      else if (ch === '}') {
        depth -= 1
        if (depth < 0) {
          strays += 1
          depth = 0
        }
      }
    }
    check('样式括号配平', strays === 0 && depth === 0, 'strays=' + strays + ' depth=' + depth)
  }

  check('独立模式有能量根节点', Boolean(root) && root.getAttribute('class') === 'en-root')
  const par = root ? byClass(byClass(root, 'en-base')[0], 'en-parallax')[0] : null
  const layers = ['a', 'b', 'c', 'd'].map((k) => byClass(par, 'en-layer').filter((n) => String(n.getAttribute('class')).split(' ').indexOf(k) >= 0).length)
  check('四层漂移光', root ? layers.every((n) => n === 1) : false, root ? layers.join(',') : 'no root')
  check('光带/描边环/双层交叠', root
    ? byClass(root, 'en-sheen').length === 1 && byClass(byClass(root, 'en-frame')[0], 'en-ring').length === 1 && byClass(root, 'en-cross').length === 2
    : false)
  const fishNode = byClass(root, 'en-fish')[0]
  const canvasNode = byClass(root, 'en-whale-canvas')[0]
  const splashNode = byClass(fishNode, 'en-splash')[0]
  check('鱼 + 鲸鱼画布 + 水花', Boolean(fishNode) && Boolean(canvasNode) && Boolean(splashNode),
    root ? kids(root).map((n) => n.getAttribute('class')).join('|') : 'no root')
  const floats = byClass(root, 'en-float')[0]
  check('上浮光点 8 个', Boolean(floats) && kids(floats).length === 8, floats ? String(kids(floats).length) : 'none')
  check('档位属性已写', root && ['full', 'balanced', 'low'].includes(root.getAttribute('data-en-mode')))
  check('样式表已注入', Boolean(win.document.getElementById('dsh-energy-skin-css')))
}

async function scenarioDisabled() {
  const win = makeWindow({ store: { 'dsh.energy.enabled': '0' } })
  const plugin = await load(win)
  plugin.apply({ slots: { inject: (n, f) => f(), register: () => () => {} } })
  win.__flush(1000)
  check('关掉后不挂 stage', !win.document.getElementById('dsh-energy-standalone'))
}

async function scenarioHost() {
  const log = { registered: [] }
  const win = makeWindow({ store: {} })
  const plugin = await load(win, { host: makeHost(log) })
  plugin.apply({ slots: { inject: (n, f) => f(), register: () => () => {} } })
  win.__flush(50)

  check('有宿主时注册了适配器', log.registered.length === 1)
  check('有宿主时不挂独立 stage', !win.document.getElementById('dsh-energy-standalone'))
  const adapter = log.registered[0]
  check('适配器 id/能力', adapter.id === 'energy' && adapter.capabilities.powerModes.length === 3)

  const stage = makeNode('div')
  const handle = adapter.mount(stage, { mode: 'full', reducedMotion: false })
  const root = stage.children[0]
  check('mount 铺出根节点', Boolean(root) && root.getAttribute('class') === 'en-root')
  check('mode=full 已生效', root.getAttribute('data-en-mode') === 'full')
  check('默认效果全开（光晕范围开）', ['lights', 'sheen', 'dots', 'floats', 'cross', 'hover', 'composer', 'spot']
    .every((k) => root.getAttribute('data-fx-' + k) === 'on'),
    ['lights', 'cross', 'composer'].map((k) => k + '=' + root.getAttribute('data-fx-' + k)).join(','))

  check('setMode(low) 生效', (handle.setMode('low'), root.getAttribute('data-en-mode') === 'low'))
  handle.setMode('full')

  adapter.pulse(12)
  check('token 增长 → responding', root.getAttribute('data-en') === 'responding')
  win.__flush(1100)
  check('静默后 → ready', root.getAttribute('data-en') === 'ready')
  check('鲸鱼进入跃出态', Boolean(win.document.getElementById('dsh-energy-standalone')) === false)
  win.__flush(2000)
  check('收尾回到 idle', root.getAttribute('data-en') === 'idle')

  handle.destroy()
  check('destroy 后节点移除', stage.children.length === 0)
}

async function scenarioFxPersisted() {
  const log = { registered: [] }
  const win = makeWindow({ store: { 'dsh.energy.fx': JSON.stringify({ lights: 0, speed: 200, hoverDepth: 0 }) } })
  const plugin = await load(win, { host: makeHost(log) })
  plugin.apply({ slots: { inject: (n, f) => f(), register: () => () => {} } })
  win.__flush(50)
  const stage = makeNode('div')
  log.registered[0].mount(stage, { mode: 'full', reducedMotion: false })
  const root = stage.children[0]
  check('读回关闭的 lights', root.getAttribute('data-fx-lights') === 'off', String(root.getAttribute('data-fx-lights')))
  check('读回 hoverDepth=0 时其余效果仍开', root.getAttribute('data-fx-cross') === 'on')
}

console.log('energy-skin smoke')
await scenarioStandalone()
await scenarioDisabled()
await scenarioHost()
await scenarioFxPersisted()

if (failed) {
  console.log(`\n${failed} 项失败`)
  process.exitCode = 1
} else {
  console.log('\n全部通过')
}
