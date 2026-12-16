import { useCallback, useEffect, useLayoutEffect, useState, type RefObject } from "react"

/**
 * 计算虚拟列表内容区相对于滚动容器的偏移（TanStack Virtual 的 scrollMargin）。
 *
 * 列表与滚动容器之间隔着表头等元素，虚拟项的位置需要以此为基准，
 * 否则滚动时可见区间会错位。偏移只在布局变化时重新测量，
 * 滚动过程中不读取几何信息，避免每帧强制同步布局。
 */
export function useVirtualScrollMargin(
  scrollRef: RefObject<HTMLElement | null>,
  target: HTMLElement | null,
  /** 布局可能变化的信号（目录、列数等），变化时重新测量 */
  resetKey?: unknown,
): number {
  const [margin, setMargin] = useState(0)

  const measure = useCallback(() => {
    const scrollEl = scrollRef.current
    if (!scrollEl || !target) return
    const next =
      target.getBoundingClientRect().top - scrollEl.getBoundingClientRect().top + scrollEl.scrollTop
    const clamped = Math.max(0, next)
    setMargin(prev => (Math.abs(prev - clamped) < 0.5 ? prev : clamped))
  }, [scrollRef, target])

  useLayoutEffect(() => {
    measure()
  }, [measure, resetKey])

  useEffect(() => {
    const scrollEl = scrollRef.current
    if (!scrollEl || typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(measure)
    observer.observe(scrollEl)
    return () => observer.disconnect()
  }, [measure, scrollRef])

  return margin
}

/**
 * 观察元素宽度（用于图标视图按可用宽度换算列数）。
 * 接收元素本身而不是 ref：数据加载完成后元素才挂载，
 * 依赖 ref 对象的 effect 不会因此重跑，会一直停在宽度 0。
 */
export function useElementWidth(node: HTMLElement | null): number {
  const [width, setWidth] = useState(0)

  useLayoutEffect(() => {
    if (!node) return
    const read = () => {
      const next = node.getBoundingClientRect().width
      if (next > 0) setWidth(prev => (Math.abs(prev - next) < 0.5 ? prev : next))
    }
    read()
    if (typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(read)
    observer.observe(node)
    return () => observer.disconnect()
  }, [node])

  return width
}
