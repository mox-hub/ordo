import './command-palette.css'
import { Button } from '@/components/aui/button'
import { IconButton } from '@/components/aui/icon-button'
import { X } from 'lucide-react'
import type { StatusIconComponent } from '@/shared/status/status-visuals';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react"
import { useNavigate } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"

import { SearchIcon } from "lucide-react"
import { CommandMenu, type CommandGroup } from '@/components/aui/command-menu'
import { Dialog } from '@/components/aui/dialog'
import { useTranslation } from "@/hooks/useTranslation"
import { useGlobalHotkey } from "@/shared/hotkeys/use-global-hotkey"

import {
  getEntityIcon,
  getEntityIconTextClass,
  type EntityKind,
} from "@/shared/entity-icons/entity-icons"
import { searchApi, type SearchResultType } from "@/modules/search/api/search-api"
import { OPEN_COMMAND_PALETTE_EVENT } from "./open-command-palette-event"

// 兼容既有消费方（TabBar 等）从 provider 模块取事件名
export { OPEN_COMMAND_PALETTE_EVENT }

export type CommandPaletteItem = {
  id: string
  label: string
  keywords?: string[]
  shortcut?: string
  group?: string
  to?: string
  /** 条目图标（shell-layout 已从 entity-icons/注册表解析），缺省无图标 */
  icon?: StatusIconComponent
  /** 图标品牌色（page-registry hex，与侧边栏同源）；缺省回退 muted */
  iconColor?: string
  onSelect?: () => void
}

/** 引擎过滤用条目形态：搜索命中绕过本地过滤（服务端已按查询词筛过） */
type PaletteEntry = CommandPaletteItem & {
  hint?: string
  /** 搜索命中实体的语义色 class（entity-icons tone 词表） */
  iconToneClass?: string
}

type CommandPaletteContextValue = {
  open: boolean
  setOpen: (open: boolean) => void
  registerCommands: (scope: string, items: CommandPaletteItem[]) => () => void
}

const CommandPaletteContext = createContext<CommandPaletteContextValue | null>(null)

// 与服务端 SearchCategory 一致。产物、验收等仍可通过本地导航命令进入。
const ENTITY_SEARCH_DEBOUNCE_MS = 300
const ENTITY_SEARCH_TYPES: SearchResultType[] = ['task', 'bug', 'project']
const ENTITY_SEARCH_LIMIT = 20
/** /search 命中类型 → entity-icons 注册表（单一图标真相源） */
const SEARCH_HIT_ENTITY: Record<SearchResultType, EntityKind> = {
  task: 'issue',
  bug: 'bug',
  document: 'document',
  project: 'project',
  milestone: 'issue',
  acceptance: 'issue',
}

