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
import { useDebouncedCallback } from "@/shared/hooks/use-debounced-callback"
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
  isSearchHit?: boolean
  /** 搜索命中实体的语义色 class（entity-icons tone 词表） */
  iconToneClass?: string
}

type CommandPaletteContextValue = {
  open: boolean
  setOpen: (open: boolean) => void
  registerCommands: (scope: string, items: CommandPaletteItem[]) => () => void
}

const CommandPaletteContext = createContext<CommandPaletteContextValue | null>(null)

// —— 全局搜索（v0.7.4 搜索悬浮化）：面板输入经防抖后走 /search，命中按实体类型分组渲染 ——
// 标准（docs/design/PRINCIPLES §10.5）：全局搜索唯一形态 = 命令面板搜索模式；
// 覆盖 /search 全部六类实体；入口统一为面板（mod+k / global-search 热键 / 侧栏按钮）。
const ENTITY_SEARCH_DEBOUNCE_MS = 300
/** 面板全文检索覆盖全部可搜实体（/app/search 页面已退役，此处是唯一检索面） */
const ENTITY_SEARCH_TYPES: SearchResultType[] = ['task', 'bug', 'document', 'project', 'milestone', 'acceptance']
const ENTITY_SEARCH_LIMIT = 20
/** 分组渲染顺序：工单优先，其后文档/项目/里程碑/验收 */
const SEARCH_GROUP_ORDER: SearchResultType[] = ['task', 'bug', 'document', 'project', 'milestone', 'acceptance']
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
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [registry, setRegistry] = useState<Record<string, CommandPaletteItem[]>>({})

  // 实体搜索：输入防抖后另存一份查询词（不参与命令过滤），命令过滤交给 base-ui 引擎
  const [entityQuery, setEntityQuery] = useState("")
  const scheduleEntitySearch = useDebouncedCallback((value: string) => {
    setEntityQuery(value)
  }, ENTITY_SEARCH_DEBOUNCE_MS)
  const handleQueryChange = useCallback(
    (value: string) => {
      setQuery(value)
      scheduleEntitySearch(value)
    },
    [scheduleEntitySearch]
  )
  const trimmedEntityQuery = entityQuery.trim()

  const { data: searchData, isFetching: searchFetching } = useQuery({
    queryKey: ['command-palette', 'entity-search', trimmedEntityQuery],
    queryFn: ({ signal }) =>
      searchApi.search(
        { q: trimmedEntityQuery, types: ENTITY_SEARCH_TYPES, limit: ENTITY_SEARCH_LIMIT },
        { signal },
      ),
    // 面板关闭或无查询词不发起；重开面板时 react-query 缓存先出旧数据再后台刷新
    enabled: open && trimmedEntityQuery.length > 0,
    staleTime: 30_000,
  })

  const searchItems = useMemo<PaletteEntry[]>(() => {
    const hits = searchData?.items ?? []
    if (hits.length === 0) return []
    // 按实体类型分组渲染（组间序 = SEARCH_GROUP_ORDER，组内保服务端相关序）
    const typeRank = (type: SearchResultType) => SEARCH_GROUP_ORDER.indexOf(type)
    return [...hits]
      .sort((a, b) => typeRank(a.type) - typeRank(b.type))
      .map((hit) => ({
        id: `search-hit-${hit.id}`,
        label: hit.title,
        keywords: [hit.subtitle, hit.type],
        group: t(`search.type.${hit.type}`, { defaultValue: String(hit.type) }),
        // 后端已产出实体详情路由（/app/issues/:id、/app/projects/:id 等），点击直达
        to: hit.path,
        icon: getEntityIcon(SEARCH_HIT_ENTITY[hit.type] ?? 'issue').icon,
        iconToneClass: getEntityIconTextClass(SEARCH_HIT_ENTITY[hit.type] ?? 'issue'),
        isSearchHit: true,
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

  // 全局快捷键走注册表（CAP-A-17）：缺省 mod+k，用户可在设置 · 快捷键改键
  useGlobalHotkey('command-palette', () => setOpen((prev) => !prev))
  // 全局搜索热键（v0.7.4 搜索悬浮化）：缺省 mod+shift+f，同一面板聚焦搜索
  useGlobalHotkey('global-search', () => setOpen(true))

  // TabBar「+」等外部入口通过 CustomEvent 请求打开面板
  useEffect(() => {
    const handleOpenEvent = () => setOpen(true)
    window.addEventListener(OPEN_COMMAND_PALETTE_EVENT, handleOpenEvent)
    return () => window.removeEventListener(OPEN_COMMAND_PALETTE_EVENT, handleOpenEvent)
  }, [])

  const commandItems = useMemo<PaletteEntry[]>(
    () => [...initialCommands, ...Object.values(registry).flat()],
    [initialCommands, registry]
  )

  const resetTransient = useCallback(() => {
    setQuery("")
    setEntityQuery("")
  }, [])

  const closePalette = useCallback(() => {
    setOpen(false)
    resetTransient()
  }, [resetTransient])

  const handleSelect = useCallback(
    (item: PaletteEntry) => {
      if (item.to) {
        navigate(item.to)
      }
      item.onSelect?.()
      closePalette()
    },
    [closePalette, navigate]
  )

  // aui CommandMenu 运行回调：条目 id → 条目 → 跳转/动作 + 收口（ask 兜底行已关）
  const handleRun = useCallback(
    (id: string) => {
      const item = [...searchItems, ...commandItems].find((entry) => entry.id === id)
      if (item) handleSelect(item)
    },
    [commandItems, handleSelect, searchItems]
  )

  // —— accent/大小写不敏感的 contains（aui CommandMenu 内部 fold 过滤的消费侧镜像，
  // 仅用于 hasResults 判定（零命中空态），渲染过滤交给 aui 引擎本尊）——
  const contains = useCallback((haystack: string, needle: string): boolean => {
    const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
    return fold(haystack).includes(fold(needle))
  }, [])

  // 是否有可见结果：搜索命中恒算（bypassFilter 恒放行），命令按 label/keywords 同款 contains 预判
  const hasResults = useMemo(() => {
    if (!query.trim()) return commandItems.length > 0 || searchItems.length > 0
    if (searchItems.length > 0) return true
    return commandItems.some(
      (item) =>
        contains(item.label, query) || (item.keywords ?? []).some((keyword) => contains(keyword, query)),
    )
  }, [commandItems, contains, query, searchItems])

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
    SEARCH_GROUP_ORDER.forEach((type) => {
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

  const trimmedQuery = query.trim()

  const value = useMemo(
    () => ({
      open,
      setOpen,
      registerCommands,
    }),
    [open, registerCommands]
  )

  return (
    <CommandPaletteContext.Provider value={value}>
      {children}
      {/* aui Dialog 作模态壳（ESC/背板关 + 焦点圈 + 顶层渲染），面板本体 = aui CommandMenu；
          查询词受控（fork 口）驱动服务端实体搜索，渲染过滤交给 aui 引擎 */}
      <Dialog
        open={open}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) closePalette()
        }}
        title={t('commandPalette.title')}
        closeButton={false}
        width={640}
      >
        {trimmedQuery && searchFetching ? (
          <div
            className="px-3 py-2 text-xs text-muted-foreground"
            data-testid="palette-entity-searching"
          >
            {t('commandPalette.searching', '搜索中…')}
          </div>
        ) : null}
        {!trimmedQuery && !searchFetching && searchItems.length === 0 ? (
          // 空态提示：说明面板除命令外还支持搜工单/项目（带词无命中由下方 Empty 块接管）
          <div
            className="px-3 py-2 text-xs text-muted-foreground"
            data-testid="palette-entity-search-hint"
          >
            {t('commandPalette.searchHint', '输入以搜索工单/项目')}
          </div>
        ) : null}
        {trimmedQuery && !searchFetching && !hasResults ? (
          <div className="flex flex-col items-center gap-2 py-12" data-testid="palette-zero-hits">
            <EmptySearchMedia />
            <p>{t('commandPalette.empty')}</p>
            <p>
              <strong className="font-medium">{trimmedQuery}</strong>
            </p>
          </div>
        ) : null}
        <CommandMenu
          groups={paletteGroups}
          placeholder={t('commandPalette.placeholder')}
          query={query}
          onQueryChange={handleQueryChange}
          assistantFallback={false}
          bypassFilter={bypassFilter}
          onRun={handleRun}
          onClose={closePalette}
          autoFocus
        />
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
