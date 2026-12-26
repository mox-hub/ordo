import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { UserCog, UserPlus, MailPlus, Plus, User, Mail, UsersRound, Download, Search, SlidersHorizontal } from 'lucide-react';

import { FavoriteToggle } from '@/shared/components/favorite-toggle';
import { Button } from '@/components/aui/button';
import { TextField } from '@/components/aui/text-field';
import { SegmentedControl } from '@/components/aui/segmented-control';
import { DropdownMenu, type DropdownMenuItem } from '@/components/aui/dropdown-menu';
import { OIssueViews } from '@/components/aui/o-issue-views';
import { useIssueViews } from '@/modules/issue/hooks/use-issue-views';
import { AdminGuard } from '@/modules/auth/components/admin-guard';
import { useAdminUsers, useRegistrationInvites } from '../hooks/use-admin';
import { useMembers } from '@/modules/team-member/hooks';
import { UserAccountsSection } from '../components/user-accounts-section';
import { UserCreateDialog } from '../components/user-create-dialog';
import { GeneratedPasswordDialog } from '../components/generated-password-dialog';
import { InvitesSection } from '../components/invites-section';
import { InviteCreateDialog } from '../components/invite-create-dialog';
import { MembersSection } from '../components/members-section';
import type { CreateAdminUserResponse } from '../api/admin-api';

/** 三分区（SegmentedControl 承载）与筛选的页面态，随视图快照持久化 */
interface AdminPageState {
  section: 'accounts' | 'invites' | 'members';
  search: string;
  accountStatus: string;
  inviteStatus: string;
  memberType: string;
}

const DEFAULT_STATE: AdminPageState = {
  section: 'accounts',
  search: '',
  accountStatus: 'all',
  inviteStatus: 'all',
  memberType: 'all',
};

const AI_PAGE = 'admin.admin';

/**
 * 管理员成员管理页（批 12 affectui 化，版式参考 screens crm/member 母版——批 10
 * project-list-page 同款）：
 * 安静头部（图标 + 标题 + 三项计数 + 收藏 + 分区动作钮）+ 工具行
 * （视图 pills + 分区切换 + 筛选/导出菜单）。骨架清偿：PageShell / PageHeader /
 * HeaderActionButton / ToolbarRow 全部退役；useToolbarViews → useIssueViews
 * （持久化键 `toolbar-views:admin-page` 与旧件完全一致，快照形状不变）。
 * AdminGuard 校验全局 admin 角色（非 admin 重定向回 /app）。
 */
export function AdminPage() {
  return (
    <AdminGuard>
      <AdminPageContent />
    </AdminGuard>
  );
}

