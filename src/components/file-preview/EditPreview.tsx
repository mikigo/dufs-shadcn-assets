import { useEffect, useState, useRef } from "react"
import { fetchTextFile, saveFile, type TextEncoding } from "@/api/dufs"
import { Check, X } from "lucide-react"

interface Props {
  filePath: string
  onSave: () => void
  onCancel: () => void
}

export function EditPreview({ filePath, onSave, onCancel }: Props) {
  const [content, setContent] = useState<string | null>(null)
  const [encoding, setEncoding] = useState<TextEncoding>("utf-8")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    let cancelled = false
    fetchTextFile(filePath)
      .then(result => {
        if (cancelled) return
        setEncoding(result.encoding)
        setContent(result.text)
      })
      .catch((err: Error) => { if (!cancelled) setError(err.message) })
    return () => { cancelled = true }
  }, [filePath])

  useEffect(() => {
    if (content !== null) textareaRef.current?.focus()
  }, [content])

  const handleSave = async () => {
    if (content === null) return
    if (encoding === "gbk") {
      setError("This file is GBK-encoded; editing would corrupt it. Edit it locally instead.")
      return
    }
    setSaving(true)
    setError(null)
    try {
      await saveFile(filePath, content)
      onSave()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed")
    } finally {
      setSaving(false)
    }
  }

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "Escape") onCancel()
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
      event.preventDefault()
      handleSave()
    }
  }

  if (content === null) {
    return <div className="p-4 text-sm text-muted-foreground">{error ?? "Loading..."}</div>
  }

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center gap-1 px-2 py-1 border-b border-border bg-background">
        <button
          type="button"
          onClick={handleSave}
          disabled={saving || encoding === "gbk"}
          className="p-1 rounded-sm hover:bg-muted transition-colors disabled:opacity-50"
          title="Save (Ctrl+S)"
        >
          <Check className="size-4 text-green-600" />
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="p-1 rounded-sm hover:bg-muted transition-colors"
          title="Cancel (Esc)"
        >
          <X className="size-4" />
        </button>
        {encoding === "gbk" && (
          <span className="text-xs text-amber-600 dark:text-amber-400 ml-2">GBK file — editing disabled</span>
        )}
        {error && <span className="text-xs text-destructive ml-2">{error}</span>}
      </div>
      <textarea
        ref={textareaRef}
        value={content}
        onChange={event => setContent(event.target.value)}
        onKeyDown={handleKeyDown}
        className="flex-1 w-full p-4 text-[13px] font-mono bg-muted/30 resize-none outline-none"
        spellCheck={false}
      />
    </div>
  )
}
