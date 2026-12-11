// src/api/dufs.ts
import type { DufsData } from "@/types/dufs"

/** 未被服务端替换的占位符（如 vite dev server 直接托管时） */
const PLACEHOLDER = /^__.*__$/

/** 站点部署前缀（dufs --path-prefix），以 "/" 开头、以 "/" 结尾；无前缀时为 "/" */
export function basePrefix(): string {
  const raw = (window as unknown as { __DUFS_PREFIX__?: string }).__DUFS_PREFIX__ || "/"
  if (PLACEHOLDER.test(raw)) return "/"
  let prefix = raw
  if (!prefix.startsWith("/")) prefix = "/" + prefix
  if (!prefix.endsWith("/")) prefix += "/"
  return prefix.replace(/\/{2,}/g, "/")
}

/** dufs 静态资源前缀（--assets 目录对外暴露的路径），由服务端注入 */
export function assetsPrefix(): string {
  const raw = (window as unknown as { __DUFS_ASSETS_PREFIX__?: string }).__DUFS_ASSETS_PREFIX__
  if (!raw || PLACEHOLDER.test(raw)) return basePrefix()
  return raw.endsWith("/") ? raw : raw + "/"
}

/**
 * 应用内部一律使用 dufs 的 href 语义（相对服务根、不含部署前缀）。
 * 所有网络请求 / 链接在边界处统一经此转换；查询串与 hash 原样保留。
 * dufs 返回的 href 是未编码的原文（可能含中文/空格），这里逐段编码，已编码的段保持原样。
 */
