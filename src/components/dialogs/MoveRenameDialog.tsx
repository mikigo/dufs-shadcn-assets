import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import type { PathItem } from "@/types/dufs"

interface Props {
  open: boolean
  item: PathItem | null
  onConfirm: (newPath: string, overwrite: boolean) => Promise<void>
  onCancel: () => void
}

export function MoveRenameDialog({ open, item, onConfirm, onCancel }: Props) {
  const [value, setValue] = useState(item?.name ?? "")
  const [error, setError] = useState<string | null>(null)
  const [overwrite, setOverwrite] = useState(false)
  const [busy, setBusy] = useState(false)

  const handleSubmit = async () => {
    if (!item) return
    const trimmed = value.trim()
    if (!trimmed) {
      setError("Please enter a new path")
      return
    }
    setBusy(true)
    setError(null)
    try {
      await onConfirm(trimmed, overwrite)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Move failed")
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={next => { if (!next) onCancel() }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Move / Rename</DialogTitle>
          <DialogDescription>
            Enter the new path for &quot;{item?.name}&quot;. A path starting with &quot;/&quot; is absolute.
          </DialogDescription>
        </DialogHeader>
        <Input
          value={value}
          autoFocus
          onChange={event => { setValue(event.target.value); setError(null) }}
          placeholder="new/path/name or /absolute/path/name"
          onKeyDown={event => { if (event.key === "Enter") handleSubmit() }}
        />
        <label className="flex items-center gap-2 text-sm text-muted-foreground select-none">
          <input
            type="checkbox"
            className="size-4 accent-primary"
            checked={overwrite}
            onChange={event => setOverwrite(event.target.checked)}
          />
          Overwrite if the target exists
        </label>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={onCancel} disabled={busy}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={busy}>Move</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