export function CommandPaletteProvider({
  children,
  initialCommands = [],
}: {
  children: ReactNode
  initialCommands?: CommandPaletteItem[]
}) {
  const navigate = useNavigate()
  const { t } = useTranslation()
  const [open, setVisible] = useState(false)
  const [query, setQuery] = useState("")
  const [registry, setRegistry] = useState<Record<string, CommandPaletteItem[]>>({})

  const [entityQuery, setEntityQuery] = useState("")
  const trimmedQuery = query.trim()
  const host = useRef<HTMLDivElement>(null)
  const setOpen = useCallback((next: boolean) => {
    setVisible(next)
    if (!next) {
      setQuery("")
      setEntityQuery("")
    }
  }, [])
  const closePalette = useCallback(() => setOpen(false), [setOpen])
  const focusSearch = useCallback(() => {
    setOpen(true)
    const field = host.current?.querySelector('input')
    field?.focus()
    field?.select()
  }, [setOpen])

  // 关闭或换词时取消计时，并切换查询键，使订阅解除并中止旧请求。
  useEffect(() => {
    if (!open || !trimmedQuery) return
    const timer = window.setTimeout(() => setEntityQuery(trimmedQuery), ENTITY_SEARCH_DEBOUNCE_MS)
    return () => window.clearTimeout(timer)
  }, [open, trimmedQuery])
  const ready = open && !!trimmedQuery && entityQuery === trimmedQuery
  const { data, isFetching, isError, refetch } = useQuery({
    queryKey: ['command-palette', 'entity-search', ready ? entityQuery : ''],
    queryFn: ({ signal }) => searchApi.search(
      { q: entityQuery, types: ENTITY_SEARCH_TYPES, limit: ENTITY_SEARCH_LIMIT }, { signal },
    ),
    enabled: ready,
    staleTime: 30_000,
    retry: false,
  })
  const searchData = ready ? data : undefined
  const searching = !!trimmedQuery && (!ready || isFetching)

  const searchItems = useMemo<PaletteEntry[]>(() => {
    const hits = searchData?.items ?? []
    if (hits.length === 0) return []
    // 按实体类型分组渲染（组间序 = ENTITY_SEARCH_TYPES，组内保服务端相关序）
    const typeRank = (type: SearchResultType) => ENTITY_SEARCH_TYPES.indexOf(type)
    return [...hits]
      .sort((a, b) => typeRank(a.type) - typeRank(b.type))
      .map((hit) => ({
        id: `search-hit-${hit.type}-${hit.id}`,
        label: hit.title,
        keywords: [hit.subtitle, hit.type],
        group: t(`search.type.${hit.type}`, { defaultValue: String(hit.type) }),
        // 后端已产出实体详情路由（/app/issues/:id、/app/projects/:id 等），点击直达
        to: hit.path,
        icon: getEntityIcon(SEARCH_HIT_ENTITY[hit.type] ?? 'issue').icon,
        iconToneClass: getEntityIconTextClass(SEARCH_HIT_ENTITY[hit.type] ?? 'issue'),
        hint: hit.subtitle,
      }))
  }, [searchData, t])

  const registerCommands = useCallback((scope: string, items: CommandPaletteItem[]) => {
    setRegistry((prev) => ({ ...prev, [scope]: items }))
    return () => {
      setRegistry((prev) => {
        const next = { ...prev }
        delete next[scope]
        return next
      })
    }
  }, [])

  useGlobalHotkey('command-palette', () => setOpen(!open))
  useGlobalHotkey('global-search', focusSearch)
  useEffect(() => {
    window.addEventListener(OPEN_COMMAND_PALETTE_EVENT, focusSearch)
    return () => window.removeEventListener(OPEN_COMMAND_PALETTE_EVENT, focusSearch)
  }, [focusSearch])

  const commandItems = useMemo<PaletteEntry[]>(
    () => [...initialCommands, ...Object.values(registry).flat()],
    [initialCommands, registry]
  )

  const handleRun = useCallback((id: string) => {
    const item = [...searchItems, ...commandItems].find((entry) => entry.id === id)
    if (!item) return
    if (item.id === 'cmd-search') {
      setQuery('')
      setEntityQuery('')
      focusSearch()
      return
    }
    closePalette()
    if (item.to) navigate(item.to)
    item.onSelect?.()
  }, [searchItems, commandItems, closePalette, focusSearch, navigate])

  // aui CommandMenu 分组形态：搜索命中（按实体类型分组）置顶，其余按声明序；
  // 首组 id 固定 'suggestions' → aui 自动给前 5 条挂 ⌘1–⌘5 快速选择（旧 Ctrl+1..9 的收窄档）
  const paletteGroups = useMemo<CommandGroup[]>(() => {
    const groups: CommandGroup[] = []
    const push = (label: string, entries: PaletteEntry[]) => {
      if (entries.length === 0) return
      groups.push({
        id: groups.length === 0 ? 'suggestions' : label,
        label,
        commands: entries.map((item) => {
          const Icon = item.icon
          return {
            id: item.id,
            label: item.label,
            keys: item.shortcut?.split(' '),
            hint: item.hint,
            keywords: item.keywords?.join(' '),
            icon: Icon ? (
              <Icon
                className={
                  item.iconColor
                    ? 'size-4 shrink-0'
                    : `size-4 shrink-0 ${item.iconToneClass ?? 'text-muted-foreground'}`
                }
                style={item.iconColor ? { color: item.iconColor } : undefined}
              />
            ) : undefined,
          }
        }),
      })
    }
    ENTITY_SEARCH_TYPES.forEach((type) => {
      const label = t(`search.type.${type}`, { defaultValue: String(type) })
      push(label, searchItems.filter((item) => item.group === label))
    })
    const bucket = new Map<string, PaletteEntry[]>()
    for (const item of commandItems) {
      const group = item.group ?? t('commandPalette.ungrouped')
      const arr = bucket.get(group) ?? []
      arr.push(item)
      bucket.set(group, arr)
    }
    for (const [label, items] of bucket) push(label, items)
    return groups
  }, [commandItems, searchItems, t])

  // 服务端命中的标题未必包含查询词（服务端已筛过）——aui 本地过滤期恒放行
  const bypassFilter = useCallback((cmd: { id: string }) => cmd.id.startsWith('search-hit-'), [])

  const value = useMemo(
    () => ({
      open,
      setOpen,
      registerCommands,
    }),
    [open, setOpen, registerCommands]
  )

  return (
    <CommandPaletteContext.Provider value={value}>
      {children}
      <Dialog open={open} onOpenChange={setOpen} title={t('commandPalette.title')}
        className="command-dialog" width={600} closeButton={false}
        onKeyDownCapture={(e) => {
          // Dialog 的原生 Escape 会先于 React 冒泡处理。第一次先清词，第二次交给模态层。
          if (e.key !== 'Escape' || !query || e.nativeEvent.isComposing) return
          e.preventDefault()
          e.stopPropagation()
          setQuery('')
          setEntityQuery('')
          focusSearch()
        }}>
        <div ref={host}>
          <CommandMenu
            groups={paletteGroups}
            placeholder={t('commandPalette.placeholder')}
            query={query}
            onQueryChange={setQuery}
            assistantFallback={false}
            manageShortcut={false}
            labels={{input:t('flat.cmdInput'),list:t('flat.cmdList')}}
            bypassFilter={bypassFilter}
            onRun={handleRun}
            onClose={closePalette}
            autoFocus
            searchAction={<IconButton label={query?t('flat.cmdClear'):t('commandPalette.hintClose')}
              size="sm" icon={<X size={14}/>} onClick={()=>{
                if (!query) return closePalette()
                setQuery('')
                setEntityQuery('')
                focusSearch()
              }}/>}
            status={<div role="status" className="command-status">
              {!trimmedQuery && <span className="sr-only" data-testid="palette-entity-search-hint">{t('commandPalette.searchHint', '输入以搜索工单/项目')}</span>}
              {searching && <span data-testid="palette-entity-searching">{t('commandPalette.searching', '搜索中…')}</span>}
              {ready && isError && !isFetching && <span>{t('flat.cmdError')}
                <Button variant="ghost" size="sm" onClick={()=>{focusSearch();void refetch()}}>{t('flat.cmdRetry')}</Button>
              </span>}
            </div>}
            empty={trimmedQuery && !searching && !isError && <div role="status" className="command-empty" data-testid="palette-zero-hits">
              <EmptySearchMedia/>
              <strong>{t('commandPalette.empty')}</strong>
              <span>{trimmedQuery}</span>
            </div>}
            footer={<>
              <span><kbd>↑</kbd><kbd>↓</kbd>{t('commandPalette.hintNavigate')}</span>
              <span><kbd>Tab</kbd>{t('flat.cmdGroup')}</span>
              <span><kbd>↵</kbd>{t('commandPalette.hintSelect')}</span>
              <span><kbd>Esc</kbd>{query?t('flat.cmdClear'):t('commandPalette.hintClose')}</span>
            </>}
          />
        </div>
      </Dialog>
    </CommandPaletteContext.Provider>
  )
}

/** 空态图标（coss p-command-2 EmptyMedia 同款观感，未引 empty-state 套件保持面板轻量） */
function EmptySearchMedia() {
  return (
    <div
      aria-hidden="true"
      className="flex size-12 items-center justify-center rounded-lg border bg-muted/40 text-muted-foreground [&_svg]:size-5"
    >
      <SearchIcon />
    </div>
  )
}

export function useCommandPalette() {
  const context = useContext(CommandPaletteContext)
  if (!context) {
    throw new Error("useCommandPalette must be used within CommandPaletteProvider")
  }
  return context
}
