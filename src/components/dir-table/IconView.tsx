import { useMemo, useState } from "react"
import { useAppState } from "@/context/AppContext"
import { formatFileSize, formatDirSize, visiblePaths } from "@/lib/utils"
import { Download, Trash2, ArrowRightLeft, FolderSymlink, FileSymlink, Link2 } from "lucide-react"
import { VscFileIcon } from "@/components/file-tree/VscFileIcon"
import { DeleteDialog } from "@/components/dialogs/DeleteDialog"
import { MoveRenameDialog } from "@/components/dialogs/MoveRenameDialog"
import { Button } from "@/components/ui/button"
import { ContextMenu, ContextMenuTrigger, ContextMenuContent, ContextMenuItem, ContextMenuSeparator } from "@/components/ui/context-menu"
import { useFileActions } from "@/hooks/useFileActions"
import type { PathItem } from "@/types/dufs"

function getLargeIcon(item: PathItem) {
  switch (item.path_type) {
    case "Dir": return <VscFileIcon fileName={item.name} isDir className="size-10 shrink-0" />
    case "SymlinkDir": return <FolderSymlink className="size-10 shrink-0 text-muted-foreground" />
    case "SymlinkFile": return <FileSymlink className="size-10 shrink-0 text-muted-foreground" />
    default: return <VscFileIcon fileName={item.name} className="size-10 shrink-0" />
  }
}

export function IconView() {
  const { state } = useAppState()
  const actions = useFileActions()
  const [deleteTarget, setDeleteTarget] = useState<PathItem | null>(null)
  const [moveTarget, setMoveTarget] = useState<PathItem | null>(null)
  const [busy, setBusy] = useState(false)
  const [sort, setSort] = useState<{ key: "name" | "mtime"; order: "asc" | "desc" }>({ key: "name", order: "asc" })

  const sorted = useMemo(() => {
    const paths = visiblePaths(state.currentData?.paths || [])
    return [...paths].sort((a, b) => {
      const aIsDir = a.path_type.endsWith("Dir") ? 1 : 0
      const bIsDir = b.path_type.endsWith("Dir") ? 1 : 0
      if (aIsDir !== bIsDir) return bIsDir - aIsDir
      const cmp = sort.key === "name" ? a.name.localeCompare(b.name) : a.mtime - b.mtime
      return sort.order === "asc" ? cmp : -cmp
    })
  }, [state.currentData?.paths, sort])

  if (!state.currentData || sorted.length === 0) return null

  const toggleSort = (key: "name" | "mtime") => {
    setSort(prev => ({ key, order: prev.key === key && prev.order === "asc" ? "desc" : "asc" }))
  }

  return (
    <>
      <div className="flex items-center gap-2 mb-3">
        <span className="text-xs text-muted-foreground">
          {sorted.length} {sorted.length === 1 ? "item" : "items"}
        </span>
        <div className="flex gap-1 ml-auto">
          <Button variant="ghost" size="sm" className="text-xs h-6" onClick={() => toggleSort("name")}>
            Name {sort.key === "name" ? (sort.order === "asc" ? "↑" : "↓") : ""}
          </Button>
          <Button variant="ghost" size="sm" className="text-xs h-6" onClick={() => toggleSort("mtime")}>
            Date {sort.key === "mtime" ? (sort.order === "asc" ? "↑" : "↓") : ""}
          </Button>
        </div>
      </div>
      <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))" }}>
        {sorted.map(item => {
          const isDir = item.path_type.endsWith("Dir")
          return (
            <ContextMenu key={item.name}>
              <ContextMenuTrigger
                className="flex flex-col items-center gap-1.5 p-3 rounded-lg border border-border
                           hover:bg-muted/50 cursor-pointer transition-colors group relative"
                onClick={() => actions.open(item)}
              >
                <div className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity flex gap-0.5">
                  {state.currentData?.allow_upload && (
                    <Button variant="ghost" size="icon-xs" onClick={event => { event.stopPropagation(); setMoveTarget(item) }} title="Move / Rename">
                      <ArrowRightLeft />
                    </Button>
                  )}
                  {state.currentData?.allow_delete && (
                    <Button variant="ghost" size="icon-xs" onClick={event => { event.stopPropagation(); setDeleteTarget(item) }} title="Delete">
                      <Trash2 />
                    </Button>
                  )}
                  <Button variant="ghost" size="icon-xs" onClick={event => { event.stopPropagation(); actions.download(item) }} title="Download">
                    <Download />
                  </Button>
                </div>

                <div className="mt-3">{getLargeIcon(item)}</div>
                <span className="text-sm text-center leading-tight break-all line-clamp-2 text-primary group-hover:underline">
                  {item.name}
                </span>
                <span className="text-[11px] text-muted-foreground text-center">
                  {isDir ? formatDirSize(item.size) : formatFileSize(item.size).join(" ")}
                </span>
              </ContextMenuTrigger>
              <ContextMenuContent>
                <ContextMenuItem onClick={() => actions.copyLink(item)}>
                  <Link2 />
                  Copy Link
                </ContextMenuItem>
                <ContextMenuItem onClick={() => actions.download(item)}>
                  <Download />
                  Download
                </ContextMenuItem>
                {state.currentData?.allow_upload && (
                  <ContextMenuItem onClick={() => setMoveTarget(item)}>
                    <ArrowRightLeft />
                    Move / Rename
                  </ContextMenuItem>
                )}
                {state.currentData?.allow_delete && (
                  <>
                    <ContextMenuSeparator />
                    <ContextMenuItem variant="destructive" onClick={() => setDeleteTarget(item)}>
                      <Trash2 />
                      Delete
                    </ContextMenuItem>
                  </>
                )}
              </ContextMenuContent>
            </ContextMenu>
          )
        })}
      </div>

      <DeleteDialog
        open={!!deleteTarget}
        name={deleteTarget?.name ?? ""}
        busy={busy}
        onConfirm={async () => {
          if (!deleteTarget) return
          setBusy(true)
          try {
            await actions.remove(deleteTarget)
            setDeleteTarget(null)
          } catch (error) {
            console.error("Delete failed:", error)
          } finally {
            setBusy(false)
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />

      <MoveRenameDialog
        key={moveTarget?.name ?? "closed"}
        open={!!moveTarget}
        item={moveTarget}
        onConfirm={async (newPath, overwrite) => {
          if (!moveTarget) return
          const ok = await actions.move(moveTarget, newPath, overwrite)
          if (!ok) throw new Error("Target already exists")
          setMoveTarget(null)
        }}
        onCancel={() => setMoveTarget(null)}
      />
    </>
  )
}
