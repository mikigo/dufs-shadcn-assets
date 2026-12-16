import { useMemo } from "react"
import { useAppState } from "@/context/AppContext"
import { compareNames, formatDirSize, formatFileSize, formatMtime, visiblePaths } from "@/lib/utils"
import type { PathItem } from "@/types/dufs"

export type SortKey = "name" | "mtime" | "size"
export type SortOrder = "asc" | "desc"
export interface SortState {
  key: SortKey
  order: SortOrder
}

/** 目录优先、再按当前列排序；mtime/size 相同时用名称升序决胜，保证顺序稳定 */
function compareItems(a: PathItem, b: PathItem, sort: SortState): number {
  const aIsDir = a.path_type.endsWith("Dir") ? 1 : 0
  const bIsDir = b.path_type.endsWith("Dir") ? 1 : 0
  if (aIsDir !== bIsDir) return bIsDir - aIsDir

  if (sort.key === "name") {
    return sort.order === "asc" ? compareNames(a.name, b.name) : compareNames(b.name, a.name)
  }

  const cmp = sort.key === "mtime" ? a.mtime - b.mtime : a.size - b.size
  if (cmp !== 0) return sort.order === "asc" ? cmp : -cmp
  return compareNames(a.name, b.name)
}

/** 当前目录的可见条目（已过滤系统目录并按当前排序） */
export function useSortedPaths(sort: SortState): PathItem[] {
  const { state } = useAppState()
  const paths = state.currentData?.paths
  const { key, order } = sort
  return useMemo(() => {
    const items = visiblePaths(paths || [])
    const sortState: SortState = { key, order }
    return [...items].sort((a, b) => compareItems(a, b, sortState))
  }, [paths, key, order])
}

/** 行内格式化：只对可见行调用，格式化开销与渲染行数成正比 */
export function itemMtime(item: PathItem): string {
  return formatMtime(item.mtime)
}

export function itemSize(item: PathItem): string {
  return item.path_type.endsWith("Dir")
    ? formatDirSize(item.size)
    : formatFileSize(item.size).join(" ")
}
