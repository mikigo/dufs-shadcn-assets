import hljs from "highlight.js/lib/common"

export { hljs }

/** 扩展名 → highlight.js 语言名（仅覆盖 common 包里已注册的语言） */
const EXT_TO_LANGUAGE: Record<string, string> = {
  js: "javascript", jsx: "javascript", mjs: "javascript", cjs: "javascript",
  ts: "typescript", tsx: "typescript",
  py: "python", pyw: "python",
  sh: "bash", bash: "bash", zsh: "bash", bat: "dos", cmd: "dos",
  css: "css", scss: "scss", less: "less",
  html: "xml", htm: "xml", xml: "xml", svg: "xml",
  json: "json", jsonc: "json", json5: "json",
  yaml: "yaml", yml: "yaml",
  ini: "ini", cfg: "ini", conf: "ini", env: "ini", properties: "ini", toml: "ini",
  sql: "sql",
  go: "go", rs: "rust", java: "java", kt: "kotlin", kts: "kotlin", scala: "scala",
  c: "c", h: "c", cpp: "cpp", hpp: "cpp", cc: "cpp", cxx: "cpp", hxx: "cpp",
  cs: "csharp",
  php: "php", rb: "ruby", pl: "perl", swift: "swift",
  md: "markdown", mdx: "markdown", markdown: "markdown",
  dockerfile: "dockerfile", makefile: "makefile",
  lua: "lua", r: "r",
}

export function extToLanguage(filePath: string): string | undefined {
  const clean = filePath.split(/[?#]/)[0]
  const base = clean.slice(clean.lastIndexOf("/") + 1).toLowerCase()
  const dot = base.lastIndexOf(".")
  const ext = dot >= 0 ? base.slice(dot + 1) : base
  return EXT_TO_LANGUAGE[ext]
}
