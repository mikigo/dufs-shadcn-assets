import { useAppState } from "@/context/AppContext"
import {
  Breadcrumb as ShadBreadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbSeparator,
  BreadcrumbPage,
} from "@/components/ui/breadcrumb"
import { Home } from "lucide-react"
import { fetchIndexData, pushHistory, toRequestUrl } from "@/api/dufs"

interface Segment {
  name: string
  path: string
}

export function Breadcrumb() {
  const { state, dispatch } = useAppState()

  const segments: Segment[] = []
  let accumulated = ""
  for (const raw of state.currentPath.split("/").filter(Boolean)) {
    accumulated += "/" + raw
    let name = raw
    try { name = decodeURIComponent(raw) } catch {}
    segments.push({ name, path: accumulated })
  }

  const handleClick = async (path: string) => {
    const dirPath = path.endsWith("/") || path === "/" ? path : path + "/"
    try {
      const data = await fetchIndexData(dirPath)
      pushHistory(dirPath)
      dispatch({ type: "SET_CURRENT", path: dirPath, data })
    } catch (error) {
      console.error("Breadcrumb navigation failed:", error)
    }
  }

  return (
    <ShadBreadcrumb>
      <BreadcrumbList>
        <BreadcrumbItem>
          <BreadcrumbLink
            href={toRequestUrl("/")}
            onClick={event => { event.preventDefault(); handleClick("/") }}
            className="inline-flex items-center"
          >
            <Home className="size-4" />
          </BreadcrumbLink>
        </BreadcrumbItem>
        {segments.map((segment, index) => {
          const isLast = index === segments.length - 1
          return (
            <div key={segment.path} className="flex items-center gap-1">
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                {isLast ? (
                  <BreadcrumbPage className="max-w-64 truncate">{segment.name}</BreadcrumbPage>
                ) : (
                  <BreadcrumbLink
                    href={toRequestUrl(segment.path + "/")}
                    onClick={event => { event.preventDefault(); handleClick(segment.path) }}
                    className="max-w-48 truncate"
                  >
                    {segment.name}
                  </BreadcrumbLink>
                )}
              </BreadcrumbItem>
            </div>
          )
        })}
      </BreadcrumbList>
    </ShadBreadcrumb>
  )
}
