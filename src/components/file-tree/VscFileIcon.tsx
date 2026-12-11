import { memo } from "react"
import { extToIcon, fileNameToIcon, folderNameToIcon, DEFAULT_FILE_ICON, DEFAULT_FOLDER_ICON } from "@/generated/vsc-icon-map"
import { iconSvg } from "@/generated/vsc-icon-svg"
import { fileExtension } from "@/lib/utils"

/**
 * vscode-icons 把 php/perl/asp 等常见语言只放在 languageIds 里，没有 fileExtensions 条目，
 * 这里补上常用扩展名的兜底。
 */
const COMMON_EXT_MAP: Record<string, string> = {
  "3gp": "file_type_video", "7z": "file_type_zip", "ai": "file_type_ai",
  "apk": "folder_type_android", "asm": "file_type_assembly", "avi": "file_type_video",
  "bat": "file_type_bat", "bmp": "file_type_image", "c": "file_type_c",
  "cc": "file_type_cpp", "cfg": "file_type_config", "conf": "file_type_config",
  "cpp": "file_type_cpp", "cs": "file_type_csharp", "css": "file_type_css",
  "csv": "file_type_csv", "dll": "file_type_binary", "doc": "file_type_word",
  "docx": "file_type_word", "epub": "file_type_epub", "exe": "file_type_binary",
  "flv": "file_type_video", "gif": "file_type_image", "go": "file_type_go",
  "h": "file_type_cheader", "hpp": "file_type_cppheader", "htm": "file_type_html",
  "html": "file_type_html", "jar": "file_type_jar", "java": "file_type_java",
  "jpeg": "file_type_image", "jpg": "file_type_image", "js": "file_type_js",
  "jsx": "file_type_reactjs", "json": "file_type_json", "kt": "file_type_kotlin",
  "less": "file_type_less", "log": "file_type_log", "lua": "file_type_lua",
  "map": "file_type_jsmap", "md": "file_type_markdown", "mkv": "file_type_video",
  "mov": "file_type_video", "mp3": "file_type_audio", "mp4": "file_type_video",
  "odt": "file_type_libreoffice_writer", "ogg": "file_type_audio", "pdf": "file_type_pdf",
  "pl": "file_type_perl", "pm": "file_type_perl", "php": "file_type_php",
  "php3": "file_type_php", "php4": "file_type_php", "php5": "file_type_php", "phtml": "file_type_php",
  "asp": "file_type_asp", "aspx": "file_type_aspx",
  "png": "file_type_image", "ppt": "file_type_powerpoint",
  "pptx": "file_type_powerpoint", "psd": "file_type_photoshop", "py": "file_type_python",
  "rb": "file_type_ruby", "rpm": "folder_type_redhat", "rs": "file_type_rust",
  "rtf": "file_type_text", "sass": "file_type_sass", "scss": "file_type_scss",
  "sh": "file_type_shell", "sql": "file_type_sql", "svg": "file_type_svg",
  "swift": "file_type_swift", "tar": "file_type_zip", "tgz": "file_type_zip",
  "ini": "file_type_ini", "properties": "file_type_config",
  "tiff": "file_type_image", "toml": "file_type_toml", "ts": "file_type_typescript",
  "tsx": "file_type_reactts", "txt": "file_type_text", "vue": "file_type_vue",
  "wav": "file_type_audio", "webp": "file_type_image", "xls": "file_type_excel",
  "xlsx": "file_type_excel", "xml": "file_type_xml", "yml": "file_type_yaml",
  "yaml": "file_type_yaml", "zip": "file_type_zip",
}

/** 没有扩展名、但需要特殊图标的文件名 */
const COMMON_FILE_MAP: Record<string, string> = {
  ".htaccess": "file_type_apache",
  "htaccess": "file_type_apache",
  ".editorconfig": "file_type_editorconfig",
  dockerfile: "file_type_docker",
  makefile: "file_type_gnu",
  license: "file_type_license",
}

function iconExists(name: string): boolean {
  return name in iconSvg
}

/** 解析图标名：文件名 → 双扩展名 → 单扩展名 → 常用回退 → 默认 */
export function resolveIconName(fileName: string, isDir: boolean): string {
  const lower = fileName.toLowerCase()

  if (isDir) {
    const folder = folderNameToIcon[lower]
    return folder && iconExists(folder) ? folder : DEFAULT_FOLDER_ICON
  }

  const exact = fileNameToIcon[lower]
  if (exact && iconExists(exact)) return exact

  const commonFile = COMMON_FILE_MAP[lower]
  if (commonFile && iconExists(commonFile)) return commonFile

  // 复合扩展名（archive.tar.gz）
  const firstDot = lower.indexOf(".")
  if (firstDot >= 0) {
    const compound = lower.slice(firstDot + 1)
    const compoundIcon = extToIcon[compound] || COMMON_EXT_MAP[compound]
    if (compoundIcon && iconExists(compoundIcon)) return compoundIcon
  }

  const ext = fileExtension(lower)
  const extIcon = extToIcon[ext] || COMMON_EXT_MAP[ext]
  if (extIcon && iconExists(extIcon)) return extIcon

  return DEFAULT_FILE_ICON
}

interface Props {
  fileName?: string
  isDir?: boolean
  className?: string
}

export const VscFileIcon = memo(function VscFileIcon({ fileName, isDir, className }: Props) {
  const name = resolveIconName(fileName || "", !!isDir)
  const svg = iconSvg[name] || iconSvg[DEFAULT_FILE_ICON]

  return (
    <span
      data-vsc-icon
      className={className}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  )
})
