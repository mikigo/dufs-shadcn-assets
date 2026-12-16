import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"
import { newUrl, toRequestUrl } from "@/api/dufs"
import type { FileEntry } from "@/types/dufs"

export { newUrl }

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** 文件名排序：数字按数值比较（file2 < file10），忽略大小写；复用单个 Collator 避免逐条构造 */
const nameCollator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" })

export function compareNames(a: string, b: string): number {
  return nameCollator.compare(a, b)
}

export function formatFileSize(size: number | null | undefined): [number, string] {
  if (size == null || size === 0) return [0, "B"]
  const sizes = ["B", "KB", "MB", "GB", "TB", "PB"]
  const index = Math.min(Math.floor(Math.log(size) / Math.log(1024)), sizes.length - 1)
  const raw = size / 1024 ** index
  const value = index > 0 && raw < 999.95 ? Math.round(raw * 10) / 10 : Math.round(raw)
  return [value, sizes[index]]
}

export function formatDirSize(size: number): string {
  const unit = size === 1 ? "item" : "items"
  return `${size >= 1000 ? ">999" : size} ${unit}`
}

export function formatMtime(mtime: number): string {
  if (!mtime) return ""
  const date = new Date(mtime)
  const pad = (value: number) => String(value).padStart(2, "0")
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/** 当前目录 + 文件名 → 可直接打开的绝对链接 */
export function fileLinkUrl(currentPath: string, item: { name: string; path_type: string }): string {
  const path = newUrl(currentPath, item.name)
  const fullPath = item.path_type.endsWith("Dir") ? path + "/" : path
  return new URL(toRequestUrl(fullPath), window.location.origin).toString()
}

/** 复制文本到剪贴板，兼容非安全上下文（HTTP）环境 */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
      return true
    }
    const textarea = document.createElement("textarea")
    textarea.value = text
    textarea.style.position = "fixed"
    textarea.style.opacity = "0"
    document.body.appendChild(textarea)
    textarea.focus()
    textarea.select()
    const ok = document.execCommand("copy")
    document.body.removeChild(textarea)
    return ok
  } catch {
    return false
  }
}

/** 可直接作为文本打开/编辑的扩展名与文件名 */
const TEXT_EXTENSIONS = new Set([
  "md", "mdx", "markdown", "txt", "log",
  "py", "pyw", "js", "jsx", "mjs", "cjs", "ts", "tsx",
  "css", "scss", "less", "sass", "html", "htm", "xml", "svg", "vue", "svelte", "astro",
  "json", "jsonc", "json5", "yaml", "yml", "toml", "ini", "cfg", "conf", "env", "properties",
  "sh", "bash", "zsh", "fish", "bat", "cmd", "ps1",
  "go", "rs", "java", "kt", "kts", "scala", "swift", "dart", "lua", "r", "pl", "rb",
  "php", "sql", "graphql", "proto", "hbs", "mustache", "ejs", "jinja", "twig",
  "c", "h", "cc", "cpp", "cxx", "hpp", "hxx", "cs", "fs", "m", "mm", "asm", "s",
  "gradle", "cmake", "diff", "patch", "csv", "tsv",
])

const TEXT_FILENAMES = new Set([
  "dockerfile", "makefile", "cmakelists.txt", ".gitignore", ".gitattributes", ".editorconfig",
  ".npmrc", ".nvmrc", ".prettierrc", ".eslintrc", ".babelrc", "license", "changelog",
])

/** 取文件扩展名（小写）；无扩展名时返回整个文件名 */
export function fileExtension(fileName: string): string {
  const lower = fileName.toLowerCase()
  const dot = lower.lastIndexOf(".")
  return dot >= 0 ? lower.slice(dot + 1) : lower
}

/** 是否按纯文本处理（预览/高亮/编辑的入口判断） */
export function isTextLike(fileName: string): boolean {
  const lower = fileName.toLowerCase()
  if (TEXT_FILENAMES.has(lower)) return true
  return TEXT_EXTENSIONS.has(fileExtension(lower))
}

/** 是否允许在线编辑 */
export function isEditable(fileName: string): boolean {
  return isTextLike(fileName)
}

/** 目录项 → 文件树节点（过滤系统配置目录，目录优先、名称排序） */
const SYSTEM_DIRS = new Set([".dufs_shadcn_assets"])

/** 过滤掉主题自身的配置目录（含搜索结果中以路径形式出现的条目） */
export function visiblePaths<T extends { name: string }>(paths: T[]): T[] {
  return paths.filter(path =>
    !path.name.split("/").filter(Boolean).some(segment => SYSTEM_DIRS.has(segment)),
  )
}

export function pathsToEntries(paths: { name: string; path_type: string }[], basePath: string): FileEntry[] {
  const base = basePath.replace(/\/$/, "")
  return visiblePaths(paths)
    .map(path => ({ path, segments: path.name.split("/").filter(Boolean) }))
    .sort((a, b) => {
      const aIsDir = a.path.path_type.endsWith("Dir") ? 1 : 0
      const bIsDir = b.path.path_type.endsWith("Dir") ? 1 : 0
      if (aIsDir !== bIsDir) return bIsDir - aIsDir
      return a.path.name.localeCompare(b.path.name)
    })
    .map(({ path, segments }) => ({
      name: path.name,
      path: base + "/" + segments.map(encodeURIComponent).join("/"),
      isDir: path.path_type.endsWith("Dir"),
    }))
}
