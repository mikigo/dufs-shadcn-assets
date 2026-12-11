import { useState, useCallback } from "react"
import { useAppState } from "@/context/AppContext"
import { baseNameFromUrl, pushHistory } from "@/api/dufs"
import { isTextLike } from "@/lib/utils"
import { TextPreview } from "./TextPreview"
import { EditPreview } from "./EditPreview"
import { OfvPreview } from "./OfvPreview"
import { X, Pen, RefreshCw } from "lucide-react"

export function FilePreview() {
  const { state, dispatch } = useAppState()
  const [editing, setEditing] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)

  const handleRefresh = useCallback(() => setRefreshKey(key => key + 1), [])

  if (!state.selectedPath) return null

  const selectedPath = state.selectedPath
  const fileName = baseNameFromUrl(selectedPath)
  const text = isTextLike(fileName)
  const locked = state.lockedFiles.includes(selectedPath) || state.lockedFiles.includes(decodeSafe(selectedPath))
  const canEdit = text && !locked && state.currentData?.allow_upload !== false

  const parentDir = selectedPath.substring(0, selectedPath.lastIndexOf("/") + 1) || "/"

  const handleClose = () => {
    dispatch({ type: "TREE_SELECT", path: null })
    pushHistory(parentDir)
  }

  return (
    <div className="h-full flex flex-col">
      <div className="px-4 py-2.5 border-b border-border text-sm font-medium flex items-center gap-2 bg-background">
        <span className="truncate">{fileName}</span>
        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            onClick={handleRefresh}
            className="p-1 rounded-sm hover:bg-muted transition-colors"
            title="Refresh"
          >
            <RefreshCw className="size-3.5" />
          </button>
          {canEdit && !editing && (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="p-1 rounded-sm hover:bg-muted transition-colors"
              title="Edit"
            >
              <Pen className="size-4" />
            </button>
          )}
          <button
            type="button"
            onClick={handleClose}
            className="p-1 rounded-sm hover:bg-muted transition-colors"
            title="Close"
          >
            <X className="size-4" />
          </button>
        </div>
      </div>
      <div className="flex-1 min-h-0 overflow-auto bg-muted/30">
        {text ? (
          editing ? (
            <EditPreview
              key={refreshKey}
              filePath={selectedPath}
              onSave={() => setEditing(false)}
              onCancel={() => setEditing(false)}
            />
          ) : (
            <TextPreview key={refreshKey} filePath={selectedPath} />
          )
        ) : (
          <OfvPreview key={refreshKey} filePath={selectedPath} />
        )}
      </div>
    </div>
  )
}

function decodeSafe(value: string): string {
  try { return decodeURIComponent(value) } catch { return value }
}
