import { memo, useEffect, useMemo, useState } from "react"
import { useVirtualizer } from "@tanstack/react-virtual"
import { ArrowRightLeft, Download, FileSymlink, FolderSymlink, Trash2 } from "lucide-react"
import { useAppState } from "@/context/AppContext"
import { ContextMenu, ContextMenuTrigger } from "@/components/ui/context-menu"
import { Button } from "@/components/ui/button"
import { VscFileIcon } from "@/components/file-tree/VscFileIcon"
import { useDirInteractions } from "@/components/dir-table/DirInteractions"
import { itemSize, useSortedPaths, type SortKey, type SortState } from "@/lib/dirItems"
import { useScrollContainer } from "@/lib/scrollContainer"
import { useElementWidth, useVirtualScrollMargin } from "@/lib/virtual"
import type { PathItem } from "@/types/dufs"

/** 网格布局参数：单元格最小宽度与间距，列数按容器宽度换算 */
const MIN_CELL_WIDTH = 148
const GAP = 12
/** 单元格高度 = 内边距 + 图标 + 两行文件名 + 大小 */
const CELL_HEIGHT = 132
const ROW_GAP = 12

function getLargeIcon(item: PathItem) {
  switch (item.path_type) {
    case "Dir": return <VscFileIcon fileName={item.name} isDir className="size-10 shrink-0" />
    case "SymlinkDir": return <FolderSymlink className="size-10 shrink-0 text-muted-foreground" />
    case "SymlinkFile": return <FileSymlink className="size-10 shrink-0 text-muted-foreground" />
    default: return <VscFileIcon fileName={item.name} className="size-10 shrink-0" />
  }
}

interface CellProps {
  item: PathItem
  index: number
  left: number
  width: number
  allowUpload: boolean
  allowDelete: boolean
  onOpen: (item: PathItem) => void
  onMove: (item: PathItem) => void
  onDelete: (item: PathItem) => void
  onDownload: (item: PathItem) => void
}

const Cell = memo(function Cell({
  item, index, left, width, allowUpload, allowDelete, onOpen, onMove, onDelete, onDownload,
}: CellProps) {
  const size = useMemo(() => itemSize(item), [item])

  return (
    <div
      role="gridcell"
      data-dir-index={index}
      className="absolute top-0 flex flex-col items-center gap-1.5 p-3 rounded-lg border border-border
                 hover:bg-muted/50 cursor-pointer transition-colors group"
      style={{ left, width, height: CELL_HEIGHT }}
      onClick={() => onOpen(item)}
    >
      <div className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity flex gap-0.5">
        {allowUpload && (
          <Button variant="ghost" size="icon-xs" onClick={event => { event.stopPropagation(); onMove(item) }} title="Move / Rename">
            <ArrowRightLeft />
          </Button>
        )}
        {allowDelete && (
          <Button variant="ghost" size="icon-xs" onClick={event => { event.stopPropagation(); onDelete(item) }} title="Delete">
            <Trash2 />
          </Button>
        )}
        <Button variant="ghost" size="icon-xs" onClick={event => { event.stopPropagation(); onDownload(item) }} title="Download">
          <Download />
        </Button>
      </div>

      <div className="mt-3">{getLargeIcon(item)}</div>
      <span className="w-full text-sm text-center leading-tight break-all line-clamp-2 text-primary group-hover:underline">
        {item.name}
      </span>
      <span className="text-[11px] text-muted-foreground text-center truncate w-full">{size}</span>
    </div>
  )
})

export function IconView() {
  const { state } = useAppState()
  const [sort, setSort] = useState<SortState>({ key: "name", order: "asc" })
  const items = useSortedPaths(sort)
  const { actions, allowUpload, allowDelete, onContextMenu, menu, dialogs, startMove, startDelete } =
    useDirInteractions(items)

  const scrollRef = useScrollContainer()
  const [listEl, setListEl] = useState<HTMLDivElement | null>(null)
  const width = useElementWidth(listEl)
  const scrollMargin = useVirtualScrollMargin(scrollRef, listEl, state.currentPath)

  const columns = Math.max(1, Math.floor((width + GAP) / (MIN_CELL_WIDTH + GAP)))
  const cellWidth = width > 0 ? (width - GAP * (columns - 1)) / columns : MIN_CELL_WIDTH
  const rowCount = Math.ceil(items.length / columns)

  const virtualizer = useVirtualizer({
    count: rowCount,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => CELL_HEIGHT + ROW_GAP,
    overscan: 3,
    scrollMargin,
    // 列数变化时行内容会整体改变，key 里带上列数与行首条目，避免复用错位
    getItemKey: row => `${columns}:${items[row * columns]?.name ?? row}`,
  })

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0
  }, [state.currentPath, scrollRef])

  const open = actions.open
  // 解构出稳定引用，避免 Parent 每次渲染都给 memo 单元格传入新函数
  const download = actions.download

  const toggleSort = (key: SortKey) => {
    setSort(prev => ({ key, order: prev.key === key && prev.order === "asc" ? "desc" : "asc" }))
  }

  if (!state.currentData || items.length === 0) return null

  return (
    <ContextMenu>
      <div className="flex items-center gap-2 mb-3 h-9">
        <span className="text-xs text-muted-foreground">
          {items.length} {items.length === 1 ? "item" : "items"}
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

      <ContextMenuTrigger
        ref={setListEl}
        role="grid"
        aria-colcount={columns}
        aria-rowcount={rowCount}
        onContextMenu={onContextMenu}
        className="relative w-full"
        style={{ height: Math.max(0, virtualizer.getTotalSize() - scrollMargin) }}
      >
        {virtualizer.getVirtualItems().map(virtualRow => {
          const start = virtualRow.index * columns
          const cells = []
          for (let lane = 0; lane < columns; lane++) {
            const index = start + lane
            const item = items[index]
            if (!item) break
            cells.push(
              <Cell
                key={item.name}
                item={item}
                index={index}
                left={lane * (cellWidth + GAP)}
                width={cellWidth}
                allowUpload={allowUpload}
                allowDelete={allowDelete}
                onOpen={open}
                onMove={startMove}
                onDelete={startDelete}
                onDownload={download}
              />,
            )
          }
          return (
            <div
              key={virtualRow.key}
              className="absolute left-0 w-full"
              style={{ top: virtualRow.start - scrollMargin, height: CELL_HEIGHT }}
            >
              {cells}
            </div>
          )
        })}
      </ContextMenuTrigger>
      {menu}
      {dialogs}
    </ContextMenu>
  )
}
