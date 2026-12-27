import './people.css';
import '@/shared/layout/affectui/collection.css';
/**
 * 成员详情页 — 按 detail-page 模板重写（2026-09-30 AI 成员工作台重构；
 * 批 13 affectui screens 化重写）
 *
 * 骨架清偿：PageShell / SubPageToolbar / DetailPageFrame / SectionCard /
 * StatsCard(semantic) / ui/avatar-picker-field 消费退役。
 * 布局 = screens 详情母版自绘（批 9 artifact-detail / 批 11 release-detail 同款）：
 * OSubPageToolbar + 主区自滚动 max-w-4xl + 右栏 360px 发丝边框（双栏走白名单
 * grid-cols-[1fr_360px]）；页签条 = aui SegmentedControl underline（旧 SubPageToolbar
 * 中段页签迁移）。卡壳 = clean 发丝描边卡（批 8 口径）。
 * 主区：标题热编辑 > 描述热编辑 > 页签内容
 *   （概览[负载] / 任务 / 团队与项目 / 活动[成本+CLI 记录]；ADR-023：AI 个人提示词、
 *   AI 工具授权与模型配置区已随内置 AI 族退役删除）
 * 右栏：SidebarButtonGroup(复制短ID/停用) + PropsCard(属性胶囊) + 团队/项目速览
 */
import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Bot,
  CheckCircle2,
  Clock,
  Folder,
  IdCard,
  ListTodo,
  LoaderCircle,
  Mail,
  MapPin,
  Phone,
  Sparkles,
  User as UserIcon,
  UserX,
  Users,
} from 'lucide-react';
import { EntityIcon } from '@/shared/entity-icons/entity-icons';
import { FavoriteToggle } from '@/shared/components/favorite-toggle';
import { SubscribeButton } from '@/shared/subscription/subscribe-button';
import { SidebarButton, SidebarButtonGroup } from '@/shared/components/right-sidebar';
import { Badge } from '@/components/aui/badge';
import { SegmentedControl } from '@/components/aui/segmented-control';
import { OSubPageToolbar } from '@/components/aui/o-subpage-toolbar';
import { StatsCard } from '@/shared/components/stats-card';
import { QuietCardSection } from '../components/quiet-card';
import {
  AutoSizeTextarea,
  Capsule,
  CapsuleSelect,
  PropertyRow,
  PropsCard,
} from '@/shared/components/property-panel';
import { AvatarPickerField } from '@/components/aui/o-avatar-picker-field';
import { useConfirm } from '@/shared/confirm/use-confirm';
import { useDebouncedCallback } from '@/shared/hooks/use-debounced-callback';
import { useCopyToClipboard } from '@/hooks/use-copy-to-clipboard';
import { useAuth } from '@/modules/auth/hooks/use-auth';
import {
  useMemberDetail,
  useMemberCard,
  useUpdateMember,
  useDeactivateMember,
  useMembers,
} from '../hooks';
import {
  MEMBER_TRUST_TIERS,
  type Member,
} from '@/shared/member/types';
import { MemberAvatar } from '../components/member-avatar';
import { MemberTasksSection } from '../components/member-tasks-section';
import { MemberTeamProjectSection } from '../components/member-team-project-section';
import { MemberActivitySection } from '../components/member-activity-section';
import { useSetViewingContext } from '@/shared/viewing-context';
import { isSystemAssistantMember } from '@/shared/member/types';

type DetailTab =
  | 'overview'
  | 'tasks'
  | 'teamProjects'
  | 'activities'
  | 'grants';