export function toRequestUrl(path: string): string {
  if (/^(https?:)?\/\//.test(path)) return path
  const prefix = basePrefix()
  const queryIndex = path.search(/[?#]/)
  const pathname = queryIndex >= 0 ? path.slice(0, queryIndex) : path
  const rest = queryIndex >= 0 ? path.slice(queryIndex) : ""
  const encoded = pathname
    .split("/")
    .map(segment => (segment ? encodeSegment(segment) : segment))
    .join("/")
  const clean = encoded.startsWith("/") ? encoded : "/" + encoded
  if (prefix === "/" || clean.startsWith(prefix)) return clean + rest
  return prefix.replace(/\/$/, "") + clean + rest
}

/** 已编码的段不再二次编码（避免 %20 变成 %2520） */
function encodeSegment(segment: string): string {
  try {
    const decoded = decodeURIComponent(segment)
    return decoded === segment ? encodeURIComponent(segment) : segment
  } catch {
    return encodeURIComponent(segment)
  }
}

/** 兼容旧调用：把站内路径补成带部署前缀的路径 */
export const withPrefix = toRequestUrl

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

/** 取 URL 中的最后一段并解码 */
export function baseNameFromUrl(url: string): string {
  const clean = url.split(/[?#]/)[0]
  const last = clean.split("/").filter(Boolean).pop() || ""
  return safeDecode(last)
}

export type TextEncoding = "utf-8" | "gbk"

export interface DecodedText {
  text: string
  encoding: TextEncoding
}

/** 智能解码二进制内容：优先 UTF-8，出现替换字符则回退 GBK */
export function decodeText(buffer: ArrayBuffer): DecodedText {
  const utf8 = new TextDecoder("utf-8", { fatal: false }).decode(buffer)
  if (!utf8.includes("�")) return { text: utf8, encoding: "utf-8" }
  try {
    return { text: new TextDecoder("gbk", { fatal: false }).decode(buffer), encoding: "gbk" }
  } catch {
    // 部分浏览器不支持 GBK，回退到 UTF-8
    return { text: utf8, encoding: "utf-8" }
  }
}

function decodeContent(buffer: ArrayBuffer): string {
  return decodeText(buffer).text
}

function decodeBase64(b64: string): string {
  const binString = atob(b64)
  const len = binString.length
  const bytes = new Uint8Array(len)
  for (let i = 0; i < len; i++) bytes[i] = binString.charCodeAt(i)
  return decodeContent(bytes.buffer)
}

export { decodeBase64 }

export function pushHistory(url: string) {
  history.pushState(null, "", toRequestUrl(url))
}

/** 追加查询参数；值为空时只保留键（dufs 用 `?json` 这类空值开关） */
export function withQuery(url: string, params: Record<string, string | null>): string {
  const qs = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value === null) continue
    qs.set(key, value)
  }
  const query = qs.toString()
  return query ? `${url}${url.includes("?") ? "&" : "?"}${query}` : url
}

function parseIndexData(html: string): DufsData | null {
  const match = html.match(/<script\s+id="index-data"[^>]*>([^<]+)<\/script>/)
  if (!match) return null
  return JSON.parse(decodeBase64(match[1]))
}

async function assertResOK(res: Response): Promise<void> {
  if (res.status < 200 || res.status >= 300) {
    throw new Error((await res.text().catch(() => "")) || `HTTP ${res.status}`)
  }
}

/**
 * 用 dufs 的 `?json` 接口取目录数据。
 * 目录整页 HTML 会带上完整的单文件应用（约 20MB），`?json` 只返回目录元数据。
 */
export async function fetchIndexData(dirPath: string): Promise<DufsData> {
  const target = withQuery(toRequestUrl(dirPath), { json: "" })
  const res = await fetch(target, { headers: { Accept: "application/json" } })
  const type = res.headers.get("content-type") || ""
  if (!res.ok) throw new Error(`Failed to load ${dirPath}: HTTP ${res.status}`)
  if (type.includes("application/json")) {
    return (await res.json()) as DufsData
  }
  // 兼容未启用 ?json 的服务端：退回解析 HTML 中的 index-data
  const data = parseIndexData(await res.text())
  if (!data) throw new Error(`Failed to parse index data: ${dirPath}`)
  return data
}

/** 取文本文件内容，并返回检测到的编码 */
export async function fetchTextFile(filePath: string): Promise<DecodedText> {
  const res = await fetch(toRequestUrl(filePath), { cache: "no-store" })
  await assertResOK(res)
  return decodeText(await res.arrayBuffer())
}

/** 取文件内容（纯文本预览） */
export async function fetchFileContent(filePath: string): Promise<string> {
  return (await fetchTextFile(filePath)).text
}

export async function deletePath(url: string): Promise<void> {
  const res = await fetch(toRequestUrl(url), { method: "DELETE" })
  await assertResOK(res)
}

/** 移动/重命名；overwrite=false 时遇到同名目标直接返回 false */
export async function movePath(fromUrl: string, toUrl: string, overwrite: boolean): Promise<boolean> {
  const target = toRequestUrl(toUrl)
  if (!overwrite) {
    const head = await fetch(target, { method: "HEAD" })
    if (head.status === 200) return false
  }
  const res = await fetch(toRequestUrl(fromUrl), { method: "MOVE", headers: { Destination: target } })
  await assertResOK(res)
  return true
}

export async function createFolder(folderUrl: string): Promise<void> {
  const res = await fetch(toRequestUrl(folderUrl), { method: "MKCOL" })
  await assertResOK(res)
}

export async function createFile(fileUrl: string): Promise<void> {
  const res = await fetch(toRequestUrl(fileUrl), { method: "PUT", body: "" })
  await assertResOK(res)
}

/**
 * 保存文本文件（始终按 UTF-8 写入）。
 * 浏览器没有标准 GBK 编码器，因此 GBK 源文件在编辑入口处被禁止保存，避免编码损坏。
 */
export async function saveFile(fileUrl: string, content: string): Promise<void> {
  const res = await fetch(toRequestUrl(fileUrl), { method: "PUT", body: content })
  await assertResOK(res)
}

/** 生成下载 token（需要认证时使用） */
export async function tokenGen(url: string): Promise<string | null> {
  try {
    const res = await fetch(withQuery(toRequestUrl(url), { tokengen: "" }))
    if (!res.ok) return null
    return (await res.text()).trim() || null
  } catch {
    return null
  }
}

export async function checkAuth(basePath: string): Promise<string> {
  const res = await fetch(toRequestUrl(basePath), { method: "CHECKAUTH" })
  await assertResOK(res)
  return res.text()
}

export function logout(basePath: string): void {
  const xhr = new XMLHttpRequest()
  xhr.open("LOGOUT", toRequestUrl(basePath), true)
  xhr.onload = () => { location.reload() }
  xhr.send()
}

// ------------------------------------------------------------------ 上传队列
export interface UploadCallbacks {
  onProgress: (id: number, uploaded: number, total: number) => void
  onComplete: (id: number) => void
  onError: (id: number, error: string) => void
}

interface UploadTask {
  id: number
  file: File
  uploadUrl: string
  callbacks: UploadCallbacks
  uploadOffset: number
  controller: AbortController
}

let uploadRunning = false
const uploadQueue: UploadTask[] = []
const activeTasks = new Map<number, UploadTask>()

function processQueue() {
  if (uploadRunning || uploadQueue.length === 0) return
  uploadRunning = true
  doUpload(uploadQueue.shift()!)
}

function doUpload(task: UploadTask) {
  const { id, file, uploadUrl, callbacks, uploadOffset, controller } = task
  const xhr = new XMLHttpRequest()
  controller.signal.addEventListener("abort", () => xhr.abort())
  let lastTime = 0

  xhr.upload.addEventListener("progress", (e) => {
    const now = Date.now()
    if (now - lastTime < 200) return
    lastTime = now
    callbacks.onProgress(id, e.loaded + uploadOffset, file.size)
  })

  const finish = (error?: string) => {
    uploadRunning = false
    activeTasks.delete(id)
    if (error) callbacks.onError(id, error)
    else callbacks.onComplete(id)
    processQueue()
  }

  xhr.addEventListener("load", () => {
    if (xhr.status >= 200 && xhr.status < 300) finish()
    else finish(`${xhr.status} ${xhr.statusText || "Upload failed"}`)
  })
  xhr.addEventListener("error", () => finish("Network error"))
  xhr.addEventListener("abort", () => finish("Canceled"))

  const requestUrl = toRequestUrl(uploadUrl)
  if (uploadOffset > 0) {
    xhr.open("PATCH", requestUrl)
    xhr.setRequestHeader("X-Update-Range", "append")
    xhr.send(file.slice(uploadOffset))
  } else {
    xhr.open("PUT", requestUrl)
    xhr.send(file)
  }
}

export function enqueueUpload(id: number, file: File, uploadUrl: string, callbacks: UploadCallbacks) {
  const task: UploadTask = { id, file, uploadUrl, callbacks, uploadOffset: 0, controller: new AbortController() }
  activeTasks.set(id, task)
  uploadQueue.push(task)
  processQueue()
}

/** 失败后续传：用 HEAD 拿已上传长度，PATCH 追加剩余部分 */
export async function retryUpload(id: number, file: File, uploadUrl: string, callbacks: UploadCallbacks) {
  let uploadOffset = 0
  try {
    const res = await fetch(toRequestUrl(uploadUrl), { method: "HEAD" })
    if (res.status === 200) {
      const len = res.headers.get("content-length")
      uploadOffset = Math.min(len ? Number.parseInt(len, 10) || 0 : 0, file.size)
    }
  } catch {}
  const task: UploadTask = { id, file, uploadUrl, callbacks, uploadOffset, controller: new AbortController() }
  activeTasks.set(id, task)
  uploadQueue.push(task)
  processQueue()
}

export function cancelUpload(id: number) {
  const active = activeTasks.get(id)
  if (active) {
    active.controller.abort()
    return
  }
  const index = uploadQueue.findIndex(task => task.id === id)
  if (index >= 0) uploadQueue.splice(index, 1)
}

export function isUploading(): boolean {
  return uploadRunning || uploadQueue.length > 0
}

/** 拼接 URL：逐段编码，保留 "/" 层级 */
export function newUrl(base: string, name: string): string {
  let url = base
  if (!url.endsWith("/")) url += "/"
  url += name.split("/").map(encodeURIComponent).join("/")
  return url
}
