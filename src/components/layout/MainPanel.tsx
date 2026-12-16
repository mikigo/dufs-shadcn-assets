import { useRef, type ReactNode } from "react"
import { useAppState } from "@/context/AppContext"
import { ScrollContainerContext } from "@/lib/scrollContainer"

interface Props {
  toolbar: ReactNode
  content: ReactNode
}

export function MainPanel({ toolbar, content }: Props) {
  const { state } = useAppState()
  const scrollRef = useRef<HTMLDivElement>(null)
  return (
    <div className="flex flex-col flex-1 min-w-0 h-full">
      <div className="relative flex items-center gap-3 px-5 py-2.5 bg-background shadow-[0_1px_0_0_rgb(0_0_0/0.06)] z-10">
        {toolbar}
      </div>
      <div ref={scrollRef} className="flex-1 min-h-0 overflow-auto">
        <ScrollContainerContext.Provider value={scrollRef}>
          {content}
          {state.footerText && (
            <div
              className="px-4 py-2 text-xs text-center text-muted-foreground border-t border-border"
              dangerouslySetInnerHTML={{ __html: state.footerText }}
            />
          )}
        </ScrollContainerContext.Provider>
      </div>
    </div>
  )
}
