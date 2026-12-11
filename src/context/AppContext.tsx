// src/context/AppContext.tsx
import { createContext, useContext, useReducer, type Dispatch, type ReactNode } from "react"
import type { AppState, AppAction, TreeStateNode, FileEntry } from "@/types/dufs"
import { findNode } from "@/lib/tree"


const initialState: AppState = {
  tree: [],
  loadingPath: null,
  currentPath: "",
  currentData: null,
  selectedPath: null,
  sidebarOpen: true,
  viewMode: "icons",
  lockedFiles: [],
  footerText: null,
  auth: {
    required: false,
    user: null,
    loading: false,
  },
  uploads: [],
}

function updateNode(
  nodes: TreeStateNode[],
  path: string,
  updater: (node: TreeStateNode) => TreeStateNode,
): TreeStateNode[] {
  return nodes.map(node => {
    if (node.element.path === path) return updater(node)
    if (node.children) return { ...node, children: updateNode(node.children, path, updater) }
    return node
  })
}

function markStale(nodes: TreeStateNode[], path: string): TreeStateNode[] {
  return nodes.map(node => {
    if (node.element.path === path) {
      const mark = (children: TreeStateNode[] | null): TreeStateNode[] | null =>
        children ? children.map(child => ({ ...child, stale: true, children: mark(child.children) })) : children
      return { ...node, stale: true, children: mark(node.children) }
    }
    if (node.children) return { ...node, children: markStale(node.children, path) }
    return node
  })
}

function markAllStale(nodes: TreeStateNode[]): TreeStateNode[] {
  return nodes.map(node => ({
    ...node,
    stale: true,
    children: node.children ? markAllStale(node.children) : node.children,
  }))
}

function reducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case "TREE_REPLACE_ROOT":
      return { ...state, tree: action.nodes }

    case "TREE_SET_CHILDREN": {
      const { parentPath, entries } = action

      // 目标节点已被手动收起（stale=true）时，丢弃旧请求结果，避免覆盖用户操作
      const targetNode = findNode(state.tree, parentPath)
      if (targetNode && targetNode.stale) {
        return { ...state, loadingPath: null }
      }

      const wrap = (list: FileEntry[], parent: TreeStateNode | null): TreeStateNode[] =>
        list.map(entry => {
          const existing = parent?.children?.find(child => child.element.path === entry.path)
          if (existing) {
            return {
              element: entry,
              parent,
              children: existing.children,
              stale: existing.stale,
              loaded: existing.loaded || existing.children !== null,
            }
          }
          return { element: entry, parent, children: null, stale: false, loaded: false }
        })

      if (parentPath === "/" || parentPath === "") {
        return { ...state, tree: wrap(entries, null), loadingPath: null }
      }

      const newTree = updateNode(state.tree, parentPath, node => ({
        ...node,
        stale: false,
        loaded: true,
        children: wrap(entries, node),
      }))
      return { ...state, tree: newTree, loadingPath: null }
    }

    case "TREE_EXPAND": {
      const node = findNode(state.tree, action.path)
      if (!node || !node.element.isDir) return state
      if (node.children !== null && !node.stale) return state
      const newTree = updateNode(state.tree, action.path, n => ({ ...n, stale: false }))
      return { ...state, tree: newTree, loadingPath: action.path }
    }

    case "TREE_COLLAPSE": {
      const loadingPath = state.loadingPath === action.path ? null : state.loadingPath
      return { ...state, tree: markStale(state.tree, action.path), loadingPath }
    }

    case "TREE_COLLAPSE_ALL":
      return { ...state, tree: markAllStale(state.tree), loadingPath: null }

    case "TREE_SELECT":
      return { ...state, selectedPath: action.path }

    case "SET_LOADING":
      return { ...state, loadingPath: action.path }

    case "SET_CURRENT":
      return {
        ...state,
        currentPath: action.path.endsWith("/") ? action.path : action.path + "/",
        currentData: action.data,
        selectedPath: null,
      }

    case "SET_AUTH":
      return { ...state, auth: { ...state.auth, ...action.auth, loading: false } }

    case "SET_AUTH_LOADING":
      return { ...state, auth: { ...state.auth, loading: action.loading } }

    case "ADD_UPLOAD":
      return { ...state, uploads: [...state.uploads, action.item] }

    case "UPDATE_UPLOAD":
      return {
        ...state,
        uploads: state.uploads.map(upload =>
          upload.id === action.id ? { ...upload, ...action.updates } : upload,
        ),
      }

    case "REMOVE_UPLOAD":
      return { ...state, uploads: state.uploads.filter(upload => upload.id !== action.id) }

    case "CLEAR_FINISHED_UPLOADS":
      return { ...state, uploads: state.uploads.filter(upload => upload.status !== "done") }

    case "TOGGLE_SIDEBAR":
      return { ...state, sidebarOpen: !state.sidebarOpen }

    case "SET_VIEW_MODE":
      return { ...state, viewMode: action.mode }

    case "SET_FOOTER":
      return { ...state, footerText: action.text }

    case "SET_LOCKED_FILES":
      return { ...state, lockedFiles: action.paths }

    default:
      return state
  }
}

interface AppContextValue {
  state: AppState
  dispatch: Dispatch<AppAction>
}

const AppContext = createContext<AppContextValue | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState)
  return <AppContext.Provider value={{ state, dispatch }}>{children}</AppContext.Provider>
}

export function useAppState() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error("useAppState must be used within AppProvider")
  return ctx
}
