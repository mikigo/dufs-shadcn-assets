import { createContext, useContext, type RefObject } from "react"

/**
 * MainPanel 的内容滚动容器。
 * 目录视图（列表 / 图标）需要把虚拟滚动绑定到同一个元素上，
 * 这样表头 sticky、底部 footer 和浏览器原生滚动条才能保持一致。
 */
export const ScrollContainerContext = createContext<RefObject<HTMLDivElement | null> | null>(null)

export function useScrollContainer(): RefObject<HTMLDivElement | null> {
  const ref = useContext(ScrollContainerContext)
  if (!ref) throw new Error("useScrollContainer must be used inside MainPanel")
  return ref
}
