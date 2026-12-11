import { Button } from "@/components/ui/button"
import { useAppState } from "@/context/AppContext"
import { Progress } from "@/components/ui/progress"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { Badge } from "@/components/ui/badge"
import { Activity, Check, RefreshCw, X } from "lucide-react"
import { cancelUpload, retryUpload } from "@/api/dufs"

export function UploadProgressSheet() {
  const { state, dispatch } = useAppState()

  const active = state.uploads.filter(upload => upload.status === "pending" || upload.status === "uploading")
  const failed = state.uploads.filter(upload => upload.status === "error")
  const done = state.uploads.filter(upload => upload.status === "done")
  const total = active.length + failed.length + done.length

  const handleRetry = (id: number) => {
    const upload = state.uploads.find(item => item.id === id)
    if (!upload) return
    dispatch({ type: "UPDATE_UPLOAD", id, updates: { status: "pending", uploaded: 0, errorMessage: undefined } })
    retryUpload(id, upload.file, upload.url, {
      onProgress: (uploadId, uploaded) => {
        dispatch({ type: "UPDATE_UPLOAD", id: uploadId, updates: { uploaded, status: "uploading" } })
      },
      onComplete: (uploadId) => {
        dispatch({ type: "UPDATE_UPLOAD", id: uploadId, updates: { status: "done" } })
      },
      onError: (uploadId, error) => {
        dispatch({ type: "UPDATE_UPLOAD", id: uploadId, updates: { status: "error", errorMessage: error } })
      },
    })
  }

  const handleCancel = (id: number) => {
    cancelUpload(id)
    dispatch({ type: "REMOVE_UPLOAD", id })
  }

  if (total === 0) return null

  return (
    <Sheet>
      <SheetTrigger
        render={
          <Button variant="ghost" size="icon" className="fixed bottom-4 right-4 z-30 shadow-md bg-background" title="Uploads" />
        }
      >
        <Activity data-icon />
        {active.length > 0 && (
          <Badge className="absolute -top-1 -right-1 size-4 p-0 flex items-center justify-center text-[10px]">
            {active.length}
          </Badge>
        )}
      </SheetTrigger>
      <SheetContent className="w-80">
        <SheetHeader>
          <SheetTitle>Uploads</SheetTitle>
        </SheetHeader>
        <div className="mt-4 flex flex-col gap-3 overflow-y-auto">
          {[...active, ...failed].map(upload => (
            <div key={upload.id} className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="truncate flex-1" title={upload.name}>{upload.name}</span>
                <span className="text-muted-foreground text-xs shrink-0">
                  {upload.status === "pending" && "Waiting..."}
                  {upload.status === "uploading" && `${Math.round(upload.file.size ? (upload.uploaded / upload.file.size) * 100 : 0)}%`}
                </span>
                {upload.status === "error" ? (
                  <Button variant="link" size="sm" className="h-auto p-0 text-xs shrink-0" onClick={() => handleRetry(upload.id)}>
                    <RefreshCw data-icon="inline-start" /> Retry
                  </Button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleCancel(upload.id)}
                    className="text-muted-foreground hover:text-destructive shrink-0"
                    title="Cancel"
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </div>
              {upload.status === "uploading" && (
                <Progress value={upload.file.size ? (upload.uploaded / upload.file.size) * 100 : 0} className="h-1" />
              )}
              {upload.status === "error" && upload.errorMessage && (
                <p className="text-xs text-destructive">{upload.errorMessage}</p>
              )}
            </div>
          ))}
          {done.length > 0 && (
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <span className="flex items-center gap-1">
                <Check className="size-4" />
                <Badge variant="secondary">{done.length} completed</Badge>
              </span>
              <Button
                variant="link"
                size="sm"
                className="h-auto p-0 text-xs"
                onClick={() => dispatch({ type: "CLEAR_FINISHED_UPLOADS" })}
              >
                Clear
              </Button>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
