import { useEffect, useCallback, useRef } from "react"
import { useAppState } from "@/context/AppContext"
import { findNode } from "@/lib/tree"
import { fetchIndexData, pushHistory } from "@/api/dufs"
import { pathsToEntries } from "@/lib/utils"
import type { TreeStateNode } from "@/types/dufs"

export function useFileTree() {
  const { state, dispatch } = useAppState()
  const treeNavRef = useRef(false)
  const collapsedPathsRef = useRef<Set<string>>(new Set())
  const treeRef = useRef(state.tree)

  // 在 effect 中同步最新 tree，供其它 effect 读取而不作为依赖，避免 stale 变化误触发自动展开
  useEffect(() => {
    treeRef.current = state.tree
  }, [state.tree])

  // 树为空时，用当前目录数据兜底填充（根节点直接就是当前目录的子项）
  useEffect(() => {
    if (state.tree.length > 0) return
    if (!state.currentData?.paths) return
    const entries = pathsToEntries(state.currentData.paths, state.currentPath)
    const treePath = state.currentPath.replace(/\/$/, "") || "/"
    dispatch({ type: "TREE_SET_CHILDREN", parentPath: treePath, entries })
  }, [state.currentPath, state.currentData, state.tree.length, dispatch])

  // 主面板导航时，自动逐级展开并选中对应树节点
  useEffect(() => {
    if (!state.currentPath || state.currentPath === "/") return
    if (treeRef.current.length === 0) return

    const isExternalNav = !treeNavRef.current
    treeNavRef.current = false

    const normalized = state.currentPath.replace(/\/$/, "")
    if (!normalized) return

    let partialPath = ""
    for (const segment of normalized.split("/").filter(Boolean)) {
      partialPath += "/" + segment
      const node = findNode(treeRef.current, partialPath)
      if (!node) return
      if (node.element.isDir && (node.children === null || node.stale)) {
        // 用户手动收起的目录不自动展开；正在加载中的目录不重复展开
        if (!collapsedPathsRef.current.has(partialPath) && state.loadingPath !== partialPath) {
          dispatch({ type: "TREE_EXPAND", path: partialPath })
        }
        return
      }
    }

    if (isExternalNav) dispatch({ type: "TREE_SELECT", path: normalized + "/" })
  }, [state.currentPath, state.tree.length, state.loadingPath, dispatch])

  // 当前路径变化时清空「手动收起」记录
  useEffect(() => {
    if (state.currentPath) collapsedPathsRef.current.clear()
  }, [state.currentPath])

  // 懒加载被展开目录的子节点
  useEffect(() => {
    if (!state.loadingPath) return
    const path = state.loadingPath
    const dirPath = path.endsWith("/") ? path : path + "/"
    fetchIndexData(dirPath)
      .then(data => {
        dispatch({ type: "TREE_SET_CHILDREN", parentPath: path, entries: pathsToEntries(data.paths || [], path) })
      })
      .catch(() => {
        dispatch({ type: "TREE_SET_CHILDREN", parentPath: path, entries: [] })
      })
  }, [state.loadingPath, dispatch])

  const handleToggle = useCallback(
    (path: string) => {
      const node = findNode(state.tree, path)
      if (!node || !node.element.isDir) return
      if (node.children !== null && !node.stale) {
        collapsedPathsRef.current.add(path)
        dispatch({ type: "TREE_COLLAPSE", path })
      } else {
        collapsedPathsRef.current.delete(path)
        dispatch({ type: "TREE_EXPAND", path })
      }
    },
    [state.tree, dispatch],
  )

  /** 点击文件：选中并在主面板预览 */
  const handleSelect = useCallback(
    (path: string) => {
      treeNavRef.current = true
      pushHistory(path.includes("?") ? path : path + "?view")
      dispatch({ type: "TREE_SELECT", path })
    },
    [dispatch],
  )

  /** 点击目录：切换主面板目录 */
  const handleNavigate = useCallback(
    async (path: string) => {
      treeNavRef.current = true
      const dirPath = path.endsWith("/") ? path : path + "/"
      try {
        const data = await fetchIndexData(dirPath)
        pushHistory(dirPath)
        dispatch({ type: "SET_CURRENT", path: dirPath, data })
      } catch (error) {
        console.error("Tree navigation failed:", error)
      }
    },
    [dispatch],
  )

  const handleCollapseAll = useCallback(() => {
    const collect = (nodes: TreeStateNode[]): void => {
      for (const node of nodes) {
        if (node.element.isDir) collapsedPathsRef.current.add(node.element.path)
        if (node.children) collect(node.children)
      }
    }
    collect(state.tree)
    dispatch({ type: "TREE_COLLAPSE_ALL" })
  }, [state.tree, dispatch])

  return {
    tree: state.tree,
    loadingPath: state.loadingPath,
    selectedPath: state.selectedPath,
    handleToggle,
    handleSelect,
    handleNavigate,
    handleCollapseAll,
  }
}
