/**
 * Workflow 列表页（CAP-A-11 基座）——定义卡片 + 触发对话框（批 13 affectui screens 化重皮）。
 * 「运行」支持可选 JSON 入参（demo 工作流只需 { "topic": "..." }）。
 *
 * 冻结域铁律：只换页面壳与叶子件（安静头部/工具行/卡壳/空态），画布与工作流编辑
 * 逻辑零触碰。骨架清偿：PageShell / PageHeader / ToolbarRow / HeaderActionButton /
 * ui-card / IconStack 消费退役；布局 = screens 安静头部（h-12）+ 工具行（h-10）+
 * 主区自滚动。已保存视图持久化键 `toolbar-views:workflow-list` 保持（快照键
 * search/viewMode 与旧件一致）；搜索为工具行内联框（旧 filterMenu 下拉退役，
 * 功能等价）。
 */
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { GitBranch, LayoutGrid, List, Play, Plus, SearchX, TableProperties, Workflow as WorkflowIcon } from 'lucide-react';
import { FavoriteToggle } from '@/shared/components/favorite-toggle';
import { Button } from '@/components/aui/button';
import { Badge } from '@/components/aui/badge';
import { TextField as Input } from '@/components/aui/text-field';
import { SegmentedControl } from '@/components/aui/segmented-control';
import { OIssueViews } from '@/components/aui/o-issue-views';
import { EmptyState } from '@/shared/components/empty-state';
import { Skeleton } from '@/components/aui/skeleton';
import { cn } from '@/lib/utils';
import { getEntityIcon } from '@/shared/entity-icons/entity-icons';
import { TONE_TEXT_CLASS } from '@/shared/status/status-visuals';
import {
  useWorkflowEvents,
  useWorkflows,
} from '../hooks/use-workflows';
import { useWorkflowViews } from '../hooks/use-workflow-views';
import { WorkflowTriggerDialog } from '../components/workflow-trigger-dialog';
import { CreateWorkflowDialog } from '../components/create-workflow-dialog';
import { WorkflowTableView } from '../components/workflow-table-view';
import type { WorkflowSummary } from '../api/workflow-api';

type WorkflowViewMode = 'grid' | 'list' | 'table';

const AI_PAGE = 'workflow.workflow-list';
const WORKFLOW_ENTITY = getEntityIcon('workflow');

/** clean 卡壳（批 8 口径：0.5px 发丝描边由 border 承载 + 柔和抬升 shadow-xs） */
const QUIET_CARD = 'rounded-xl border border-border bg-card shadow-xs';

