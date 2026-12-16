import { useEffect, useRef, useCallback, useState } from "react"
import { AppProvider, useAppState } from "@/context/AppContext"
import {
  enqueueUpload,
  isUploading,
  checkAuth,
  fetchIndexData,
  decodeBase64,
  newUrl,
  withPrefix,
  basePrefix,
} from "@/api/dufs"
import { ResizablePanel } from "@/components/layout/ResizablePanel"
import { Sidebar, type SiteConfig } from "@/components/layout/Sidebar"
import { MainPanel } from "@/components/layout/MainPanel"
import { FileTree } from "@/components/file-tree/FileTree"
import { Toolbar } from "@/components/toolbar/Toolbar"
import { DirTable } from "@/components/dir-table/DirTable"
import { IconView } from "@/components/dir-table/IconView"
import { FilePreview } from "@/components/file-preview/FilePreview"
import { ReadmePreview } from "@/components/file-preview/ReadmePreview"
import { UploadProgressSheet } from "@/components/dialogs/UploadProgressSheet"
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription } from "@/components/ui/empty"
import { FolderOpen } from "lucide-react"
import { pathsToEntries, visiblePaths } from "@/lib/utils"
import { useTheme } from "@/hooks/useTheme"
import type { DufsData, TreeStateNode } from "@/types/dufs"

let uploadIdCounter = 0

interface DufsConfig extends SiteConfig {
  footer?: unknown
  lock_edit_files?: unknown
  site_title?: string
  theme?: string
  view_mode?: string
}

function entriesToRootNodes(entries: ReturnType<typeof pathsToEntries>): TreeStateNode[] {
  return entries.map(entry => ({ element: entry, parent: null, children: null, stale: false, loaded: false }))
}

/** 读取注入到页面的配置（构建期默认值 + 运行时 config.json 覆盖） */
function readEmbeddedConfig(): DufsConfig {
  try {
    const el = document.getElementById("dufs-config")
    if (el?.textContent) return JSON.parse(el.textContent)
  } catch {}
  return {}
}

async function loadRuntimeConfig(): Promise<DufsConfig> {
  const merged: DufsConfig = { ...readEmbeddedConfig() }
  try {
    const res = await fetch(withPrefix("/.dufs_shadcn_assets/config.json"), { cache: "no-store" })
    if (res.ok) Object.assign(merged, await res.json())
  } catch {}
  return merged
}

function decodeSafePath(value: string): string {
  try { return decodeURIComponent(value) } catch { return value }
}

function syntheticIndex(path: string, data: DufsData): DufsData {
  return {
    href: path.replace(/\/$/, ""),
    uri_prefix: data.uri_prefix,
    kind: "Index",
    paths: [],
    allow_upload: data.allow_upload,
    allow_delete: data.allow_delete,
    allow_search: false,
    allow_archive: false,
    auth: data.auth,
    user: data.user || null,
    dir_exists: true,
    editable: "",
  }
}

