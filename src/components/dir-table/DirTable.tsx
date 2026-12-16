import { memo, useEffect, useMemo, useState } from "react"
import { useVirtualizer } from "@tanstack/react-virtual"
import { ArrowRightLeft, Download, FileSymlink, FolderSymlink, Trash2 } from "lucide-react"
import { useAppState } from "@/context/AppContext"
import { ContextMenu, ContextMenuTrigger } from "@/components/ui/context-menu"
import { Button } from "@/components/ui/button"
import { VscFileIcon } from "@/components/file-tree/VscFileIcon"
import { useDirInteractions } from "@/components/dir-table/DirInteractions"
import { itemMtime, itemSize, useSortedPaths, type SortKey, type SortState } from "@/lib/dirItems"
import { useScrollContainer } from "@/lib/scrollContainer"
import { useVirtualScrollMargin } from "@/lib/virtual"
import type { PathItem } from "@/types/dufs"

/** 行高固定，虚拟滚动因此无需逐行测量（文件名超长时省略） */
const ROW_HEIGHT = 40
const GRID_TEMPLATE = "2.5rem minmax(0,1fr) 9rem 6rem 7rem"

function getIcon(item: PathItem) {
  switch (item.path_type) {
    case "Dir": return <VscFileIcon fileName={item.name} isDir className="size-5 shrink-0" />
    case "SymlinkDir": return <FolderSymlink className="size-5 shrink-0 text-muted-foreground" />
    case "SymlinkFile": return <FileSymlink className="size-5 shrink-0 text-muted-foreground" />
    default: return <VscFileIcon fileName={item.name} className="size-5 shrink-0" />
  }
}

interface RowProps {
  item: PathItem
  index: number
  top: number
  allowUpload: boolean
  allowDelete: boolean
  onOpen: (item: PathItem) => void
  onMove: (item: PathItem) => void
  onDelete: (item: PathItem) => void
  onDownload: (item: PathItem) => void
}

const Row = memo(function Row({
  item, index, top, allowUpload, allowDelete, onOpen, onMove, onDelete, onDownload,
}: RowProps) {
  const size = useMemo(() => itemSize(item), [item])
  const mtime = itemMtime(item)

  return (
    <div
      role="row"
      data-dir-index={index}
      className="absolute left-0 w-full grid items-center gap-2 px-2 border-b border-border/60
                 text-sm cursor-pointer transition-colors hover:bg-muted/50"
      style={{ top, height: ROW_HEIGHT, gridTemplateColumns: GRID_TEMPLATE }}
      onClick={() => onOpen(item)}
    >
      <span role="cell" className="flex items-center">{getIcon(item)}</span>
      <span role="cell" className="min-w-0">
        <span className="block truncate font-medium text-primary hover:underline">{item.name}</span>
      </span>
      <span role="cell" className="text-muted-foreground tabular-nums">{mtime}</span>
      <span role="cell" className="text-muted-foreground text-right tabular-nums">{size}</span>
      <span role="cell" className="flex items-center gap-0.5 justify-end">
        {allowUpload && (
          <Button variant="ghost" size="icon" onClick={event => { event.stopPropagation(); onMove(item) }} title="Move / Rename">
            <ArrowRightLeft data-icon />
          </Button>
        )}
        {allowDelete && (
          <Button variant="ghost" size="icon" onClick={event => { event.stopPropagation(); onDelete(item) }} title="Delete">
            <Trash2 data-icon />
          </Button>
        )}
        <Button variant="ghost" size="icon" onClick={event => { event.stopPropagation(); onDownload(item) }} title="Download">
          <Download data-icon />
        </Button>
      </span>
    </div>
  )
})

export function DirTable() {
  const { state } = useAppState()
  const [sort, setSort] = useState<SortState>({ key: "name", order: "asc" })
  const items = useSortedPaths(sort)
  const { actions, allowUpload, allowDelete, onContextMenu, menu, dialogs, startMove, startDelete } =
    useDirInteractions(items)

  const scrollRef = useScrollContainer()
  const [listEl, setListEl] = useState<HTMLDivElement | null>(null)
  const scrollMargin = useVirtualScrollMargin(scrollRef, listEl, state.currentPath)

  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 12,
    scrollMargin,
    getItemKey: index => items[index]?.name ?? index,
  })

  // 切换目录后回到顶部，避免沿用上一个目录的滚动位置
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0
  }, [state.currentPath, scrollRef])

  const open = actions.open
  // 解构出稳定引用，避免 Parent 每次渲染都给 memo 行传入新函数
  const download = actions.download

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

  if (!state.currentData || items.length === 0) return null

  return (
    <ContextMenu>
      <div role="table" aria-rowcount={items.length + 1} aria-label="Files">
        <div
          role="row"
          className="sticky top-0 z-10 -mx-4 px-4 grid items-center gap-2 h-10 border-b bg-background"
          style={{ gridTemplateColumns: GRID_TEMPLATE }}
        >
          <span role="columnheader" />
          <span role="columnheader" className="px-2">{sortHeader("Name", "name")}</span>
          <span role="columnheader" className="px-2">{sortHeader("Last Modified", "mtime")}</span>
          <span role="columnheader" className="px-2 text-right">{sortHeader("Size", "size")}</span>
          <span role="columnheader" className="px-2 text-right text-muted-foreground font-medium">Actions</span>
        </div>

        <ContextMenuTrigger
          ref={setListEl}
          role="rowgroup"
          onContextMenu={onContextMenu}
          className="relative w-full"
          style={{ height: virtualizer.getTotalSize() }}
        >
          {virtualizer.getVirtualItems().map(virtualRow => {
            const item = items[virtualRow.index]
            if (!item) return null
            return (
              <Row
                key={virtualRow.key}
                item={item}
                index={virtualRow.index}
                top={virtualRow.start - scrollMargin}
                allowUpload={allowUpload}
                allowDelete={allowDelete}
                onOpen={open}
                onMove={startMove}
                onDelete={startDelete}
                onDownload={download}
              />
            )
          })}
        </ContextMenuTrigger>
      </div>
      {menu}
      {dialogs}
    </ContextMenu>
  )
}
