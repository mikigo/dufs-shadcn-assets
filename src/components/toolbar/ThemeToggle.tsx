import { Moon, Sun } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useTheme } from "@/hooks/useTheme"

export function ThemeToggle() {
  const { dark, toggle } = useTheme()
  // 首屏 index.html 已按存储/系统偏好设置 class，useTheme 直接读取，不会闪烁
  return (
    <Button variant="ghost" size="icon" onClick={toggle} title={dark ? "Switch to light" : "Switch to dark"}>
      {dark ? <Sun data-icon /> : <Moon data-icon />}
    </Button>
  )
}
