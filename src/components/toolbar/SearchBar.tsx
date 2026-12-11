import { Input } from "@/components/ui/input"
import { Search, X } from "lucide-react"
import { useState, type FormEvent } from "react"
import { useAppState } from "@/context/AppContext"
import { fetchIndexData, pushHistory, withQuery } from "@/api/dufs"

export function SearchBar() {
  const initialQuery = new URLSearchParams(window.location.search).get("q") ?? ""
  const [query, setQuery] = useState(initialQuery)
  const { state, dispatch } = useAppState()

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const dirPath = state.currentPath || "/"
    const term = query.trim()
    const target = term ? withQuery(dirPath, { q: term }) : dirPath
    try {
      const data = await fetchIndexData(target)
      pushHistory(target)
      dispatch({ type: "SET_CURRENT", path: dirPath, data })
    } catch (error) {
      console.error("Search failed:", error)
    }
  }

  const clear = () => {
    setQuery("")
    const dirPath = state.currentPath || "/"
    fetchIndexData(dirPath)
      .then(data => {
        pushHistory(dirPath)
        dispatch({ type: "SET_CURRENT", path: dirPath, data })
      })
      .catch(() => {})
  }

  return (
    <form onSubmit={submit} className="relative" role="search">
      <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground size-4" data-icon />
      <Input
        name="q"
        value={query}
        onChange={event => setQuery(event.target.value)}
        placeholder="Search..."
        maxLength={128}
        autoComplete="off"
        aria-label="Search files"
        className="pl-8 pr-7 h-8 w-48 text-sm"
      />
      {query && (
        <button
          type="button"
          onClick={clear}
          aria-label="Clear search"
          className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
        >
          <X className="size-3.5" />
        </button>
      )}
    </form>
  )
}