function AdminPageContent() {
  const { t } = useTranslation();
  const [state, setState] = useState<AdminPageState>(DEFAULT_STATE);
  const [filterSearch, setFilterSearch] = useState('');
  const [userCreateOpen, setUserCreateOpen] = useState(false);
  const [inviteCreateOpen, setInviteCreateOpen] = useState(false);
  const [memberCreateOpen, setMemberCreateOpen] = useState(false);
  const [passwordInfo, setPasswordInfo] = useState<{
    password: string;
    displayName: string;
  } | null>(null);

  const { section, search, accountStatus, inviteStatus, memberType } = state;
  const patch = (partial: Partial<AdminPageState>) =>
    setState((prev) => ({ ...prev, ...partial }));

  const { data: users } = useAdminUsers();
  const { data: invites } = useRegistrationInvites();
  const { data: membersData } = useMembers({ limit: 200 });
  const pendingInvites =
    (invites ?? []).filter((i) => i.status === 'pending').length ?? 0;

  // 已保存视图：快照记忆分区 + 搜索 + 各分区筛选（useIssueViews = 旧 useToolbarViews 移植）
  const toolbar = useIssueViews({
    key: 'admin-page',
    defaults: [
      {
        id: 'all',
        name: t('admin.viewAll', '全部'),
        icon: 'list',
        builtIn: true,
        snapshot: { ...DEFAULT_STATE },
      },
    ],
    onApply: (snapshot) => {
      const snap = (snapshot ?? {}) as Partial<AdminPageState>;
      setState((prev) => ({
        section: snap.section ?? prev.section,
        search: snap.search ?? '',
        accountStatus: snap.accountStatus ?? 'all',
        inviteStatus: snap.inviteStatus ?? 'all',
        memberType: snap.memberType ?? 'all',
      }));
    },
  });
  const { updateActiveSnapshot } = toolbar;

  useEffect(() => {
    updateActiveSnapshot({ section, search, accountStatus, inviteStatus, memberType });
  }, [updateActiveSnapshot, section, search, accountStatus, inviteStatus, memberType]);

  // 当前分区生效的筛选数（搜索 + 对应状态/类型），用作筛选按钮红点
  const activeFilterCount =
    (search.trim() ? 1 : 0) +
    (section === 'accounts'
      ? accountStatus !== 'all'
        ? 1
        : 0
      : section === 'invites'
        ? inviteStatus !== 'all'
          ? 1
          : 0
        : memberType !== 'all'
          ? 1
          : 0);

  const searchPlaceholder =
    section === 'members'
      ? t('admin.searchMembers', '搜索姓名 / @handle / 邮箱')
      : t('admin.searchUsers', '搜索姓名 / 登录名 / 邮箱');

  const filterItems: DropdownMenuItem[] = [
    // 分组头（批 10 project-list 同款：disabled checkbox 行充当组标题，divider 分隔）
    {
      label: section === 'members' ? t('admin.filterType', '类型') : t('admin.filterStatus', '状态'),
      disabled: true,
      divider: true,
      type: 'checkbox',
    },
    ...(section === 'members'
      ? ['all', 'human', 'ai_agent'].map((value) => ({
          id: `member-type-${value}`,
          type: 'checkbox' as const,
          label:
            value === 'all'
              ? t('admin.filterAll', '全部')
              : value === 'human'
                ? t('admin.typeHuman', '人类')
                : t('admin.typeAi', 'AI'),
          checked: memberType === value,
          onSelect: () => patch({ memberType: value }),
        }))
      : section === 'invites'
        ? ['all', 'pending', 'accepted', 'revoked', 'expired'].map((value) => ({
            id: `invite-status-${value}`,
            type: 'checkbox' as const,
            label:
              value === 'all'
                ? t('admin.filterAll', '全部')
                : t(`admin.inviteStatus.${value}`),
            checked: inviteStatus === value,
            onSelect: () => patch({ inviteStatus: value }),
          }))
        : ['all', 'active', 'inactive'].map((value) => ({
            id: `account-status-${value}`,
            type: 'checkbox' as const,
            label:
              value === 'all'
                ? t('admin.filterAll', '全部')
                : value === 'active'
                  ? t('admin.active', '已启用')
                  : t('admin.inactive', '已停用'),
            checked: accountStatus === value,
            onSelect: () => patch({ accountStatus: value }),
          }))),
  ];

  const headerAction = () => {
    if (section === 'accounts') {
      return (
        <Button
          size="sm"
          icon={<UserPlus className="size-3.5" />}
          onClick={() => setUserCreateOpen(true)}
          data-ai-component="admin.admin.header.create-user"
          data-ai-action="admin.admin.header.create-user.click"
        >
          {t('admin.createUser', '创建成员账号')}
        </Button>
      );
    }
    if (section === 'invites') {
      return (
        <Button
          size="sm"
          icon={<MailPlus className="size-3.5" />}
          onClick={() => setInviteCreateOpen(true)}
          data-ai-component="admin.admin.header.create-invite"
          data-ai-action="admin.admin.header.create-invite.click"
        >
          {t('admin.createInvite', '邀请成员注册')}
        </Button>
      );
    }
    return (
      <Button
        size="sm"
        icon={<Plus className="size-3.5" />}
        onClick={() => setMemberCreateOpen(true)}
        data-ai-component="admin.admin.header.create-member"
        data-ai-action="admin.admin.header.create-member.click"
      >
        {t('admin.createMember', '新建成员')}
      </Button>
    );
  };

  return (
    <div
      className="flex min-h-0 flex-1 flex-col overflow-hidden bg-content-bg text-content-text"
      data-ai-page={AI_PAGE}
      data-ai-component={`${AI_PAGE}.shell`}
      data-ai-role="page"
    >
      {/* Header（screens 安静头部：实体图标 + 标题 + 三项计数 + 收藏 + 分区动作） */}
      <header className="flex h-12 shrink-0 items-center gap-3 px-5 [box-shadow:inset_0_-0.5px_0_var(--border)]">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-accent-red/10 text-accent-red">
          <UserCog className="size-4" />
        </span>
        <h1 className="truncate text-xs font-medium leading-normal text-foreground">
          {t('nav.admin', '管理后台')}
        </h1>
        <span className="flex shrink-0 items-center gap-3 text-xs font-normal tabular-nums text-muted-foreground/70">
          <span>
            {t('admin.accounts', '账号')} {users?.length ?? 0}
          </span>
          <span>
            {t('admin.members', '成员')} {membersData?.total ?? 0}
          </span>
          <span>
            {t('admin.pendingInvites', '待接受邀请')} {pendingInvites}
          </span>
        </span>
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          <FavoriteToggle label={t('nav.admin', '管理后台').trim()} aiId={AI_PAGE} />
          {headerAction()}
        </div>
      </header>

      {/* Toolbar（screens 安静工具行：视图 pills | 分区切换 | 筛选/导出） */}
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
          value={section}
          onChange={(v) => patch({ section: v as AdminPageState['section'] })}
          options={[
            { value: 'accounts', label: t('admin.tabAccounts', '用户账号'), icon: <User className="size-3.5" /> },
            { value: 'invites', label: t('admin.tabInvites', '注册邀请'), icon: <Mail className="size-3.5" /> },
            { value: 'members', label: t('admin.tabMembers', '成员管理'), icon: <UsersRound className="size-3.5" /> },
          ]}
          aria-label={t('nav.admin', '管理后台')}
        />
        <div className="ml-auto flex shrink-0 items-center gap-2">
          {/* 筛选（旧 ToolbarRow filterMenu 等价：搜索 + 分组 checkbox，keepOpen 多选） */}
          <DropdownMenu
            align="end"
            aria-label={t('common.filters', 'Filters')}
            header={
              <div className="px-2 pb-1 pt-1">
                <TextField
                  value={filterSearch}
                  onChange={(e) => setFilterSearch(e.target.value)}
                  placeholder={searchPlaceholder}
                  size="sm"
                  prefix={<Search className="size-3.5 text-muted-foreground" />}
                  aria-label={searchPlaceholder}
                />
              </div>
            }
            trigger={({ open: menuOpen, toggle }) => (
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                onClick={toggle}
                className="flex h-7 items-center gap-1.5 rounded-full border border-border/60 bg-card px-2.5 text-xs font-medium text-muted-foreground transition-colors select-none hover:border-border hover:text-foreground"
              >
                <SlidersHorizontal className="size-3.5" />
                {t('common.filters', 'Filters')}
                {activeFilterCount > 0 ? (
                  <span className="flex size-4 items-center justify-center rounded-full bg-primary text-3xs font-semibold text-primary-foreground">
                    {activeFilterCount}
                  </span>
                ) : null}
              </button>
            )}
            items={filterItems}
            empty={t('common.none', '无')}
          />
          {/* 下载（导出端点未就绪：项保持禁用，与旧 downloadMenu 一致） */}
          <DropdownMenu
            align="end"
            aria-label={t('admin.export', '导出')}
            trigger={({ open: menuOpen, toggle }) => (
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                onClick={toggle}
                className="flex h-7 items-center gap-1.5 rounded-full border border-border/60 bg-card px-2.5 text-xs font-medium text-muted-foreground transition-colors select-none hover:border-border hover:text-foreground"
              >
                <Download className="size-3.5" />
                {t('admin.export', '导出')}
              </button>
            )}
            items={[{ label: 'CSV', disabled: true }]}
          />
        </div>
      </header>

      {/* Content：主区自滚动（PageShell flex 链灭后等价结构） */}
      <div className="min-h-0 flex-1 overflow-auto p-6 pt-4">
        {section === 'accounts' ? (
          <UserAccountsSection search={search} statusFilter={accountStatus} />
        ) : section === 'invites' ? (
          <InvitesSection statusFilter={inviteStatus} />
        ) : (
          <MembersSection
            createOpen={memberCreateOpen}
            onCreateOpenChange={setMemberCreateOpen}
            search={search}
            typeFilter={memberType}
          />
        )}
      </div>

      <UserCreateDialog
        open={userCreateOpen}
        onOpenChange={setUserCreateOpen}
        onCreated={(res: CreateAdminUserResponse) =>
          setPasswordInfo({
            password: res.generatedPassword,
            displayName: res.user.displayName,
          })
        }
      />
      <InviteCreateDialog open={inviteCreateOpen} onOpenChange={setInviteCreateOpen} />
      <GeneratedPasswordDialog
        open={Boolean(passwordInfo)}
        onOpenChange={(o) => !o && setPasswordInfo(null)}
        password={passwordInfo?.password ?? ''}
        displayName={passwordInfo?.displayName}
      />
    </div>
  );
}
