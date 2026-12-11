// 解析 vscode-icons 映射文件，生成图标查找表与内联 SVG 资源
// 用法: node scripts/generate-vsc-icon-map.mjs
import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync, readdirSync } from "fs"
import { resolve, basename } from "path"

const scriptDir = import.meta.dirname
const localMapping = resolve(scriptDir, "vsicons-icon-theme.json")
// 仅在本地映射文件缺失时才回退到 VS Code 扩展目录
const vscExtDir = process.env.VSCODE_ICONS_DIR || ""
const mappingPath = existsSync(localMapping)
  ? localMapping
  : resolve(vscExtDir, "dist/src/vsicons-icon-theme.json")
const iconsSrc = existsSync(localMapping)
  ? resolve(scriptDir, "..", "src/assets/vsc-icons")
  : resolve(vscExtDir, "icons")
const projectRoot = resolve(scriptDir, "..")
const mapOutput = resolve(projectRoot, "src/generated/vsc-icon-map.ts")
const svgOutput = resolve(projectRoot, "src/generated/vsc-icon-svg.ts")

if (!existsSync(mappingPath)) {
  console.error(`未找到图标映射文件: ${mappingPath}`)
  console.error("请把 vscode-icons 的 vsicons-icon-theme.json 放到 scripts/ 下，或设置 VSCODE_ICONS_DIR")
  process.exit(1)
}

// 如果使用本地映射文件但 icons 目录不存在，从 VS Code 扩展拷贝
if (existsSync(localMapping) && !existsSync(iconsSrc) && vscExtDir) {
  const vscIcons = resolve(vscExtDir, "icons")
  if (existsSync(vscIcons)) {
    mkdirSync(iconsSrc, { recursive: true })
    for (const f of readdirSync(vscIcons)) copyFileSync(resolve(vscIcons, f), resolve(iconsSrc, f))
  }
}

const theme = JSON.parse(readFileSync(mappingPath, "utf-8"))
const defs = theme.iconDefinitions || {}

/** iconDefinition 名称 → svg 文件名词干（去掉目录与扩展名） */
function iconFile(definitionName) {
  const def = defs[definitionName]
  if (!def || !def.iconPath) return null
  return basename(def.iconPath, ".svg")
}

function buildSection(section) {
  const result = {}
  for (const [key, value] of Object.entries(section || {})) {
    const name = iconFile(value)
    if (name) result[key] = name
  }
  return result
}

const exts = buildSection(theme.fileExtensions)
const files = buildSection(theme.fileNames)
const folders = buildSection(theme.folderNames)

/** 当前主题使用的默认图标 */
const defaultFile = iconFile(theme.file) || "default_file"
const defaultFolder = iconFile(theme.folder) || "default_folder"

console.log(`Extensions: ${Object.keys(exts).length}, Filenames: ${Object.keys(files).length}, Folders: ${Object.keys(folders).length}`)

// 收集需要内联的图标
// 注：主题里的 *_opened 文件夹图标在仓库中不存在，展开态复用同一图标
const referenced = new Set([defaultFile, defaultFolder])
for (const map of [exts, files, folders]) {
  for (const name of Object.values(map)) referenced.add(name)
}

// 前端回退表（src/components/file-tree/VscFileIcon.tsx 中的 COMMON_EXT_MAP / COMMON_FILE_MAP）
// 这些图标不在 vscode-icons 的映射里，需要手动纳入内联集合
const fallbackSource = readFileSync(
  resolve(projectRoot, "src/components/file-tree/VscFileIcon.tsx"),
  "utf-8",
)
const fallbackValues = [...fallbackSource.matchAll(/:\s*"((?:file|folder)_type_[a-z0-9_]+)"/g)].map(m => m[1])
if (fallbackValues.length > 0) {
  for (const name of fallbackValues) referenced.add(name)
} else {
  console.warn("未能解析图标回退表，回退图标可能缺失")
}

// 只保留实际存在的 SVG，避免引用不存在的图标导致渲染空白
const available = new Set()
if (existsSync(iconsSrc)) {
  for (const f of readdirSync(iconsSrc)) {
    if (f.endsWith(".svg")) available.add(basename(f, ".svg"))
  }
}
const icons = [...referenced].filter(name => available.has(name)).sort()
const missing = [...referenced].filter(name => !available.has(name))
if (missing.length > 0) {
  console.warn(`跳过 ${missing.length} 个不存在的图标: ${missing.slice(0, 5).join(", ")}${missing.length > 5 ? " …" : ""}`)
}

