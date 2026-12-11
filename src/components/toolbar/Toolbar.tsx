import { Breadcrumb } from "./Breadcrumb"
import { SearchBar } from "./SearchBar"
import { ThemeToggle } from "./ThemeToggle"
import { AuthButton } from "./AuthButton"
import { ActionButtons } from "./ActionButtons"

export function Toolbar() {
  return (
    <div className="relative flex items-center w-full gap-3 min-w-0">
      <div className="min-w-0 flex-1">
        <Breadcrumb />
      </div>
      <div className="absolute left-1/2 -translate-x-1/2 hidden md:block">
        <SearchBar />
      </div>
      <div className="flex items-center gap-1 shrink-0">
        <ActionButtons />
        <ThemeToggle />
        <AuthButton />
      </div>
    </div>
  )
}