function AppContent() {
  const { state, dispatch } = useAppState()
  const dropRef = useRef<HTMLDivElement>(null)
  const [dragging, setDragging] = useState(false)
  const { setTheme, dark } = useTheme()
  const [config, setConfig] = useState<DufsConfig>({})

  // 启动：解析服务端注入的数据，还原当前目录
  useEffect(() => {
    let cancelled = false

    async function applyDirData(data: DufsData) {
      dispatch({ type: "SET_CURRENT", path: data.href, data })
      if (data.auth) dispatch({ type: "SET_AUTH", auth: { required: true, user: data.user || null } })
    }

    async function loadRootTree(dirHref: string) {
      if (dirHref === "/" || dirHref === "") return
      try {
        const root = await fetchIndexData("/")
        if (cancelled || !root.paths) return
        dispatch({ type: "TREE_REPLACE_ROOT", nodes: entriesToRootNodes(pathsToEntries(root.paths, "/")) })
      } catch {}
    }

    async function init() {
      const el = document.getElementById("index-data")
      if (!el) return
      // 注意：不要在这里判断占位符字面量——dufs 会把页面中所有该字面量替换成真实数据，
      // 打包后的 JS 里的字符串同样会被替换，导致判断永远成立。
      const raw = (el.textContent || el.innerHTML).trim()
      if (!raw || raw.length < 100) return

      let data: DufsData
      try {
        data = JSON.parse(decodeBase64(raw))
      } catch {
        return
      }

      if (data.kind === "Index") {
        await applyDirData(data)
        await loadRootTree(data.href)
        return
      }

      // 文件（View/Edit）：同时加载父目录列表与文件预览
      const filePath = data.href
      const parentDir = filePath.substring(0, filePath.lastIndexOf("/") + 1) || "/"
      let dirData: DufsData | null = null
      try {
        dirData = await fetchIndexData(parentDir)
      } catch {}

      if (cancelled) return
      if (dirData) {
        dispatch({ type: "SET_CURRENT", path: dirData.href, data: dirData })
        dispatch({ type: "TREE_SELECT", path: filePath })
      } else {
        dispatch({ type: "SET_CURRENT", path: parentDir, data: syntheticIndex(parentDir, data) })
      }
      if (data.auth) dispatch({ type: "SET_AUTH", auth: { required: true, user: data.user || null } })
      await loadRootTree(parentDir)
    }

    init()
    return () => { cancelled = true }
  }, [dispatch])

  // 运行时配置（品牌、主题、视图、footer、锁定文件）
  useEffect(() => {
    let cancelled = false
    loadRuntimeConfig().then(cfg => {
      if (cancelled) return
      setConfig(cfg)

      dispatch({ type: "SET_FOOTER", text: typeof cfg.footer === "string" ? cfg.footer : null })
      if (Array.isArray(cfg.lock_edit_files)) {
        dispatch({ type: "SET_LOCKED_FILES", paths: cfg.lock_edit_files as string[] })
      }

      const title = (cfg.site_title as string) || (cfg.logo_text as string)
      if (title) document.title = title

      const savedView = localStorage.getItem("dufs-view-mode")
      const viewMode = savedView || cfg.view_mode
      if (viewMode === "list" || viewMode === "icons") {
        dispatch({ type: "SET_VIEW_MODE", mode: viewMode })
      }

      if (!localStorage.getItem("dufs-theme") && (cfg.theme === "dark" || cfg.theme === "light")) {
        setTheme(cfg.theme)
      }
    })
    return () => { cancelled = true }
  }, [dispatch, setTheme])

  // 浏览器前进/后退
  useEffect(() => {
    const handlePopState = async () => {
      // location.pathname 含部署前缀，先去掉再作为内部路径使用
      const prefix = basePrefix()
      let target = location.pathname
      if (prefix !== "/" && target.startsWith(prefix)) target = "/" + target.slice(prefix.length)
      if (!target.startsWith("/")) target = "/" + target

      if (location.search === "?view" && !target.endsWith("/")) {
        dispatch({ type: "TREE_SELECT", path: decodeSafePath(target) })
        return
      }
      try {
        const data = await fetchIndexData(target)
        dispatch({ type: "SET_CURRENT", path: data.href, data })
        if (data.auth) dispatch({ type: "SET_AUTH", auth: { required: true, user: data.user || null } })
      } catch {
        // 忽略历史记录中已不可达的路径
      }
    }
    window.addEventListener("popstate", handlePopState)
    return () => window.removeEventListener("popstate", handlePopState)
  }, [dispatch])

  const ensureAuth = useCallback(async () => {
    if (state.auth.required && !state.auth.user) {
      try {
        const user = await checkAuth(state.currentPath)
        dispatch({ type: "SET_AUTH", auth: { required: true, user } })
        return true
      } catch {
        return false
      }
    }
    return true
  }, [state.auth.required, state.auth.user, state.currentPath, dispatch])

  const refreshDir = useCallback(
    async (path: string) => {
      try {
        const data = await fetchIndexData(path)
        dispatch({ type: "SET_CURRENT", path: data.href, data })
        if (data.paths) {
          dispatch({
            type: "TREE_SET_CHILDREN",
            parentPath: data.href.replace(/\/$/, "") || "/",
            entries: pathsToEntries(data.paths, data.href),
          })
        }
      } catch {}
    },
    [dispatch],
  )

  const startUpload = useCallback(
    async (files: File[], baseDir?: string) => {
      if (files.length === 0) return
      if (!await ensureAuth()) return
      const dirPath = baseDir || state.currentPath
      let pending = files.length

      const done = () => {
        pending -= 1
        if (pending === 0) refreshDir(dirPath)
      }

      for (const file of files) {
        const id = ++uploadIdCounter
        const relativeName = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name
        const item = {
          id,
          name: relativeName,
          file,
          url: newUrl(dirPath, relativeName),
          uploaded: 0,
          status: "pending" as const,
          rootDir: baseDir,
        }
        dispatch({ type: "ADD_UPLOAD", item })
        enqueueUpload(id, file, item.url, {
          onProgress: (uploadId, uploaded) => {
            dispatch({ type: "UPDATE_UPLOAD", id: uploadId, updates: { uploaded, status: "uploading" } })
          },
          onComplete: (uploadId) => {
            dispatch({ type: "UPDATE_UPLOAD", id: uploadId, updates: { uploaded: file.size, status: "done" } })
            done()
          },
          onError: (uploadId, error) => {
            dispatch({ type: "UPDATE_UPLOAD", id: uploadId, updates: { status: "error", errorMessage: error } })
            done()
          },
        })
      }
    },
    [ensureAuth, state.currentPath, dispatch, refreshDir],
  )

  /** 递归收集拖入的目录（支持多目录/文件混合） */
  const startEntryUpload = useCallback(
    async (entries: FileSystemEntry[]) => {
      const files: File[] = []
      const dirs: string[] = []

      const readAll = (reader: FileSystemDirectoryReader): Promise<FileSystemEntry[]> =>
        new Promise(resolve => {
          const all: FileSystemEntry[] = []
          const readBatch = () => {
            reader.readEntries(batch => {
              if (batch.length === 0) resolve(all)
              else { all.push(...batch); readBatch() }
            }, () => resolve(all))
          }
          readBatch()
        })

      async function traverse(entry: FileSystemEntry, prefix: string) {
        if (entry.isFile) {
          const file = await new Promise<File>((resolve, reject) =>
            (entry as FileSystemFileEntry).file(resolve, reject),
          )
          const relPath = prefix + file.name
          Object.defineProperty(file, "webkitRelativePath", { value: relPath, configurable: true })
          files.push(file)
          return
        }
        if (!entry.isDirectory) return
        const dirPath = prefix + entry.name
        dirs.push(dirPath)
        const children = await readAll((entry as FileSystemDirectoryEntry).createReader())
        for (const child of children) await traverse(child, dirPath + "/")
      }

      for (const entry of entries) await traverse(entry, "")
      if (files.length === 0) return
      if (!await ensureAuth()) return

      for (const dir of dirs) {
        try {
          await fetch(newUrl(state.currentPath, dir) + "/", { method: "MKCOL" })
        } catch {}
      }
      await startUpload(files, state.currentPath)
    },
    [ensureAuth, state.currentPath, startUpload],
  )

  // 拖拽上传：处理全部 items，而不是只看第一个
  useEffect(() => {
    const el = dropRef.current
    if (!el) return

    const isFileDrag = (event: DragEvent) =>
      Array.from(event.dataTransfer?.types || []).includes("Files")

    const prevent = (event: DragEvent) => {
      if (!isFileDrag(event)) return
      event.preventDefault()
      event.stopPropagation()
    }

    const handleDragEnter = (event: DragEvent) => {
      if (!isFileDrag(event)) return
      event.preventDefault()
      setDragging(true)
    }

    const handleDragLeave = (event: DragEvent) => {
      if (event.target === el && !el.contains(event.relatedTarget as Node | null)) setDragging(false)
    }

    const handleDrop = (event: DragEvent) => {
      if (!isFileDrag(event)) return
      event.preventDefault()
      event.stopPropagation()
      setDragging(false)
      if (!state.currentData?.allow_upload) return

      const items = Array.from(event.dataTransfer?.items || [])
      const entries = items
        .map(item => (typeof item.webkitGetAsEntry === "function" ? item.webkitGetAsEntry() : null))
        .filter((entry): entry is FileSystemEntry => !!entry)

      if (entries.length > 0) {
        startEntryUpload(entries)
        return
      }
      const files = Array.from(event.dataTransfer?.files || [])
      if (files.length > 0) startUpload(files)
    }

    const events: Array<[string, (event: DragEvent) => void]> = [
      ["dragenter", handleDragEnter],
      ["dragover", prevent],
      ["dragleave", handleDragLeave],
      ["drop", handleDrop],
    ]
    events.forEach(([name, handler]) => el.addEventListener(name, handler as EventListener))
    return () => events.forEach(([name, handler]) => el.removeEventListener(name, handler as EventListener))
  }, [startEntryUpload, startUpload, state.currentData?.allow_upload])

  // 弹窗/侧边抽屉在 body 的 portal 中，拖拽越界时也要阻止浏览器直接打开文件
  useEffect(() => {
    const block = (event: DragEvent) => {
      if (Array.from(event.dataTransfer?.types || []).includes("Files")) event.preventDefault()
    }
    window.addEventListener("dragover", block)
    window.addEventListener("drop", block)
    return () => {
      window.removeEventListener("dragover", block)
      window.removeEventListener("drop", block)
    }
  }, [])

  // 上传中离开保护
  useEffect(() => {
    const handler = (event: BeforeUnloadEvent) => {
      if (isUploading()) event.preventDefault()
    }
    window.addEventListener("beforeunload", handler)
    return () => window.removeEventListener("beforeunload", handler)
  }, [])

  const showPreview = !!state.selectedPath && !state.selectedPath.endsWith("/")
  const paths = visiblePaths(state.currentData?.paths || [])
  const hasItems = paths.length > 0
  const readmeName = paths.find(path => path.name.toLowerCase() === "readme.md")?.name

  const sidebarDefaultWidth = Math.max(200, Math.min(360, Math.floor(window.innerWidth * 0.2)))

  return (
    <div ref={dropRef} className="h-full flex overflow-hidden relative">
      <ResizablePanel
        defaultWidth={sidebarDefaultWidth}
        minWidth={200}
        maxWidth={Math.floor(window.innerWidth * 0.5)}
        collapsed={!state.sidebarOpen}
        storageKey="sidebar-width"
      >
        <Sidebar config={config} dark={dark}>
          <FileTree />
        </Sidebar>
      </ResizablePanel>
      <MainPanel
        toolbar={<Toolbar />}
        content={
          showPreview ? (
            <FilePreview />
          ) : (
            <div className="px-4 pt-0 pb-4">
              {!hasItems ? (
                <Empty>
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <FolderOpen />
                    </EmptyMedia>
                    <EmptyTitle>
                      {state.currentData?.dir_exists === false ? "No folder" : "Empty folder"}
                    </EmptyTitle>
                    <EmptyDescription>
                      {state.currentData?.dir_exists === false
                        ? "Folder will be created when a file is uploaded."
                        : "This folder has no files or subdirectories yet."}
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                <>
                  {state.viewMode === "icons" ? <IconView /> : <DirTable />}
                  <ReadmePreview currentPath={state.currentPath} readmeName={readmeName} />
                </>
              )}
            </div>
          )
        }
      />
      <UploadProgressSheet />
      {dragging && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-background/60 backdrop-blur-sm">
          <div className="rounded-xl border-2 border-dashed border-ring px-10 py-8 text-sm font-medium">
            Drop files to upload
          </div>
        </div>
      )}
    </div>
  )
}

export default function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  )
}
