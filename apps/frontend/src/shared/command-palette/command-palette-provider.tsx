import type { StatusIconComponent } from '@/shared/status/status-visuals';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react"
import { useNavigate } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"

import {
  ArrowDownIcon,
  ArrowUpIcon,
  CornerDownLeftIcon,
  SearchIcon,
  type LucideIcon,
} from "lucide-react"
import {
  Command,
  CommandDialog,
  CommandDialogPopup,
  CommandFooter,
  CommandGroup,
  CommandGroupLabel,
  CommandCollection,
  CommandInput,
  CommandItem,
  CommandList,
  CommandPanel,
  CommandShortcut,
} from "@/components/ui/command"
import { Kbd } from '@/components/aui/kbd'
import { useTranslation } from "@/hooks/useTranslation"
import { useGlobalHotkey } from "@/shared/hotkeys/use-global-hotkey"
import { getEffectiveCombo } from "@/shared/hotkeys/hotkey-store"
import { formatComboForDisplay } from "@/shared/hotkeys/hotkey-utils"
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

/** Root items 要求的分组形态（value 为分组标识，label 为已翻译标题） */
type PaletteGroup = { value: string; label: string; items: PaletteEntry[] }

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
/** Ctrl+1..9 快速选择：可见条目前 N 项（coss 官方 shortcut 列同思路，改键位直达） */
const QUICK_SELECT_SLOTS = 9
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

  // —— accent/大小写不敏感的 contains 过滤（原 base-ui useAutocompleteFilter sensitivity:"base" 同款；
  // aui combobox 未导出过滤 hook，按其内部 fold 逻辑在消费侧等价实现）——
  const contains = useCallback((haystack: string, needle: string): boolean => {
    const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
    return fold(haystack).includes(fold(needle))
  }, [])
  const filterItem = useCallback(
    (itemValue: unknown, itemQuery: string): boolean => {
      const item = itemValue as PaletteEntry
      // 搜索命中为服务端过滤结果，标题未必包含原文，恒放行
      if (item.isSearchHit) return true
      if (!itemQuery.trim()) return true
      if (contains(item.label, itemQuery)) return true
      return (item.keywords ?? []).some((keyword) => contains(keyword, itemQuery))
    },
    [contains]
  )

  // 分组：搜索命中置顶，其余按声明顺序；空查询外按引擎同款规则预滤，空组不渲染标题
  const paletteGroups = useMemo<PaletteGroup[]>(() => {
    const trimmed = query.trim()
    const bucket = new Map<string, PaletteEntry[]>()
    for (const item of [...searchItems, ...commandItems]) {
      if (trimmed && !filterItem(item, query)) continue
      const group = item.group ?? t('commandPalette.ungrouped')
      const arr = bucket.get(group) ?? []
      arr.push(item)
      bucket.set(group, arr)
    }
    return Array.from(bucket.entries()).map(([label, items]) => ({
      value: label,
      label,
      items,
    }))
  }, [commandItems, filterItem, query, searchItems, t])

  // Ctrl+1..9 快速选择：当前可见条目的扁平序（搜索命中 → 各分组声明序）
  const visibleFlat = useMemo(
    () => paletteGroups.flatMap((group) => group.items),
    [paletteGroups]
  )
  const quickIndexById = useMemo(() => {
    const map = new Map<string, number>()
    visibleFlat.slice(0, QUICK_SELECT_SLOTS).forEach((item, index) => {
      map.set(item.id, index)
    })
    return map
  }, [visibleFlat])
  const quickShortcutFor = useCallback(
    (itemId: string): string | undefined => {
      const index = quickIndexById.get(itemId)
      return index === undefined
        ? undefined
        : formatComboForDisplay(`mod+${index + 1}`).join(" ")
    },
    [quickIndexById]
  )

  // 键盘 Enter 选中：base-ui autocomplete 高亮项经 onItemHighlighted 记录，选择语义自持
  const highlightedRef = useRef<PaletteEntry | null>(null)
  const handleItemHighlighted = useCallback((value: unknown) => {
    highlightedRef.current = (value as PaletteEntry | undefined) ?? null
  }, [])

  const handleInputKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLInputElement>) => {
      // Ctrl/Cmd+1..9：快速选择可见条目
      if ((event.ctrlKey || event.metaKey) && /^[1-9]$/.test(event.key)) {
        const target = visibleFlat[Number(event.key) - 1]
        if (target) {
          event.preventDefault()
          handleSelect(target)
        }
        return
      }
      if (event.key === "Enter") {
        const highlighted = highlightedRef.current
        if (highlighted) {
          event.preventDefault()
          handleSelect(highlighted)
          return
        }
      }
    },
    [handleSelect, query, visibleFlat]
  )

  const hasResults = paletteGroups.length > 0
  const trimmedQuery = query.trim()
  const triggerKeys = useMemo(() => {
    const combo = getEffectiveCombo('command-palette') ?? 'mod+k'
    return formatComboForDisplay(combo).join(' ')
  }, [])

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
      <CommandDialog
        open={open}
        onOpenChange={(nextOpen: boolean) => {
          setOpen(nextOpen)
          if (!nextOpen) {
            closePalette()
          }
        }}
      >
        <CommandDialogPopup aria-label={t('commandPalette.title')}>
            <Command
              items={paletteGroups}
              filter={filterItem}
              onItemHighlighted={handleItemHighlighted}
            >
              <div className="relative flex items-center *:first:flex-1">
                <CommandInput
                  onChange={(event) => handleQueryChange(event.target.value)}
                  onKeyDown={handleInputKeyDown}
                  placeholder={t('commandPalette.placeholder')}
                  value={query}
                  aria-label={t('commandPalette.title')}
                />
              </div>
              <CommandPanel>
                {/* 空态/搜索提示行绝对定位：不参与流式高度，主体高度由下方定高列表锁定（与 AI 模式等高）。
                    base-ui AutocompleteEmpty 挂在 List 外不生效，零命中空态由本条件块自持。 */}
                {trimmedQuery && !searchFetching && !hasResults ? (
                  <div
                    className="absolute inset-x-0 top-0 z-10 bg-popover py-12"
                    data-testid="palette-zero-hits"
                  >
                    <div className="wrap-break-word flex flex-col items-center gap-2">
                      <EmptySearchMedia />
                      <p>{t('commandPalette.empty')}</p>
                      <p>
                        <strong className="font-medium text-foreground">{trimmedQuery}</strong>
                      </p>
                    </div>
                  </div>
                ) : null}
                {trimmedQuery && searchFetching ? (
                  <div
                    className="absolute inset-x-0 top-0 z-20 bg-popover px-3 py-2 text-xs text-muted-foreground"
                    data-testid="palette-entity-searching"
                  >
                    {t('commandPalette.searching', '搜索中…')}
                  </div>
                ) : null}
                {!trimmedQuery && !searchFetching && searchItems.length === 0 ? (
                  // 空态提示：说明面板除命令外还支持搜工单/项目（带词无命中由上方 Empty 块接管）
                  <div
                    className="absolute inset-x-0 top-0 z-10 bg-popover px-3 py-2 text-xs text-muted-foreground"
                    data-testid="palette-entity-search-hint"
                  >
                    {t('commandPalette.searchHint', '输入以搜索工单/项目')}
                  </div>
                ) : null}
                {/* base-ui ScrollArea 坑：max-h 挂根无效（viewport h-full 在 auto 高度父级失效不可滚），约束须任意变体打 viewport；主体 h-80 定高保证双模切换总高恒定 */}
                <CommandList scrollAreaClassName="[&_[data-slot=scroll-area-viewport]]:h-80">
                  {(group: PaletteGroup) => (
                    <CommandGroup items={group.items} key={group.value}>
                      <CommandGroupLabel>{group.label}</CommandGroupLabel>
                      <CommandCollection>
                        {(item: PaletteEntry) => {
                          const Icon = item.icon
                          const quickShortcut = quickShortcutFor(item.id)
                          return (
                            <CommandItem
                              key={item.id}
                              onClick={() => handleSelect(item)}
                              value={item}
                            >
                              {Icon ? (
                                <Icon
                                  className={
                                    item.iconColor
                                      ? "size-4 shrink-0"
                                      : `size-4 shrink-0 ${item.iconToneClass ?? "text-muted-foreground"}`
                                  }
                                  style={
                                    item.iconColor ? { color: item.iconColor } : undefined
                                  }
                                />
                              ) : null}
                              <span className="min-w-0 flex-1 truncate">{item.label}</span>
                              {item.shortcut || quickShortcut ? (
                                <CommandShortcut>{item.shortcut ?? quickShortcut}</CommandShortcut>
                              ) : null}
                            </CommandItem>
                          )
                        }}
                      </CommandCollection>
                    </CommandGroup>
                  )}
                </CommandList>
              </CommandPanel>
              <CommandFooter>
                {hasResults ? (
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-1.5">
                      <span className="inline-flex items-center gap-1">
                        <Kbd>
                          <ArrowUpIcon />
                        </Kbd>
                        <Kbd>
                          <ArrowDownIcon />
                        </Kbd>
                      </span>
                      <span>{t('commandPalette.hintNavigate')}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Kbd>
                        <CornerDownLeftIcon />
                      </Kbd>
                      <span>{t('commandPalette.hintSelect')}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Kbd>ESC</Kbd>
                      <span>{t('commandPalette.hintClose')}</span>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <Kbd>ESC</Kbd>
                    <span>{t('commandPalette.hintClose')}</span>
                  </div>
                )}
                <div className="flex items-center gap-1.5">
                  {/* 组合键拆分展示：triggerKeys 为空格分隔的键位串（如 "⌘ K" / "Ctrl K"）；
                      aui 无 KbdGroup，用行内 flex 容器等价拼接 */}
                  <span className="inline-flex items-center gap-1">
                    {triggerKeys.split(" ").map((part) => (
                      <Kbd key={part}>{part}</Kbd>
                    ))}
                  </span>
                </div>
              </CommandFooter>
            </Command>
        </CommandDialogPopup>
      </CommandDialog>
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
