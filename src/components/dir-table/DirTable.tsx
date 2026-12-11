import { useMemo, useState } from "react"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { useAppState } from "@/context/AppContext"
import { formatFileSize, formatDirSize, formatMtime, visiblePaths } from "@/lib/utils"
import { Download, Trash2, ArrowRightLeft, FolderSymlink, FileSymlink } from "lucide-react"
import { VscFileIcon } from "@/components/file-tree/VscFileIcon"
import { DeleteDialog } from "@/components/dialogs/DeleteDialog"
import { MoveRenameDialog } from "@/components/dialogs/MoveRenameDialog"
import { ContextMenu, ContextMenuTrigger, ContextMenuContent, ContextMenuItem, ContextMenuSeparator } from "@/components/ui/context-menu"
import { useFileActions } from "@/hooks/useFileActions"
import type { PathItem } from "@/types/dufs"

function getIcon(item: PathItem) {
  switch (item.path_type) {
    case "Dir": return <VscFileIcon fileName={item.name} isDir className="size-5 shrink-0" />
    case "SymlinkDir": return <FolderSymlink className="size-5 shrink-0 text-muted-foreground" />
    case "SymlinkFile": return <FileSymlink className="size-5 shrink-0 text-muted-foreground" />
    default: return <VscFileIcon fileName={item.name} className="size-5 shrink-0" />
  }
}

type SortKey = "name" | "mtime" | "size"

export function DirTable() {
  const { state } = useAppState()
  const actions = useFileActions()
  const [deleteTarget, setDeleteTarget] = useState<PathItem | null>(null)
  const [moveTarget, setMoveTarget] = useState<PathItem | null>(null)
  const [busy, setBusy] = useState(false)
  const [sort, setSort] = useState<{ key: SortKey; order: "asc" | "desc" }>({ key: "name", order: "asc" })

  const sorted = useMemo(() => {
    const paths = visiblePaths(state.currentData?.paths || [])
    return [...paths].sort((a, b) => {
      const aIsDir = a.path_type.endsWith("Dir") ? 1 : 0
      const bIsDir = b.path_type.endsWith("Dir") ? 1 : 0
      if (aIsDir !== bIsDir) return bIsDir - aIsDir
      const cmp =
        sort.key === "name" ? a.name.localeCompare(b.name)
          : sort.key === "mtime" ? a.mtime - b.mtime
            : a.size - b.size
      return sort.order === "asc" ? cmp : -cmp
    })
  }, [state.currentData?.paths, sort])

  if (!state.currentData || sorted.length === 0) return null

  const sortHeader = (label: string, key: SortKey) => (
    <Button
      variant="ghost"
      size="sm"
      className="h-auto p-0 font-normal text-muted-foreground hover:text-foreground"
      onClick={() => setSort(prev => ({ key, order: prev.key === key && prev.order === "asc" ? "desc" : "asc" }))}
    >
      {label}
      {sort.key === key && <span className="ml-1 text-xs">{sort.order === "asc" ? "↑" : "↓"}</span>}
    </Button>
  )

  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-8" />
            <TableHead>{sortHeader("Name", "name")}</TableHead>
            <TableHead className="w-36">{sortHeader("Last Modified", "mtime")}</TableHead>
            <TableHead className="w-24 text-right">{sortHeader("Size", "size")}</TableHead>
            <TableHead className="w-28 text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sorted.map(item => {
            const isDir = item.path_type.endsWith("Dir")
            return (
              <ContextMenu key={item.name}>
                <ContextMenuTrigger
                  render={<TableRow className="cursor-pointer hover:bg-muted/50" />}
                  onClick={() => actions.open(item)}
                >
                  <TableCell>{getIcon(item)}</TableCell>
                  <TableCell className="font-medium">
                    <span className="text-primary hover:underline">{item.name}</span>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground tabular-nums">{formatMtime(item.mtime)}</TableCell>
                  <TableCell className="text-sm text-muted-foreground text-right tabular-nums">
                    {isDir ? formatDirSize(item.size) : formatFileSize(item.size).join(" ")}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-0.5 justify-end">
                      {state.currentData?.allow_upload && (
                        <Button variant="ghost" size="icon" onClick={event => { event.stopPropagation(); setMoveTarget(item) }} title="Move / Rename">
                          <ArrowRightLeft data-icon />
                        </Button>
                      )}
                      {state.currentData?.allow_delete && (
                        <Button variant="ghost" size="icon" onClick={event => { event.stopPropagation(); setDeleteTarget(item) }} title="Delete">
                          <Trash2 data-icon />
                        </Button>
                      )}
                      <Button variant="ghost" size="icon" onClick={event => { event.stopPropagation(); actions.download(item) }} title="Download">
                        <Download data-icon />
                      </Button>
                    </div>
                  </TableCell>
                </ContextMenuTrigger>
                <ContextMenuContent>
                  <ContextMenuItem onClick={() => actions.copyLink(item)}>Copy Link</ContextMenuItem>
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
        </TableBody>
      </Table>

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
