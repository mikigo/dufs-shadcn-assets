import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react"

export type Theme = "light" | "dark"

const STORAGE_KEY = "dufs-theme"
const listeners = new Set<() => void>()

function systemTheme(): Theme {
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
}

function readStored(): Theme | null {
  const stored = localStorage.getItem(STORAGE_KEY)
  return stored === "dark" || stored === "light" ? stored : null
}

function currentTheme(): Theme {
  return readStored() || systemTheme()
}

/** 当前主题（localStorage 优先，否则跟随系统） */
function subscribe(listener: () => void) {
  listeners.add(listener)
  const media = window.matchMedia("(prefers-color-scheme: dark)")
  const onMedia = () => { if (!readStored()) listener() }
  const onStorage = (event: StorageEvent) => { if (event.key === STORAGE_KEY) listener() }
  media.addEventListener("change", onMedia)
  window.addEventListener("storage", onStorage)
  return () => {
    listeners.delete(listener)
    media.removeEventListener("change", onMedia)
    window.removeEventListener("storage", onStorage)
  }
}

function applyTheme(theme: Theme) {
  document.documentElement.classList.toggle("dark", theme === "dark")
}

/**
 * 主题状态单一来源：主题切换、logo、代码高亮都从这里读，
 * 避免各自持有 state 导致不同步。
 */
export function useTheme() {
  const theme = useSyncExternalStore(subscribe, currentTheme, () => "light" as Theme)

  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  const setTheme = useCallback((next: Theme) => {
    localStorage.setItem(STORAGE_KEY, next)
    applyTheme(next)
    listeners.forEach(listener => listener())
  }, [])

  const toggle = useCallback(() => {
    setTheme(currentTheme() === "dark" ? "light" : "dark")
  }, [setTheme])

  return useMemo(() => ({ theme, dark: theme === "dark", setTheme, toggle }), [theme, setTheme, toggle])
}