export function WorkflowListPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: workflows, isLoading } = useWorkflows();
  useWorkflowEvents();

  const [triggerTarget, setTriggerTarget] = useState<WorkflowSummary | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<WorkflowViewMode>('grid');

  const toolbar = useWorkflowViews({
    key: 'workflow-list',
    defaults: [
      {
        id: 'all',
        name: t('common.all', '全部'),
        icon: 'list',
        builtIn: true,
        snapshot: { search: '', viewMode: 'grid' },
      },
    ],
    onApply: (snapshot) => {
      const snap = (snapshot ?? {}) as Partial<{ search: string; viewMode: WorkflowViewMode }>;
      setSearch(snap.search ?? '');
      setViewMode(snap.viewMode ?? 'grid');
    },
  });
  const { updateActiveSnapshot } = toolbar;

  useEffect(() => {
    updateActiveSnapshot({ search, viewMode });
  }, [updateActiveSnapshot, search, viewMode]);

  const filteredWorkflows = useMemo(() => {
    if (!workflows) return [];
    if (!search.trim()) return workflows;
    const query = search.trim().toLowerCase();
    return workflows.filter(
      (wf) =>
        wf.name.toLowerCase().includes(query) ||
        wf.key.toLowerCase().includes(query) ||
        (wf.description && wf.description.toLowerCase().includes(query)),
    );
  }, [workflows, search]);

  return (
    <div
      className="flex min-h-0 flex-1 flex-col overflow-hidden bg-content-bg text-content-text"
      data-ai-page={AI_PAGE}
      data-ai-component={`${AI_PAGE}.shell`}
      data-ai-role="page"
    >
      {/* Header（screens 安静头部：实体图标 + 标题 + 总数 + 动作） */}
      <header className="flex h-12 shrink-0 items-center gap-3 px-5 [box-shadow:inset_0_-0.5px_0_var(--border)]">
        <span className={cn('flex size-6 shrink-0 items-center justify-center rounded-md', TONE_TEXT_CLASS[WORKFLOW_ENTITY.tone])}>
          <WORKFLOW_ENTITY.icon className="size-4" />
        </span>
        <h1 className="flex items-baseline gap-2 truncate text-sm font-medium leading-normal text-foreground">
          <span>{t('workflow.title')}</span>
          <span className="text-xs font-normal tabular-nums text-muted-foreground/70">{filteredWorkflows.length}</span>
        </h1>
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          <FavoriteToggle label={t('workflow.title').toString().trim()} aiId={AI_PAGE} />
          <Button
            size="sm"
            icon={<Plus className="size-3.5" />}
            data-ai-component="workflow.workflow-list.new-button"
            data-ai-action="workflow.workflow-list.new-button.click"
            data-ai-role="submit"
            onClick={() => setCreateOpen(true)}
          >
            {t('workflow.createDialog.open')}
          </Button>
        </div>
      </header>

      {/* Toolbar（screens 安静工具行：视图 pills | 视图样式 | 搜索） */}
      <header
        className="flex h-10 w-full shrink-0 items-center gap-3 border-b border-border/60 bg-background px-5"
        data-ai-component={`${AI_PAGE}.context-bar`}
        data-ai-role="filter"
      >
        <OIssueViews
          aiId={AI_PAGE}
          views={toolbar.views}
          activeViewId={toolbar.activeViewId}
          onSelectView={toolbar.selectView}
          onCreateView={toolbar.createView}
          onUpdateView={toolbar.updateView}
          onDeleteView={toolbar.deleteView}
          isDirty={toolbar.isDirty}
          onSaveCurrentView={toolbar.saveCurrentToActive}
        />
        <SegmentedControl<string>
          size="sm"
          variant="buttons"
          value={viewMode}
          onChange={(v) => setViewMode(v as WorkflowViewMode)}
          options={[
            { value: 'grid', label: t('workflow.view.grid'), icon: <LayoutGrid className="size-3.5" /> },
            { value: 'list', label: t('workflow.view.list'), icon: <List className="size-3.5" /> },
            { value: 'table', label: t('workflow.view.table', '表格'), icon: <TableProperties className="size-3.5" /> },
          ]}
          aria-label={t('viewDisplay.display', 'Display')}
        />
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('workflow.filter.searchPlaceholder')}
            aria-label={t('workflow.filter.searchPlaceholder')}
            className="w-56"
            size="sm"
          />
        </div>
      </header>

      <div className="flex w-full min-w-0 flex-1 flex-col overflow-y-auto px-6 py-4 sm:px-8 sm:py-5 lg:px-10">
        {isLoading ? (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} height={128} radius={8} />
            ))}
          </div>
        ) : filteredWorkflows.length === 0 ? (
          search.trim() ? (
            <EmptyState
              icon={SearchX}
              title={t('workflow.empty')}
              description={t('workflow.emptyHint')}
              action={
                <Button variant="secondary" size="sm" onClick={() => setSearch('')}>
                  {t('common.filterClear', '清除筛选')}
                </Button>
              }
            />
          ) : (
            <EmptyState
              variant="page"
              icon={WorkflowIcon}
              title={t('workflow.empty')}
              description={t('workflow.emptyHint')}
            />
          )
        ) : viewMode === 'table' ? (
          <WorkflowTableView
            workflows={filteredWorkflows}
            loading={isLoading}
            onWorkflowClick={(wf) => navigate(`/app/workflows/${wf.id}`)}
            onTrigger={setTriggerTarget}
          />
        ) : viewMode === 'list' ? (
          <div className="space-y-2">
            {filteredWorkflows.map((wf) => (
              <div
                key={wf.id}
                className={cn(QUIET_CARD, 'flex cursor-pointer items-center justify-between gap-4 p-3.5 transition-colors hover:border-border/80 hover:bg-muted/30')}
                onClick={() => navigate(`/app/workflows/${wf.id}`)}
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent-purple/10 text-accent-purple">
                    <GitBranch className="size-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium hover:underline">
                        {wf.name}
                      </span>
                      <Badge
                        tone="neutral"
                        className="shrink-0 text-3xs"
                        title={t('workflow.grammarVersionBadge')}
                      >
                        v{wf.grammarVersion ?? 1}
                      </Badge>
                      <code className="font-mono text-2xs text-muted-foreground/60">
                        {wf.key}
                      </code>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      {wf.description || t('workflow.noDescription')}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    className="h-7 gap-1.5 px-2.5 text-xs"
                    onClick={(e) => {
                      e.stopPropagation();
                      setTriggerTarget(wf);
                    }}
                  >
                    <Play className="size-3" />
                    {t('workflow.run')}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {filteredWorkflows.map((wf) => (
              <div
                key={wf.id}
                className={cn(QUIET_CARD, 'flex h-full flex-col gap-2 p-4 transition-colors hover:border-border/80 hover:bg-muted/30')}
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    className="flex min-w-0 items-center gap-2 text-left"
                    onClick={() => navigate(`/app/workflows/${wf.id}`)}
                  >
                    <GitBranch className="size-4 shrink-0 text-muted-foreground" />
                    <span className="truncate text-sm font-medium hover:underline">
                      {wf.name}
                    </span>
                  </button>
                  <Badge
                    tone="neutral"
                    className="shrink-0"
                    title={t('workflow.grammarVersionBadge')}
                  >
                    v{wf.grammarVersion ?? 1}
                  </Badge>
                </div>
                <button
                  type="button"
                  className="text-left"
                  onClick={() => navigate(`/app/workflows/${wf.id}`)}
                >
                  <p className="line-clamp-2 min-h-8 text-xs leading-relaxed text-muted-foreground">
                    {wf.description || t('workflow.noDescription')}
                  </p>
                </button>
                <div className="mt-auto flex items-center justify-between pt-1">
                  <code className="truncate text-2xs text-muted-foreground/60">{wf.key}</code>
                  <Button
                    size="sm"
                    variant="secondary"
                    className="h-7 gap-1.5 px-2.5 text-xs"
                    onClick={() => setTriggerTarget(wf)}
                  >
                    <Play className="size-3" />
                    {t('workflow.run')}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <WorkflowTriggerDialog
        target={triggerTarget}
        onClose={() => setTriggerTarget(null)}
      />
      <CreateWorkflowDialog open={createOpen} onClose={() => setCreateOpen(false)} />
    </div>
  );
}