export default function MemberDetailPage() {
  const { memberId } = useParams<{ memberId: string }>();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const confirmDialog = useConfirm();
  const { roles } = useAuth();
  const { copyToClipboard } = useCopyToClipboard();

  const { data: member, isLoading } = useMemberDetail(memberId);
  // 向 AI 助手侧边栏上报「正在查看」上下文（卸载自动清除）
  useSetViewingContext(
    member ? { type: 'member', id: member.id, title: member.displayName } : null,
  );
  const { data: card } = useMemberCard(memberId);
  const updateMember = useUpdateMember();
  const deactivate = useDeactivateMember();

  // 翻页器：同集合（全量成员）内上一个/下一个
  const { data: membersData } = useMembers({ limit: 200 });
  const pager = useMemo(() => {
    const list = (membersData?.items ?? []) as Array<{ id: string }>;
    const idx = list.findIndex((m) => m.id === memberId);
    return {
      hasPrev: idx > 0,
      hasNext: idx >= 0 && idx < list.length - 1,
      onPrev: () => idx > 0 && navigate(`/app/members/${list[idx - 1].id}`),
      onNext: () => idx >= 0 && idx < list.length - 1 && navigate(`/app/members/${list[idx + 1].id}`),
      position: idx >= 0 ? `${idx + 1}/${list.length}` : '—',
    };
  }, [membersData, memberId, navigate]);

  const [activeTab, setActiveTab] = useState<DetailTab>('overview');
  const [asideHidden, setAsideHidden] = useState(false);
  const [propsCollapsed, setPropsCollapsed] = useState(false);
  const [mutationError, setMutationError] = useState<string | null>(null);

  const updateField = async (patch: Partial<Member>) => {
    if (!memberId || !patch) return;
    setMutationError(null);
    try {
      await updateMember.mutateAsync({ id: memberId, data: patch });
    } catch {
      setMutationError(t('memberDetail.updateFailed', '更新失败，请重试'));
    }
  };

  const persistTitle = useDebouncedCallback((value: string) => {
    if (!memberId || !value.trim() || value === member?.displayName) return;
    updateField({ displayName: value.trim() });
  }, 1500);

  const persistDescription = useDebouncedCallback((value: string) => {
    if (!memberId || value === (member?.description ?? '')) return;
    updateField({ description: value });
  }, 1500);

  const handleDeactivate = async () => {
    if (!member) return;
    const ok = await confirmDialog({
      title: t('members.deactivate', '停用成员'),
      description: t('members.deactivateConfirm', {
        defaultValue: '停用成员 {{name}}？',
        name: member.displayName,
      }),
      variant: 'destructive',
    });
    if (ok) deactivate.mutate(member.id);
  };

  if (isLoading || !member) {
    return (
      <div
        className="flex min-h-0 flex-1 flex-col overflow-hidden bg-content-bg text-content-text"
        data-ai-page="member-detail"
        data-ai-component="member-detail.shell"
        data-ai-role="page"
      >
        <div className="flex flex-1 items-center justify-center text-muted-foreground">
          {isLoading
            ? t('common.loading', '加载中…')
            : t('memberDetail.notFound', '未找到成员')}
        </div>
      </div>
    );
  }

  const isAI = member.type === 'ai_agent';
  const isAdmin = roles.some((r) => r.role === 'admin' || r.role === 'maintainer');

  const tabItems: Array<{ value: DetailTab; label: string }> = [
    { value: 'overview', label: t('memberDetail.tabs.overview', '概览') },
    { value: 'tasks', label: t('memberDetail.tabs.tasks', '任务') },
    {
      value: 'teamProjects',
      label: t('memberDetail.tabs.teamProjects', '团队与项目'),
    },
    { value: 'activities', label: t('memberDetail.tabs.activities', '活动') },
  ];

  // CAP-B-07：人工调整入口=选三级等级（观察者/协助者/受托者）
  const trustOptions = MEMBER_TRUST_TIERS.map((tier) => ({
    value: String(tier.level),
    label: t(tier.labelKey),
  }));

  return (
    <div
      className="flex min-h-0 flex-1 flex-col overflow-hidden bg-content-bg text-content-text"
      data-ai-page="member-detail"
      data-ai-component="member-detail.shell"
      data-ai-role="page"
    >
      <OSubPageToolbar
        aiId="team-member.member-detail"
        backLabel={t('common.back', '返回')}
        onBack={() => navigate('/app/members')}
        breadcrumbs={[
          { label: t('members.title', '成员管理'), to: '/app/members' },
          { label: member.displayName },
        ]}
        titleIcon={<EntityIcon entity="member" />}
        actions={
          <>
            <FavoriteToggle label={member.displayName} />
            <SubscribeButton />
          </>
        }
        pager={pager}
        sidebar={{ open: !asideHidden, onToggle: () => setAsideHidden((v) => !v) }}
      />

      {/* 页签条（旧 SubPageToolbar 中段页签迁移为 underline 分段控件） */}
      <div className="people-tabs">
        <SegmentedControl<DetailTab>
          size="sm"
          variant="buttons"
          kind="tabs"
          value={activeTab}
          onChange={(v) => setActiveTab(v)}
          options={tabItems.map((tab) => ({ value: tab.value, label: tab.label }))}
          aria-label={t('memberDetail.tabs.overview', '概览')}
        />
      </div>

      {/* 双栏：主区自滚动 + 居中宽档；右栏 360px 发丝边框（screens 详情母版） */}
<div className="people-work" data-hide={asideHidden||undefined}>
        {/* 主区：标题热编辑 + 描述热编辑 + 页签内容 */}
<div className="people-center"><div className="people-copy">
            {mutationError && (
              <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {mutationError}
              </div>
            )}

            {/* 标题区：头像 + 热编辑显示名 + 元信息行 */}
            <section className="rounded-xl border border-border bg-card shadow-xs px-4 py-3">
              <div className="flex items-start gap-3">
                <MemberAvatar member={member} size="lg" />
{isAdmin ? (                <AutoSizeTextarea
                  key={`title-${member.id}`}
                  defaultValue={member.displayName}
                  rows={1}
                  placeholder={t('memberDetail.unnamedTitle', '未命名成员')}
                  onChange={(e) => persistTitle(e.target.value)}
                  className="w-full text-2xl font-semibold leading-tight placeholder:text-muted-foreground/40 focus-visible:ring-0"
                />) : <h1 className="ui-as-page-title">{member.displayName}</h1>}
              </div>
              <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                <span className="truncate">@{member.handle}</span>
                <span className="opacity-50">•</span>
                <button
                  type="button"
                  onClick={() => copyToClipboard(member.shortId)}
                  title={t('memberDetail.copyId', '复制短 ID')}
                  className="inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 font-mono text-3xs hover:bg-muted hover:text-foreground"
                >
                  <IdCard className="size-3" />
                  {member.shortId}
                </button>
                <span className="opacity-50">•</span>
                <span className="inline-flex items-center gap-1">
                  {member.status === 'active' && (
                    <span
                      className={`size-1.5 rounded-full ${member.isOnline ? 'bg-accent-green' : 'bg-accent-green/40'}`}
                    />
                  )}
                  {member.status === 'active'
                    ? member.isOnline
                      ? t('members.status.online', '在线')
                      : t('members.status.active', '活跃')
                    : member.status}
                </span>
                {(member.tags ?? []).length > 0 && (
                  <span className="flex flex-wrap items-center gap-1">
                    {(member.tags ?? []).map((tag) => (
                      <Badge key={tag} tone="neutral" className="px-1.5 py-0 text-3xs">
                        {tag}
                      </Badge>
                    ))}
                  </span>
                )}
              </div>
            </section>

            {/* 描述区：热编辑 */}
            <section className="rounded-xl border border-border bg-card shadow-xs px-4 py-3">
              <label className="mb-2 block text-xs font-medium text-muted-foreground">
                {t('memberDetail.description', '描述')}
              </label>
{isAdmin ? (              <AutoSizeTextarea
                rows={2}
                defaultValue={member.description ?? member.bio ?? ''}
                onChange={(e) => persistDescription(e.target.value)}
                placeholder={t('memberDetail.addDescription', '添加描述…')}
                className="w-full text-sm leading-relaxed placeholder:text-muted-foreground/40"
              />) : <p className="ui-as-page-sub">{member.description || member.bio || '—'}</p>}
            </section>

            {/* 页签内容 */}
            <div className="flex flex-col gap-4">
              {activeTab === 'overview' && (
                <>
                  <StatsCard
                    columns={4}
                    items={[
                      { key: 'todo', value: card?.load.todo ?? 0, label: t('memberDetail.stats.todo', '待办任务'), icon: ListTodo, tone: 'yellow' },
                      { key: 'inProgress', value: card?.load.inProgress ?? 0, label: t('memberDetail.stats.inProgress', '进行中'), icon: LoaderCircle, tone: 'blue' },
                      { key: 'completed', value: card?.load.completed ?? 0, label: t('memberDetail.stats.completed', '已完成'), icon: CheckCircle2, tone: 'green' },
                      {
                        key: 'lastActive',
                        value: member.lastActiveAt
                          ? new Date(member.lastActiveAt).toLocaleString()
                          : t('memberDetail.stats.never', '从未'),
                        label: t('memberDetail.stats.lastActive', '最近活跃'),
                        icon: Clock,
                      },
                    ]}
                  />
                  {!isAI && member.costRatePerDay !== null && member.costRatePerDay !== undefined && (
                    <QuietCardSection title={t('memberDetail.costRate', '日费率')}>
                      <p className="text-sm">
                        ¥{(member.costRatePerDay / 100).toLocaleString()}
                        <span className="ml-1 text-xs text-muted-foreground">
                          {t('memberDetail.costRateUnit', '/ 天')}
                        </span>
                      </p>
                    </QuietCardSection>
                  )}
                </>
              )}

              {activeTab === 'tasks' && <MemberTasksSection memberId={member.id} />}

              {activeTab === 'teamProjects' && (
                <MemberTeamProjectSection memberId={member.id} />
              )}

              {activeTab === 'activities' && (
                <MemberActivitySection memberId={member.id} />
              )}
            </div>
          </div>
        </div>

        {/* 右栏 360px：操作钮 + 属性 + 团队/项目速览 */}
        {!asideHidden && (
          <aside className="people-aside">
            <div className="flex flex-col gap-3 px-3 py-3">
              <SidebarButtonGroup className="px-1">
                <SidebarButton
                  icon={IdCard}
                  label={t('memberDetail.copyId', '复制短 ID')}
                  onClick={() => copyToClipboard(member.shortId)}
                />
                {isAdmin && member.status === 'active' && !isSystemAssistantMember(member) && (
                  <SidebarButton
                    icon={UserX}
                    label={t('members.deactivate', '停用')}
                    onClick={handleDeactivate}
                    className="text-destructive hover:text-destructive"
                  />
                )}
                {isSystemAssistantMember(member) && (
                  <p className="px-2 text-2xs text-content-text-muted">
                    {t('members.systemAssistantProtected', '系统内置 AI 助理：可修改信息，不可删除或停用')}
                  </p>
                )}
              </SidebarButtonGroup>

              <PropsCard
                title={t('memberDetail.properties', '属性')}
                collapsed={propsCollapsed}
                onToggleCollapse={() => setPropsCollapsed((v) => !v)}
              >
                <PropertyRow icon={isAI ? <Bot className="size-3.5" /> : <UserIcon className="size-3.5" />} label={t('memberDetail.fields.type', '类型')}>
                  <Capsule active>
                    {isAI ? t('members.filter.ai', 'AI') : t('members.filter.human', '人类')}
                  </Capsule>
                </PropertyRow>
                <PropertyRow icon={<Sparkles className="size-3.5" />} label={t('memberDetail.fields.trustLevel', '信任等级')}>
{isAdmin ? (                  <CapsuleSelect
                    value={member.trustLevel === null || member.trustLevel === undefined ? '' : String(member.trustLevel)}
                    options={trustOptions}
                    placeholder={t('memberDetail.fields.unrated', '未评估')}
                    onChange={(v) => updateField({ trustLevel: v === '' ? null : Number(v) })}
                  />) : <span>{trustOptions.find(o=>o.value===String(member.trustLevel))?.label || t('memberDetail.fields.unrated')}</span>}
                </PropertyRow>
                {member.title && (
                  <PropertyRow icon={<UserIcon className="size-3.5" />} label={t('memberDetail.fields.title', '职务')}>
                    <span className="truncate text-xs text-muted-foreground">{member.title}</span>
                  </PropertyRow>
                )}
                {member.email && (
                  <PropertyRow icon={<Mail className="size-3.5" />} label={t('memberDetail.fields.email', '邮箱')}>
                    <span className="truncate text-xs text-muted-foreground">{member.email}</span>
                  </PropertyRow>
                )}
                {member.phone && (
                  <PropertyRow icon={<Phone className="size-3.5" />} label={t('memberDetail.fields.phone', '电话')}>
                    <span className="truncate text-xs text-muted-foreground">{member.phone}</span>
                  </PropertyRow>
                )}
                {member.timezone && (
                  <PropertyRow icon={<MapPin className="size-3.5" />} label={t('memberDetail.fields.timezone', '时区')}>
                    <span className="truncate text-xs text-muted-foreground">{member.timezone}</span>
                  </PropertyRow>
                )}
                {!isAI && member.costRatePerDay !== null && member.costRatePerDay !== undefined && (
                  <PropertyRow icon={<Clock className="size-3.5" />} label={t('memberDetail.costRate', '日费率')}>
                    <span className="text-xs text-muted-foreground">
                      ¥{(member.costRatePerDay / 100).toLocaleString()}
                    </span>
                  </PropertyRow>
                )}
                <PropertyRow icon={<UserIcon className="size-3.5" />} label={t('memberDetail.fields.avatar', '头像')}>
                  <AvatarPickerField
disabled={!isAdmin} value={member.avatarUrl}
                    onValueChange={(v) => updateField({ avatarUrl: v ?? undefined })}
                    memberType={isAI ? 'ai' : 'human'}
                  />
                </PropertyRow>
              </PropsCard>

              {(card?.teams ?? []).length > 0 && (
                <PropsCard
                  title={t('memberDetail.memberTeams', '所属团队')}
                  collapsed={propsCollapsed}
                  onToggleCollapse={() => setPropsCollapsed((v) => !v)}
                >
                  {(card?.teams ?? []).map((tm) => (
                    <PropertyRow
                      key={tm.teamId}
                      icon={<Users className="size-3.5" />}
                      label={tm.teamName}
                    >
                      <span className="text-3xs text-muted-foreground">
                        {t('memberDetail.teamProjects.projectCount', {
                          count: tm.projects.length,
                          defaultValue: '{{count}} 项目',
                        })}
                      </span>
                    </PropertyRow>
                  ))}
                </PropsCard>
              )}

              {(card?.projects ?? []).length > 0 && (
                <PropsCard
                  title={t('memberDetail.boundProjects', '参与项目')}
                  collapsed={propsCollapsed}
                  onToggleCollapse={() => setPropsCollapsed((v) => !v)}
                >
                  {(card?.projects ?? []).map((p) => (
                    <PropertyRow key={p.projectId} icon={<Folder className="size-3.5" />} label={p.projectName}>
                      <Badge tone="neutral" className="text-3xs">{p.role}</Badge>
                    </PropertyRow>
                  ))}
                </PropsCard>
              )}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
