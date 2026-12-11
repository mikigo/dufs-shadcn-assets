import { useEffect, useMemo, useState } from "react"
import { fetchTextFile, type TextEncoding } from "@/api/dufs"
import { hljs, extToLanguage } from "@/lib/highlight"
import { useTheme } from "@/hooks/useTheme"

const MAX_PREVIEW_BYTES = 2 * 1024 * 1024

interface Props {
  filePath: string
}

export function TextPreview({ filePath }: Props) {
  const { dark } = useTheme()
  const [content, setContent] = useState<string | null>(null)
  const [encoding, setEncoding] = useState<TextEncoding>("utf-8")
  const [error, setError] = useState<string | null>(null)
  const [truncated, setTruncated] = useState(false)

  useEffect(() => {
    let cancelled = false
    // 切换文件时先清空，避免显示上一个文件的内容
    // eslint-disable-next-line react/set-state-in-effect
    setContent(null)
    setError(null)
    setTruncated(false)

    fetchTextFile(filePath)
      .then(result => {
        if (cancelled) return
        let text = result.text
        if (text.length > MAX_PREVIEW_BYTES) {
          text = text.slice(0, MAX_PREVIEW_BYTES)
          setTruncated(true)
        }
        setEncoding(result.encoding)
        setContent(text)
      })
      .catch((err: Error) => { if (!cancelled) setError(err.message) })

    return () => { cancelled = true }
  }, [filePath])

  const highlighted = useMemo(() => {
    if (content === null) return ""
    const language = extToLanguage(filePath)
    if (language && hljs.getLanguage(language)) {
      try {
        return hljs.highlight(content, { language, ignoreIllegals: true }).value
      } catch {}
    }
    return escapeHtml(content)
  }, [content, filePath])

  if (error) return <div className="p-4 text-sm text-destructive">Failed to load: {error}</div>
  if (content === null) return <div className="p-4 text-sm text-muted-foreground">Loading...</div>

  return (
    <div className={`h-full overflow-auto ${dark ? "hljs-dark" : "hljs-light"}`}>
      <pre className="m-0 p-4 text-[13px] font-mono leading-relaxed bg-transparent">
        <code dangerouslySetInnerHTML={{ __html: highlighted }} />
      </pre>
      {(truncated || encoding !== "utf-8") && (
        <div className="px-4 pb-4 text-xs text-muted-foreground">
          {truncated && "Preview truncated to 2 MB. "}
          {encoding !== "utf-8" && `Detected ${encoding.toUpperCase()} encoding.`}
        </div>
      )}
    </div>
  )
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
}
