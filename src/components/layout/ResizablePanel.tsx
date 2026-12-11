import { useRef, useState, useEffect, useCallback, type ReactNode } from "react"

interface Props {
  defaultWidth: number
  minWidth: number
  maxWidth: number
  collapsed: boolean
  storageKey?: string
  children: ReactNode
}

function loadWidth(key: string, fallback: number): number {
  try {
    const saved = localStorage.getItem(key)
    if (saved != null) {
      const value = Number(saved)
      if (!Number.isNaN(value) && value > 0) return value
    }
  } catch {}
  return fallback
}

export function ResizablePanel({ defaultWidth, minWidth, maxWidth, collapsed, storageKey, children }: Props) {
  const [width, setWidth] = useState(() => (storageKey ? loadWidth(storageKey, defaultWidth) : defaultWidth))
  const [isDragging, setIsDragging] = useState(false)
  const widthRef = useRef(width)
  const isResizing = useRef(false)
  const startX = useRef(0)
  const startWidth = useRef(0)

  useEffect(() => {
    widthRef.current = width
  }, [width])

  useEffect(() => {
    const onMove = (event: MouseEvent) => {
      if (!isResizing.current) return
      setWidth(Math.max(minWidth, Math.min(maxWidth, startWidth.current + (event.clientX - startX.current))))
    }
    const onUp = () => {
      if (!isResizing.current) return
      isResizing.current = false
      setIsDragging(false)
      document.body.style.cursor = ""
      document.body.style.userSelect = ""
      if (storageKey) {
        try { localStorage.setItem(storageKey, String(widthRef.current)) } catch {}
      }
    }
    document.addEventListener("mousemove", onMove, { capture: true })
    document.addEventListener("mouseup", onUp, { capture: true })
    return () => {
      document.removeEventListener("mousemove", onMove, { capture: true })
      document.removeEventListener("mouseup", onUp, { capture: true })
    }
  }, [minWidth, maxWidth, storageKey])

  const handleMouseDown = (event: React.MouseEvent) => {
    event.preventDefault()
    isResizing.current = true
    setIsDragging(true)
    startX.current = event.clientX
    startWidth.current = widthRef.current
    document.body.style.cursor = "col-resize"
    document.body.style.userSelect = "none"
  }

  const handleKeyDown = (event: React.KeyboardEvent) => {
    const step = event.shiftKey ? 50 : 10
    if (event.key === "ArrowLeft") {
      event.preventDefault()
      const next = Math.max(minWidth, widthRef.current - step)
      setWidth(next)
      if (storageKey) localStorage.setItem(storageKey, String(next))
    }
    if (event.key === "ArrowRight") {
      event.preventDefault()
      const next = Math.min(maxWidth, widthRef.current + step)
      setWidth(next)
      if (storageKey) localStorage.setItem(storageKey, String(next))
    }
  }

  const handleDoubleClick = useCallback(() => {
    setWidth(defaultWidth)
    if (storageKey) {
      try { localStorage.setItem(storageKey, String(defaultWidth)) } catch {}
    }
  }, [defaultWidth, storageKey])

  return (
    <>
      <div
        className="overflow-x-hidden flex-shrink-0"
        style={{
          width: collapsed ? 0 : width,
          transition: isDragging ? "none" : "width 0.2s ease-in-out",
        }}
      >
        <div style={{ minWidth }} className="h-full">{children}</div>
      </div>
      {!collapsed && (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize sidebar"
          tabIndex={0}
          className="cursor-col-resize flex-shrink-0 relative select-none group z-20 focus-visible:outline-none"
          style={{ width: 6, marginRight: -5 }}
          onMouseDown={handleMouseDown}
          onDoubleClick={handleDoubleClick}
          onKeyDown={handleKeyDown}
        >
          <div
            className={[
              "absolute inset-y-0 left-0 w-px transition-all duration-200",
              isDragging
                ? "bg-ring shadow-[0_0_6px_0_var(--ring)]"
                : "bg-border group-hover:bg-muted-foreground/20 group-focus-visible:bg-ring",
            ].join(" ")}
          />
          <div
            className={[
              "absolute top-1/2 -translate-y-1/2 flex flex-col items-center gap-[3px] transition-all duration-200 z-10",
              isDragging ? "opacity-100 scale-110" : "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100",
            ].join(" ")}
            style={{ left: 3 }}
          >
            {[0, 1, 2].map(index => (
              <div
                key={index}
                className={[
                  "w-[3px] h-[3px] rounded-full transition-all duration-200",
                  isDragging ? "bg-ring shadow-[0_0_4px_0_var(--ring)]" : "bg-muted-foreground/40 group-hover:bg-muted-foreground/50",
                ].join(" ")}
              />
            ))}
          </div>
        </div>
      )}
    </>
  )
}
