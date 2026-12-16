import { useCallback, useMemo, useState, type ComponentProps } from "react"
import { ArrowRightLeft, Download, Link2, Trash2 } from "lucide-react"
import { useAppState } from "@/context/AppContext"
import { ContextMenuContent, ContextMenuItem, ContextMenuSeparator, ContextMenuTrigger } from "@/components/ui/context-menu"
import { DeleteDialog } from "@/components/dialogs/DeleteDialog"
import { MoveRenameDialog } from "@/components/dialogs/MoveRenameDialog"
import { useFileActions } from "@/hooks/useFileActions"
import type { PathItem } from "@/types/dufs"

type ContextMenuEvent = Parameters<NonNullable<ComponentProps<typeof ContextMenuTrigger>["onContextMenu"]>>[0]

/**
 * 目录视图（列表 / 图标）共用的交互层。
 *
 * 右键菜单只实例化一次并挂在列表容器上：每行一个 ContextMenu 会为上万条目
 * 各建一份 store 与文档级监听，这正是大目录卡死的主要原因之一。
 * 命中哪一行由 data-dir-index 决定，菜单弹出位置仍跟随鼠标。
 */
export function useDirInteractions(items: PathItem[]) {
  const { state } = useAppState()
  const actions = useFileActions()
  const [target, setTarget] = useState<PathItem | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<PathItem | null>(null)
  const [moveTarget, setMoveTarget] = useState<PathItem | null>(null)
  const [busy, setBusy] = useState(false)

  const allowUpload = !!state.currentData?.allow_upload
  const allowDelete = !!state.currentData?.allow_delete

  const onContextMenu = useCallback(
    (event: ContextMenuEvent) => {
      const element = (event.target as Element | null)?.closest<HTMLElement>("[data-dir-index]") ?? null
      const index = element ? Number(element.dataset.dirIndex) : Number.NaN
      const item = Number.isInteger(index) ? items[index] : undefined
      // 右键落在空白处（或滚动占位区域）时不弹菜单
      if (!item) {
        event.preventBaseUIHandler()
        return
      }
      setTarget(item)
    },
    [items],
  )

  const startMove = useCallback((item: PathItem) => setMoveTarget(item), [])
  const startDelete = useCallback((item: PathItem) => setDeleteTarget(item), [])

  const { copyLink, download } = actions

  const menu = useMemo(
    () => (
      <ContextMenuContent>
        {target && (
          <>
            <ContextMenuItem onClick={() => copyLink(target)}>
              <Link2 />
              Copy Link
            </ContextMenuItem>
            <ContextMenuItem onClick={() => download(target)}>
              <Download />
              Download
            </ContextMenuItem>
            {allowUpload && (
              <ContextMenuItem onClick={() => startMove(target)}>
                <ArrowRightLeft />
                Move / Rename
              </ContextMenuItem>
            )}
            {allowDelete && (
              <>
                <ContextMenuSeparator />
                <ContextMenuItem variant="destructive" onClick={() => startDelete(target)}>
                  <Trash2 />
                  Delete
                </ContextMenuItem>
              </>
            )}
          </>
        )}
      </ContextMenuContent>
    ),
    [target, allowUpload, allowDelete, copyLink, download, startMove, startDelete],
  )

  // 滚动时父组件会反复渲染，弹窗不必跟着重建
  const dialogs = useMemo(
    () => (
      <>
        <DeleteDialog
          open={!!deleteTarget}
          name={deleteTarget?.name ?? ""}
          busy={busy}
          onConfirm={async () => {
            if (!deleteTarget) return
            setBusy(true)
            try {
              await actions.remove(deleteTarget)
              setDeleteTarget(null)
            } catch (error) {
              console.error("Delete failed:", error)
            } finally {
              setBusy(false)
            }
          }}
          onCancel={() => setDeleteTarget(null)}
        />
        <MoveRenameDialog
          key={moveTarget?.name ?? "closed"}
          open={!!moveTarget}
          item={moveTarget}
          onConfirm={async (newPath, overwrite) => {
            if (!moveTarget) return
            const ok = await actions.move(moveTarget, newPath, overwrite)
            if (!ok) throw new Error("Target already exists")
            setMoveTarget(null)
          }}
          onCancel={() => setMoveTarget(null)}
        />
      </>
    ),
    [deleteTarget, busy, moveTarget, actions],
  )

  return { actions, allowUpload, allowDelete, onContextMenu, menu, dialogs, startMove, startDelete }}
