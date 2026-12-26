import { useMemo, useState } from 'react';
import {
  Bell,
  Check,
  CheckCheck,
  Clock,
  ExternalLink,
  Inbox,
  Layers,
  Search,
  Sparkles,
  Star,
} from 'lucide-react';
import { Settings02Icon, FilterIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/aui/button';
import { Badge } from '@/components/aui/badge';
import { EmptyState } from '@/shared/components/empty-state';
import { FavoriteToggle } from '@/shared/components/favorite-toggle';
import { Alert, AlertDescription } from '@/components/aui/o-alert';
import { Skeleton } from '@/components/aui/skeleton';

import { TextField } from '@/components/aui/text-field';
import { DropdownMenu } from '@/components/aui/dropdown-menu';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import { DecisionCard } from '@/shared/decision-card/decision-card';
import { DecisionReviewModal } from '@/shared/decision-card/decision-review-modal';
import { NotificationSettingsDialog } from '../components/notification-settings-dialog';
import { InboxItemRow } from '../components/inbox-item-row';
import { useActionableInbox } from '../hooks/use-actionable-inbox';
import type { ActionableInboxItem, InboxTab } from '../types/inbox';
import { CORE_AI_PAGE_IDS } from '@/shared/layout/ai-identifiers';
/** 旧复合骨架（@mox-hub/ui SkeletonCard）等价物：标题/描述/两行正文的卡片灰架 */
function SkeletonCard() {
  return (
    <div className="space-y-3 rounded-xl border border-border bg-card p-4">
      <div className="space-y-2">
        <Skeleton width="33%" height={16} />
        <Skeleton width="50%" height={12} />
      </div>
      <div className="space-y-1.5 pt-1">
        <Skeleton height={12} />
        <Skeleton width="66%" height={12} />
      </div>
    </div>
  );
}

export function NotificationCenterPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const {
    activeTab,
    setActiveTab,
    searchQuery,
    setSearchQuery,
    typeFilter,
    setTypeFilter,
    items,
    counts,
    isLoading,
    isError,
    refetch,
    clearItem,
    restoreItem,
    snoozeItem,
    clearAllCurrent,
    markAllRead,
    rawDecisions,
    handleDecisionAction,
    busyDecisionId,
  } = useActionableInbox();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [reviewModalOpen, setReviewModalOpen] = useState(false);

  // 当前选中的条目（点击行打开详情 Sheet，不再回退首项自动选中）
  const selectedItem = useMemo(() => {
    if (!selectedId) return null;
    return items.find((i) => i.id === selectedId) || null;
  }, [items, selectedId]);

  const handleSelectItem = (item: ActionableInboxItem) => {
    setSelectedId(item.id);
  };

  const handleSheetOpenChange = (open: boolean) => {
    if (!open) setSelectedId(null);
  };

  const tabs: { key: InboxTab; label: string; icon: typeof Star; count?: number }[] = [
    { key: 'important', label: '重要', icon: Star, count: counts.important },
    { key: 'other', label: '其他', icon: Inbox, count: counts.other },
    { key: 'snoozed', label: '稍后', icon: Clock, count: counts.snoozed },
    { key: 'cleared', label: '已清理', icon: CheckCheck, count: counts.cleared },
  ];

  return (
    <div
      className="flex h-full min-h-0 w-full flex-col overflow-hidden bg-background text-foreground"
      data-ai-page={CORE_AI_PAGE_IDS.notificationCenter}
      data-ai-component="notification.notification-center.shell"
      data-ai-role="page"
    >
      {/* 页头（批 14 自绘，替代 PageShell 内嵌页头）：图标章 + 标题 + 收藏 + 动作 */}
      <header className="flex shrink-0 items-center justify-between gap-4 border-b border-border px-5 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-accent-blue/10 text-accent-blue">
            <Bell className="size-4" />
          </span>
          <h1 className="truncate text-lg font-semibold text-foreground">{t('notification.title')}</h1>
          <FavoriteToggle label={String(t('notification.title')).trim()} />
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {/* 快速审阅弹窗按钮（保留用户强诉求的决策卡批量审阅功能） */}
          {rawDecisions.length > 0 && (
            <Button
              variant="primary"
              size="sm"
              className="h-7 gap-1.5 rounded-full px-2.5 text-xs font-semibold shadow-xs"
              onClick={() => setReviewModalOpen(true)}
              title="快速审阅待办决策"
            >
              <Layers className="size-3.5" />
              <span>快速审阅</span>
              <span className="rounded-full bg-primary-foreground/25 px-1.5 py-0.2 font-mono text-3xs leading-none">
                {rawDecisions.length}
              </span>
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            icon={<HugeiconsIcon icon={Settings02Icon} size={14} />}
            className="rounded-full"
            aria-label="通知设置"
            title="通知设置"
            data-ai-component="notification.settings-button"
            onClick={() => setSettingsOpen(true)}
          />
        </div>
      </header>
      <NotificationSettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} />

      <div className="flex min-h-0 flex-1">
        {/* ── 收件箱列表（铺满全宽）：分类 Tab + 工具栏 + 高密度列表 ── */}
        <aside className="flex min-w-0 flex-1 flex-col bg-background">
          {/* 1. 顶栏四大 GTD 分类 Tab（重要 / 其他 / 稍后 / 已清理） */}
          <div className="flex items-center border-b border-border px-2">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.key);
                    setSelectedId(null);
                  }}
                  className={cn(
                    'relative flex flex-1 items-center justify-center gap-1.5 py-2.5 text-xs font-medium transition-colors border-b-2 -mb-px',
                    isActive
                      ? 'border-primary text-foreground font-semibold'
                      : 'border-transparent text-muted-foreground hover:text-foreground',
                  )}
                >
                  <Icon className={cn('size-3.5', isActive ? 'text-primary' : 'text-muted-foreground')} />
                  <span>{tab.label}</span>
                  {tab.count !== undefined && tab.count > 0 && (
                    <Badge
                      count={tab.count}
                      tone={tab.key === 'important' ? 'danger' : 'neutral'}
                      className="ml-0.5"
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* 2. 工具栏（搜索、筛选、一键清理、全部已读） */}
          <div className="flex items-center justify-between gap-2 border-b border-border/80 px-3 py-2 bg-muted/20">
            <div className="flex items-center gap-1.5 flex-1 min-w-0">
              {/* 筛选菜单（aui DropdownMenu：trigger 渲染函数 + items 数组，radio 勾选态） */}
              <DropdownMenu
                align="start"
                trigger={({ triggerProps, open }) => (
                  <Button
                    {...triggerProps}
                    variant="ghost"
                    size="sm"
                    icon={<HugeiconsIcon icon={FilterIcon} size={14} />}
                    className="shrink-0 text-muted-foreground"
                    aria-expanded={open}
                    aria-label="筛选通知类型"
                  />
                )}
                items={[
                  { label: '全部类型', checked: typeFilter === 'all', onSelect: () => setTypeFilter('all') },
                  { label: '仅决策待办', checked: typeFilter === 'decision', onSelect: () => setTypeFilter('decision') },
                  { label: '仅 AI 同事', checked: typeFilter === 'agent', onSelect: () => setTypeFilter('agent') },
                  { label: '仅工单任务', checked: typeFilter === 'issue', onSelect: () => setTypeFilter('issue') },
                ]}
              />

              {/* 搜索框：图标走 aui TextField 的 prefix 槽（旧实现是 absolute 覆盖裸 input） */}
              <TextField
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="搜索条目、工单或 Agent..."
                prefix={<Search className="size-3.5 text-muted-foreground" />}
                className="flex-1 min-w-0"
              />
            </div>

            {/* 批量动作 */}
            <div className="flex items-center gap-1 shrink-0">
              <Button
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
                onClick={markAllRead}
                title="全部标记为已读"
              >
                <Check className="mr-1 size-3.5" />
                全部已读
              </Button>

              {activeTab !== 'cleared' && items.length > 0 && (
                <Button
                  variant="secondary"
                  size="sm"
                  className="h-7 gap-1 px-2 text-xs font-medium border-border/80 shadow-xs hover:bg-muted"
                  onClick={clearAllCurrent}
                  title="全部清理当前视图"
                >
                  <CheckCheck className="size-3.5 text-accent-green" />
                  全部清理
                </Button>
              )}
            </div>
          </div>

          {/* 3. 高密度列表区 */}
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
            {isLoading ? (
              <div className="flex flex-col gap-2 p-3">
                <SkeletonCard />
                <SkeletonCard />
                <SkeletonCard />
              </div>
            ) : isError ? (
              <div className="p-4">
                <Alert variant="destructive">
                  <AlertDescription className="flex items-center justify-between gap-3">
                    <span>加载收件箱失败</span>
                    <Button size="sm" variant="secondary" onClick={() => refetch()}>
                      {t('common.retry', '重试')}
                    </Button>
                  </AlertDescription>
                </Alert>
              </div>
            ) : items.length === 0 ? (
              <EmptyState
                variant="page"
                className="m-8"
                visual={
                  <span
                    aria-hidden="true"
                    className="flex size-10 items-center justify-center rounded-xl bg-accent-blue/10 text-accent-blue"
                  >
                    <Sparkles className="size-5" />
                  </span>
                }
                title={activeTab === 'important' ? '全部处理完毕 (Inbox Zero)' : '暂无相关条目'}
                description={
                  activeTab === 'important'
                    ? '太棒了！当前没有任何阻塞待你拍板的事项。'
                    : '已清理或被稍后提醒的条目会保存在对应视图。'
                }
              />
            ) : (
              <div className="divide-y divide-border/40">
                {items.map((item) => (
                  <InboxItemRow
                    key={item.id}
                    item={item}
                    isSelected={selectedItem?.id === item.id}
                    onSelect={handleSelectItem}
                    onClear={clearItem}
                    onRestore={restoreItem}
                    onSnooze={snoozeItem}
                    onToggleRead={() => {}}
                  />
                ))}
              </div>
            )}
          </div>

          {/* 4. 底部产品核心心智横幅（对应截图字幕） */}
          <div className="border-t border-border/70 px-4 py-2 bg-muted/15 flex items-center justify-between text-xs text-content-text-muted">
            <span className="flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-accent-green animate-pulse" />
              待确认事项自动进入「收件箱」
            </span>
            <span>{items.length} 项</span>
          </div>
        </aside>

        {/* ── 详情 Sheet：选中条目的就地拍板决策卡 / 通知详情（Overlays 抽屉形态） ── */}
        <Sheet open={!!selectedItem} onOpenChange={handleSheetOpenChange}>
          <SheetContent side="right" className="w-full gap-0 p-0 sm:max-w-2xl">
            {selectedItem?.sourceKind === 'decision' && selectedItem.rawDecision ? (
              <>
                <SheetHeader className="border-b border-border/60 p-4 pr-12">
                  <SheetTitle className="sr-only">{selectedItem.title}</SheetTitle>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-sm border border-accent-yellow/20 bg-accent-yellow-light px-2 py-0.5 text-xs font-semibold text-accent-yellow">
                        决策中心 · 就地拍板
                      </span>
                      <span className="text-xs text-content-text-muted">
                        审核完毕将自动归入「已清理」
                      </span>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setReviewModalOpen(true)}
                      className="h-7 gap-1.5 text-xs text-primary hover:text-primary"
                    >
                      <Layers className="size-3.5" />
                      <span>多卡集中批阅</span>
                    </Button>
                  </div>
                </SheetHeader>

                {/* 核心现实卡片直接渲染（五段式文法就地拍板）；plan 卡下方随挂拆解质量评估；拆解质量评估面板已随内置 AI 族退役（ADR-023） */}
                <div className="min-h-0 flex-1 overflow-y-auto p-4">
                  <DecisionCard
                    decision={selectedItem.rawDecision}
                    busy={busyDecisionId === selectedItem.rawDecision.id}
                    onAction={handleDecisionAction}
                    variant="vertical"
                  />
                </div>
              </>
            ) : selectedItem ? (
              <>
                <SheetHeader className="border-b border-border/60 p-4 pr-12">
                  <div className="flex items-start gap-3">
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent-blue-light text-accent-blue">
                      <Bell className="size-5 text-accent-blue" />
                    </div>
                    <div className="min-w-0">
                      <SheetTitle className="text-lg font-semibold text-foreground">
                        {selectedItem.title}
                      </SheetTitle>
                      <div className="mt-1 flex items-center gap-2 text-xs text-content-text-muted">
                        <span>{selectedItem.actor?.name || '系统动态'}</span>
                        <span>·</span>
                        <span>{new Date(selectedItem.createdAt).toLocaleString()}</span>
                      </div>
                    </div>
                  </div>
                </SheetHeader>

                <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-4">
                  {selectedItem.subtitle && (
                    <div className="rounded-lg bg-muted/40 p-4 text-sm leading-relaxed text-foreground/90">
                      {selectedItem.subtitle}
                    </div>
                  )}

                  {/* 关联上下文卡片 */}
                  {selectedItem.issueId && (
                    <div className="flex items-center justify-between rounded-lg border border-border/80 bg-muted/10 p-3">
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-content-text-muted">关联工单：</span>
                        <span className="text-xs font-medium text-foreground">
                          {selectedItem.issueTitle || selectedItem.issueId}
                        </span>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 gap-1 text-xs text-primary hover:text-primary"
                        onClick={() => navigate(`/app/tasks/${selectedItem.issueId}`)}
                      >
                        <span>打开工单</span>
                        <ExternalLink className="size-3" />
                      </Button>
                    </div>
                  )}

                  <div className="mt-auto flex justify-end">
                    <Button
                      variant="secondary"
                      size="sm"
                      className="h-8 gap-1 text-xs"
                      onClick={() => clearItem(selectedItem.id)}
                    >
                      <Check className="size-3.5" />
                      清理归档
                    </Button>
                  </div>
                </div>
              </>
            ) : null}
          </SheetContent>
        </Sheet>
      </div>

      {/* 全屏多卡集中快速审阅弹窗（保留现有的决策卡快速审阅功能） */}
      <DecisionReviewModal
        open={reviewModalOpen}
        onClose={() => setReviewModalOpen(false)}
        decisions={rawDecisions}
        busyId={busyDecisionId}
        onAction={handleDecisionAction}
      />
    </div>
  );
}
