import { useRef, useMemo } from "react"
import { useVirtualizer } from "@tanstack/react-virtual"
import { FoldVertical } from "lucide-react"
import { TreeNodeComponent } from "./TreeNode"
import { useFileTree } from "@/hooks/useFileTree"
import type { TreeStateNode } from "@/types/dufs"

interface FlatNode {
  node: TreeStateNode
  depth: number
}

/**
 * 把树摊平成可见列表。
 * 只保存节点引用和深度（不复制节点对象），这样树状态更新时
 * TreeNodeComponent 仍能按引用短路，大目录下不会整棵树重渲染。
 */
function flattenTree(nodes: TreeStateNode[]): FlatNode[] {
  const result: FlatNode[] = []
  const walk = (list: TreeStateNode[], depth: number) => {
    for (const node of list) {
      result.push({ node, depth })
      if (node.children && !node.stale) walk(node.children, depth + 1)
    }
  }
  walk(nodes, 0)
  return result
}

/** 行高固定：侧边栏节点是单行文本，固定高度比逐行测量快且滚动更稳 */
const ROW_HEIGHT = 28

export function FileTree() {
  const { tree, loadingPath, selectedPath, handleToggle, handleSelect, handleNavigate, handleCollapseAll } = useFileTree()
  const scrollRef = useRef<HTMLDivElement>(null)

  const flatNodes = useMemo(() => flattenTree(tree), [tree])

  const virtualizer = useVirtualizer({
    count: flatNodes.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 8,
    getItemKey: index => flatNodes[index]?.node.element.path ?? index,
  })

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-4 py-2.5 shrink-0">
        <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-widest select-none">
          Explorer
        </span>
        <button
          type="button"
          onClick={handleCollapseAll}
          title="Collapse Folders in Explorer"
          aria-label="Collapse Folders in Explorer"
          className="text-muted-foreground hover:text-foreground hover:bg-sidebar-accent rounded p-1 transition-colors"
        >
          <FoldVertical className="size-4" />
        </button>
      </div>
      <div ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden">
        <div role="tree" className="px-2 pt-1 pb-3 relative" style={{ height: virtualizer.getTotalSize() + 16 }}>
          {virtualizer.getVirtualItems().map(virtualItem => {
            const flat = flatNodes[virtualItem.index]
            if (!flat) return null
            const node = flat.node
            return (
              <div
                key={virtualItem.key}
                data-index={virtualItem.index}
                className="absolute top-0 left-0 w-full"
                style={{ transform: `translateY(${virtualItem.start}px)` }}
              >
                <TreeNodeComponent
                  node={node}
                  depth={flat.depth}
                  loading={loadingPath === node.element.path}
                  selected={selectedPath?.replace(/\/$/, "") === node.element.path}
                  onToggle={handleToggle}
                  onSelect={handleSelect}
                  onNavigate={handleNavigate}
                />
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
