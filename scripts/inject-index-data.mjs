// 构建后处理：注入配置、替换 favicon、复制 PDF.js 资源
import { readFileSync, writeFileSync, existsSync, cpSync, readdirSync, rmSync } from 'fs'
import { resolve, basename } from 'path'

const root = resolve(import.meta.dirname, '..')
const distDir = resolve(root, 'dist')
const htmlPath = resolve(distDir, 'index.html')
const publicDir = resolve(root, 'public')
const configDir = '.dufs_shadcn_assets'
const configSrc = resolve(publicDir, configDir, 'config.json')
const indexDataMarker = '<script id="index-data" type="application/json">__INDEX_DATA__</script>'

const defaultConfig = {
  view_mode: 'icons',
  theme: 'light',
}

let config = { ...defaultConfig }
if (existsSync(configSrc)) {
  const parsed = JSON.parse(readFileSync(configSrc, 'utf-8'))
  let merged = false
  for (const key of Object.keys(defaultConfig)) {
    if (!(key in parsed)) {
      parsed[key] = defaultConfig[key]
      merged = true
    }
  }
  if (merged) writeFileSync(configSrc, JSON.stringify(parsed, null, 2) + '\n', 'utf-8')
  config = parsed
}

let html = readFileSync(htmlPath, 'utf-8')

if (!html.includes('__INDEX_DATA__')) {
  html = html.replace('</body>', indexDataMarker + '\n</body>')
}

const configScript = `<script id="dufs-config" type="application/json">${JSON.stringify(config)}</script>`
html = html.replace('<meta name="viewport"', configScript + '\n    <meta name="viewport"')

// 自定义 assets 只能通过 dufs 的 __dufs_vX__ 前缀访问，favicon 也必须走该前缀
html = html.replace(
  '<link rel="icon" type="image/x-icon" href="favicon.ico" />',
  '<link rel="icon" type="image/svg+xml" href="__ASSETS_PREFIX__favicon.svg" />',
)

writeFileSync(htmlPath, html, 'utf-8')
console.log('✓ Injected config, index-data placeholder, favicon')

// 配置目录随 assets 一起发布（dist.zip 内），并同步到 sample-files 方便本地调试
const configDirSrc = resolve(publicDir, configDir)
if (existsSync(configDirSrc)) {
  cpSync(configDirSrc, resolve(distDir, configDir), { recursive: true })
  cpSync(configDirSrc, resolve(root, 'sample-files', configDir), { recursive: true })
  console.log(`✓ Copied ${configDir}/ to dist/ and sample-files/`)
  // favicon 需放在 assets 根目录，供 <link rel="icon"> 通过 __ASSETS_PREFIX__ 访问
  const favicon = resolve(configDirSrc, 'favicon.svg')
  if (existsSync(favicon)) cpSync(favicon, resolve(distDir, 'favicon.svg'))
}

// PDF.js 的 cMap 与字体：dufs 通过 __dufs_vX__/ 前缀提供 assets 内的任意文件
const nodeModules = resolve(root, 'node_modules')
for (const [src, dest] of [
  [resolve(nodeModules, 'pdfjs-dist/cmaps'), resolve(distDir, 'cmaps')],
  [resolve(nodeModules, 'pdfjs-dist/standard_fonts'), resolve(distDir, 'standard_fonts')],
]) {
  if (existsSync(src)) cpSync(src, dest, { recursive: true })
}
console.log('✓ Copied PDF.js cmaps & standard_fonts')

// 单文件构建：不允许出现未内联的 js/css，否则 dufs 无法提供
const leftovers = readdirSync(distDir).filter(name => /\.(js|css)$/i.test(name))
if (leftovers.length > 0) {
  for (const name of leftovers) rmSync(resolve(distDir, name), { force: true })
  console.warn(`⚠ Removed un-inlined files (dufs cannot serve them): ${leftovers.map(basename).join(', ')}`)
}

const size = (readFileSync(htmlPath).length / 1024 / 1024).toFixed(2)
console.log(`✓ dist/index.html ${size} MB`)
