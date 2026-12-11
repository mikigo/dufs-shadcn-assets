import { useEffect, useRef } from "react"
import {
  createViewer,
  imagePlugin,
  pdfPlugin,
  videoPlugin,
  audioPlugin,
  textPlugin,
  officePlugin,
  archivePlugin,
  emailPlugin,
  epubPlugin,
  ofdPlugin,
  xpsPlugin,
  drawingPlugin,
  xmindPlugin,
  model3dPlugin,
  cadPlugin,
  gisPlugin,
  assetPlugin,
} from "@open-file-viewer/core"
import type { FileViewer } from "@open-file-viewer/core"
import "@open-file-viewer/core/style.css"
import "leaflet/dist/leaflet.css"
import { assetsPrefix, baseNameFromUrl } from "@/api/dufs"
import { useTheme } from "@/hooks/useTheme"
import workerSrc from "pdfjs-dist/build/pdf.worker.min.mjs?url"
import legacyWorkerSrc from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url"

interface Props {
  filePath: string
}

const plugins = [
  officePlugin(),
  // cMap / 字体资源随 assets 一起发布，路径必须带 dufs 的资源前缀（__dufs_vX__）
  pdfPlugin({
    workerSrc,
    legacyWorkerSrc,
    cMapUrl: assetsPrefix() + "cmaps/",
    standardFontDataUrl: assetsPrefix() + "standard_fonts/",
    compatibilityMode: "auto",
  }),
  videoPlugin(),
  audioPlugin(),
  imagePlugin(),
  model3dPlugin(),
  cadPlugin(),
  gisPlugin(),
  archivePlugin(),
  emailPlugin(),
  epubPlugin(),
  ofdPlugin(),
  xpsPlugin(),
  drawingPlugin(),
  xmindPlugin(),
  assetPlugin(),
  textPlugin(),
]

export function OfvPreview({ filePath }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const viewerRef = useRef<FileViewer | null>(null)
  const { dark } = useTheme()

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const viewer = createViewer({
      container,
      file: filePath,
      fileName: baseNameFromUrl(filePath),
      height: "100%",
      width: "100%",
      plugins,
      theme: dark ? "dark" : "light",
      toolbar: true,
    })
    viewerRef.current = viewer

    return () => {
      viewer.destroy()
      viewerRef.current = null
    }
  }, [filePath, dark])

  return <div ref={containerRef} className="h-full w-full" />
}