// ---------------------------------------------------------------- SVG 处理
// 多个 SVG 同时内联到同一文档时，id（渐变/裁剪/蒙版）与 <style> 内的类名会互相覆盖。
// 这里给每个图标的 id / class 加唯一前缀，并按主题默认尺寸清理。
function sanitizeSvg(svg, prefix) {
  let out = svg
    // 去掉 <title>/<desc>（无可视效果，且会污染无障碍树）
    .replace(/<title>[\s\S]*?<\/title>/gi, "")
    .replace(/<desc>[\s\S]*?<\/desc>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    // 尺寸交给 CSS 控制，去掉固定宽高
    .replace(/\s(width|height)\s*=\s*"[^"]*"/gi, "")

  // 收集需要加前缀的 id 与 class
  const ids = new Set()
  for (const m of out.matchAll(/\sid="([^"]+)"/g)) ids.add(m[1])
  const classes = new Set()
  for (const m of out.matchAll(/\sclass="([^"]+)"/g)) {
    for (const c of m[1].split(/\s+/)) if (c) classes.add(c)
  }

  // 属性值替换
  for (const id of ids) {
    out = out.split(`id="${id}"`).join(`id="${prefix}${id}"`)
    out = out.split(`url(#${id})`).join(`url(#${prefix}${id})`)
    out = out.split(`href="#${id}"`).join(`href="#${prefix}${id}"`)
  }
  for (const cls of classes) {
    const re = new RegExp(`(class="[^"]*)\\b${escapeRe(cls)}\\b`, "g")
    out = out.replace(re, `$1${prefix}${cls}`)
  }

  // <style> 内的选择器同样加前缀（.cls-1 / #a）；只处理选择器，
  // 不能碰声明里的十六进制颜色（fill:#fff 会被误伤）
  out = out.replace(/<style([^>]*)>([\s\S]*?)<\/style>/gi, (_full, attrs, css) => {
    const scoped = css.replace(/([^{}]+)\{/g, (match, selector) => {
      const prefixed = selector.replace(/([.#])(-?[A-Za-z_][\w-]*)/g, (_m, sigil, name) => `${sigil}${prefix}${name}`)
      return prefixed + "{"
    })
    return `<style${attrs}>${scoped}</style>`
  })

  return out.replace(/>\s+</g, "><").trim()
}

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

function toIdentifier(name) {
  return "s_" + name.replace(/[^a-zA-Z0-9_]/g, "_")
}

const svgEntries = []
icons.forEach((name, index) => {
  const raw = readFileSync(resolve(iconsSrc, name + ".svg"), "utf-8")
  const prefix = `i${index}_`
  svgEntries.push(`export const ${toIdentifier(name)} = ${JSON.stringify(sanitizeSvg(raw, prefix))}`)
})
console.log(`Inlined ${svgEntries.length} icons`)

// ---------------------------------------------------------------- 映射表输出
function formatMap(obj, indent = "  ") {
  return Object.entries(obj)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${indent}${JSON.stringify(k)}: ${JSON.stringify(v)}`)
    .join(",\n")
}

const mapContent = `// Auto-generated by generate-vsc-icon-map.mjs — 请勿手动修改
// 图标来源: vscode-icons (MIT)
export const extToIcon: Record<string, string> = {
${formatMap(exts)}
}

export const fileNameToIcon: Record<string, string> = {
${formatMap(files)}
}

export const folderNameToIcon: Record<string, string> = {
${formatMap(folders)}
}

export const DEFAULT_FILE_ICON = ${JSON.stringify(defaultFile)}
export const DEFAULT_FOLDER_ICON = ${JSON.stringify(defaultFolder)}
`

const svgContent = `// Auto-generated by generate-vsc-icon-map.mjs — 请勿手动修改
// 所有 SVG 已完成 id/class 前缀化，可安全内联到同一文档
${svgEntries.join("\n\n")}

export const iconSvg: Record<string, string> = {
${icons.map(name => `  ${JSON.stringify(name)}: ${toIdentifier(name)}`).join(",\n")}
}
`

const genDir = resolve(projectRoot, "src/generated")
if (!existsSync(genDir)) mkdirSync(genDir, { recursive: true })
writeFileSync(mapOutput, mapContent, "utf-8")
writeFileSync(svgOutput, svgContent, "utf-8")
console.log(`Generated: ${mapOutput}`)
console.log(`Generated: ${svgOutput}`)
