import { type ReactNode } from "react"

export interface SiteConfig {
  logo_text?: string
  logo?: string
  dark_logo?: string
  logo_size?: string
  logo_text_font_size?: string
  [key: string]: unknown
}

interface Props {
  config: SiteConfig
  dark: boolean
  children: ReactNode
}

const CONFIG_DIR = "/.dufs_shadcn_assets"

/** "./logo.svg" → "<部署前缀>/.dufs_shadcn_assets/logo.svg" */
function resolveAssetPath(path: string | undefined): string | undefined {
  if (!path) return undefined
  if (/^(https?:)?\/\//.test(path) || path.startsWith("/")) return path
  const prefix = (window as unknown as { __DUFS_PREFIX__?: string }).__DUFS_PREFIX__ || "/"
  const dir = CONFIG_DIR.startsWith("/") ? CONFIG_DIR.slice(1) : CONFIG_DIR
  return prefix.replace(/\/$/, "") + "/" + dir + "/" + path.replace(/^\.\//, "")
}

export function Sidebar({ config, dark, children }: Props) {
  const logoSize = config.logo_size || "28px"
  const logoSrc = resolveAssetPath(dark ? config.dark_logo ?? config.logo : config.logo)

  return (
    <div className="h-full flex flex-col bg-sidebar">
      <div className="flex items-center gap-2.5 px-4 py-3 border-b border-sidebar-border shrink-0">
        {logoSrc && (
          <img
            src={logoSrc}
            alt=""
            style={{ width: logoSize, height: logoSize }}
            className="rounded-md object-contain"
            onError={event => { event.currentTarget.style.display = "none" }}
          />
        )}
        {config.logo_text && (
          <span
            className="font-semibold text-sidebar-foreground tracking-tight truncate"
            style={{ fontSize: config.logo_text_font_size || "20px" }}
          >
            {config.logo_text}
          </span>
        )}
      </div>
      <div className="flex-1 min-h-0">{children}</div>
    </div>
  )
}
