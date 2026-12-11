import { useAppState } from "@/context/AppContext"
import { Button } from "@/components/ui/button"
import { Upload, FolderPlus, FilePlus, Download, PanelLeft, LayoutGrid, List, RefreshCw } from "lucide-react"
import { createFolder, createFile, enqueueUpload, fetchIndexData, newUrl, pushHistory, withQuery, toRequestUrl } from "@/api/dufs"
import { pathsToEntries } from "@/lib/utils"
import { useRef, type Dispatch } from "react"
import type { AppAction } from "@/types/dufs"

async function refreshDir(currentPath: string, dispatch: Dispatch<AppAction>) {
  try {
    const data = await fetchIndexData(currentPath)
    dispatch({ type: "SET_CURRENT", path: data.href, data })
    if (data.paths) {
      dispatch({
        type: "TREE_SET_CHILDREN",
        parentPath: data.href.replace(/\/$/, "") || "/",
        entries: pathsToEntries(data.paths, data.href),
      })
    }
  } catch {}
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export function ActionButtons() {
  const { state, dispatch } = useAppState()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const uploadId = useRef(0)

  const handleUpload = (files: FileList) => {
    const valid = Array.from(files).filter(file => file.size > 0)
    if (valid.length === 0) return

    let pending = valid.length
    const done = () => {
      pending -= 1
      if (pending === 0) refreshDir(state.currentPath, dispatch)
    }

    for (const file of valid) {
      const id = ++uploadId.current
      const url = newUrl(state.currentPath, file.name)
      dispatch({ type: "ADD_UPLOAD", item: { id, name: file.name, file, url, uploaded: 0, status: "pending" } })
      enqueueUpload(id, file, url, {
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
  }

  const handleNewFolder = async () => {
    const name = prompt("Enter folder name")?.trim()
    if (!name) return
    try {
      await createFolder(newUrl(state.currentPath, name) + "/")
      await refreshDir(state.currentPath, dispatch)
    } catch (error) {
      alert(`Create folder failed: ${errorText(error)}`)
    }
  }

  const handleNewFile = async () => {
    const name = prompt("Enter file name")?.trim()
    if (!name) return
    const url = newUrl(state.currentPath, name)
    try {
      await createFile(url)
      await refreshDir(state.currentPath, dispatch)
      pushHistory(withQuery(url, { view: "" }))
      dispatch({ type: "TREE_SELECT", path: url })
    } catch (error) {
      alert(`Create file failed: ${errorText(error)}`)
    }
  }

  const handleDownload = () => {
    const anchor = document.createElement("a")
    anchor.href = toRequestUrl(state.currentPath) + (state.currentPath.includes("?") ? "&" : "?") + "zip"
    anchor.download = ""
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
  }

  const handleRefresh = async () => {
    const query = new URLSearchParams(window.location.search).get("q")
    const dir = state.currentPath.replace(/\/$/, "") || "/"
    const target = query ? withQuery(dir, { q: query }) : dir
    await refreshDir(target, dispatch)
  }

  const toggleView = () => {
    const next = state.viewMode === "icons" ? "list" : "icons"
    dispatch({ type: "SET_VIEW_MODE", mode: next })
    localStorage.setItem("dufs-view-mode", next)
  }

  return (
    <div className="flex items-center gap-1 ml-auto">
      {state.currentData?.allow_archive && (
        <Button variant="ghost" size="icon" onClick={handleDownload} title="Download ZIP">
          <Download data-icon />
        </Button>
      )}
      {state.currentData?.allow_upload && (
        <>
          <Button variant="ghost" size="icon" onClick={() => fileInputRef.current?.click()} title="Upload files">
            <Upload data-icon />
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="hidden"
            onChange={event => {
              if (event.target.files) handleUpload(event.target.files)
              event.target.value = ""
            }}
          />
          <Button variant="ghost" size="icon" onClick={handleNewFolder} title="New folder">
            <FolderPlus data-icon />
          </Button>
          <Button variant="ghost" size="icon" onClick={handleNewFile} title="New file">
            <FilePlus data-icon />
          </Button>
        </>
      )}
      <Button variant="ghost" size="icon" onClick={handleRefresh} title="Refresh">
        <RefreshCw data-icon />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        title={state.viewMode === "icons" ? "Show as list" : "Show as icons"}
        onClick={toggleView}
      >
        {state.viewMode === "icons" ? <LayoutGrid data-icon /> : <List data-icon />}
      </Button>
      <Button variant="ghost" size="icon" onClick={() => dispatch({ type: "TOGGLE_SIDEBAR" })} title="Toggle sidebar">
        <PanelLeft data-icon />
      </Button>
    </div>
  )
}
