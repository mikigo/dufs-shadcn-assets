import { ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"
import type { TreeStateNode } from "@/types/dufs"
import { VscFileIcon } from "./VscFileIcon"

interface Props {
  node: TreeStateNode
  depth: number
  loading: boolean
  selected: boolean
  onToggle: (path: string) => void
  onSelect: (path: string) => void
  onNavigate: (path: string) => void
}

const iconCls = "shrink-0 size-5"

export function TreeNodeComponent({ node, depth, loading, selected, onToggle, onSelect, onNavigate }: Props) {
  const { element } = node
  const expanded = node.children !== null && !node.stale

  return (
    <div
      role="treeitem"
      aria-expanded={element.isDir ? expanded : undefined}
      aria-selected={selected}
      tabIndex={-1}
      className={cn(
        "flex items-center gap-1.5 w-full py-1 text-[13px] rounded-md text-left",
        "transition-colors duration-100 leading-tight cursor-pointer group",
        "hover:bg-sidebar-accent",
        selected && "bg-sidebar-accent font-semibold",
      )}
      style={{ paddingLeft: depth * 16 + 8, paddingRight: 8 }}
      onClick={() => (element.isDir ? onNavigate(element.path) : onSelect(element.path))}
    >
      <button
        type="button"
        onClick={event => {
          event.stopPropagation()
          if (element.isDir) onToggle(element.path)
        }}
        className={cn(
          "shrink-0 p-0.5 rounded-sm hover:bg-background/60 transition-colors",
          !element.isDir && "invisible",
        )}
        aria-label={expanded ? "Collapse" : "Expand"}
      >
        <ChevronRight
          className={cn("shrink-0 size-4 text-muted-foreground transition-transform", expanded && "rotate-90")}
        />
      </button>

      <div className="flex items-center gap-1.5 min-w-0 flex-1 pointer-events-none">
        <VscFileIcon fileName={element.name} isDir={element.isDir} className={iconCls} />
        <span className="truncate">{element.name}</span>
        {loading && (
          <span className="ml-auto size-3 border-2 border-muted-foreground/30 border-t-muted-foreground rounded-full animate-spin shrink-0" />
        )}
      </div>
    </div>
  )
}
