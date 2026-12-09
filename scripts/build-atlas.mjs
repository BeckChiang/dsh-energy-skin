#!/usr/bin/env node
/**
 * 把 assets/breach-atlas.webp 的 base64 重写进 client.js 的 WHALE_ATLAS_URL。
 * 客户端插件是单文件 bundle，不能 import 资源文件，所以图集只能内联；
 * 这个脚本保证「仓库里的资源」与「内联的数据」永远一致。
 *
 * 用法：node scripts/build-atlas.mjs
 */
import { readFileSync, writeFileSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const atlasPath = join(root, 'assets', 'breach-atlas.webp')
const clientPath = join(root, 'client.js')

const b64 = readFileSync(atlasPath).toString('base64')
const source = readFileSync(clientPath, 'utf8')
const next = source.replace(
  /const WHALE_ATLAS_URL = 'data:image\/webp;base64,[^']*'/,
  `const WHALE_ATLAS_URL = 'data:image/webp;base64,${b64}'`,
)
if (next === source && !source.includes(b64)) {
  console.error('未找到 WHALE_ATLAS_URL 占位，先确认 client.js 结构')
  process.exit(1)
}
writeFileSync(clientPath, next)
console.log(`已内联图集：${statSync(atlasPath).size} 字节 → ${clientPath}`)
