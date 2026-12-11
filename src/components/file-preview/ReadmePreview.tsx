import { useEffect, useRef } from "react"
import { createViewer, textPlugin } from "@open-file-viewer/core"
import type { FileViewer } from "@open-file-viewer/core"
import "@open-file-viewer/core/style.css"
import { useTheme } from "@/hooks/useTheme"

interface Props {
  currentPath: string
  /** 目录中实际存在的 README 文件名（大小写可能与 README.md 不同） */
  readmeName?: string
}

export function ReadmePreview({ currentPath, readmeName }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const viewerRef = useRef<FileViewer | null>(null)
  const { dark } = useTheme()

  useEffect(() => {
    if (!readmeName) return
    const container = containerRef.current
    if (!container) return

    const dir = currentPath.replace(/\/$/, "")
    const filePath = dir + "/" + encodeURIComponent(readmeName)
    const viewer = createViewer({
      container,
      file: filePath,
      fileName: readmeName,
      plugins: [textPlugin()],
      theme: dark ? "dark" : "light",
      toolbar: false,
    })
    viewerRef.current = viewer

    return () => {
      viewer.destroy()
      viewerRef.current = null
    }
  }, [currentPath, readmeName, dark])

  if (!readmeName) return null

  return (
    <div className="mt-6 border-t border-border pt-4">
      <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">{readmeName}</div>
      <div ref={containerRef} className="w-full" />
    </div>
  )
}
