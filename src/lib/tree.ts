import type { TreeStateNode } from "@/types/dufs"

export function findNode(nodes: TreeStateNode[], path: string): TreeStateNode | null {
  for (const node of nodes) {
    if (node.element.path === path) return node
    if (node.children) {
      const found = findNode(node.children, path)
      if (found) return found
    }
  }
  return null
}
