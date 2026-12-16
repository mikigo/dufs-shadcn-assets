import { useCallback } from "react"
import { useAppState } from "@/context/AppContext"
import { fetchIndexData, deletePath, movePath, newUrl, pushHistory, tokenGen, withQuery, toRequestUrl } from "@/api/dufs"
import { fileLinkUrl, copyText, pathsToEntries } from "@/lib/utils"
import type { PathItem } from "@/types/dufs"

/** 目录视图（网格 / 列表）共用的文件操作 */
export function useFileActions() {
  const { state, dispatch } = useAppState()
  const currentPath = state.currentPath

  const refreshCurrent = useCallback(async () => {
    const data = await fetchIndexData(currentPath)
    dispatch({ type: "SET_CURRENT", path: data.href, data })
    dispatch({
      type: "TREE_SET_CHILDREN",
      parentPath: data.href.replace(/\/$/, "") || "/",
      entries: pathsToEntries(data.paths || [], data.href),
    })
    return data
  }, [currentPath, dispatch])

  /** 删除后刷新；若删除的是正在预览的文件则关闭预览 */
  const remove = useCallback(
    async (item: PathItem) => {
      await deletePath(newUrl(currentPath, item.name))
      if (state.selectedPath === newUrl(currentPath, item.name)) {
        dispatch({ type: "TREE_SELECT", path: null })
      }
      await refreshCurrent()
    },
    [currentPath, state.selectedPath, dispatch, refreshCurrent],
  )

  /** 下载文件或目录（目录通过 ?zip 打包）；需要认证时自动生成 token */
  const download = useCallback(
    async (item: PathItem) => {
      const isDir = item.path_type.endsWith("Dir")
      const url = withQuery(newUrl(currentPath, item.name) + (isDir ? "/" : ""), isDir ? { zip: "" } : {})
      let target = url
      if (state.auth.user) {
        const token = await tokenGen(url)
        if (token) target = withQuery(url, { token })
      }
      const anchor = document.createElement("a")
      anchor.href = toRequestUrl(target)
      anchor.download = ""
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
    },
    [currentPath, state.auth.user],
  )

  const copyLink = useCallback(
    async (item: PathItem) => {
      await copyText(fileLinkUrl(currentPath, item))
    },
    [currentPath],
  )

  /** 移动/重命名；返回 false 表示目标已存在且用户取消覆盖 */
  const move = useCallback(
    async (item: PathItem, newPath: string, overwrite: boolean) => {
      const fromUrl = newUrl(currentPath, item.name)
      const toUrl = newPath.startsWith("/")
        ? newPath.split("/").filter(Boolean).map(encodeURIComponent).join("/").replace(/^/, "/")
        : newUrl(currentPath, newPath)
      const ok = await movePath(fromUrl, toUrl, overwrite)
      if (!ok) return false

      const destDir = toUrl.substring(0, toUrl.lastIndexOf("/") + 1) || "/"
      const sourceData = await refreshCurrent()
      if (destDir.replace(/\/$/, "") !== sourceData.href.replace(/\/$/, "")) {
        try {
          const destData = await fetchIndexData(destDir)
          dispatch({
            type: "TREE_SET_CHILDREN",
            parentPath: destData.href.replace(/\/$/, "") || "/",
            entries: pathsToEntries(destData.paths || [], destData.href),
          })
        } catch {}
      }
      return true
    },
    [currentPath, dispatch, refreshCurrent],
  )

  /** 目录项点击：目录进入，文件预览 */
  const open = useCallback(
    async (item: PathItem) => {
      if (item.path_type.endsWith("Dir")) {
        const dirPath = newUrl(currentPath, item.name) + "/"
        const data = await fetchIndexData(dirPath)
        pushHistory(dirPath)
        dispatch({ type: "SET_CURRENT", path: dirPath, data })
      } else {
        const filePath = newUrl(currentPath, item.name)
        pushHistory(withQuery(filePath, { view: "" }))
        dispatch({ type: "TREE_SELECT", path: filePath })
      }
    },
    [currentPath, dispatch],
  )

  return { refreshCurrent, remove, download, copyLink, move, open }
}

/** 目录视图的共享操作对象；依赖稳定，供 memo 行安全使用 */
export type FileActions = ReturnType<typeof useFileActions>
