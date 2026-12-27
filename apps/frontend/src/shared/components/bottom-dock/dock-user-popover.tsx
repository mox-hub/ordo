import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from '@/hooks/useTranslation';
import { Logo } from '@/components/brand/logo';
import { ChevronDown, Layers, Check, Plus, ArrowUpRight, LogOut, Settings, Database } from 'lucide-react';
import { Popover } from '@/components/aui/popover';
import { Button } from '@/components/aui/button';
import { Badge } from '@/components/aui/badge';
import { Separator } from '@/components/aui/separator';
import { ScrollArea } from '@/components/aui/scroll-area';
import { useAppStore } from '@/infrastructure/store/app-store';
import { useAuth } from '@/modules/auth/hooks/use-auth';
import { MemberAvatar } from '@/modules/team-member/components/member-avatar';
import {
  getCurrentWorkspaceId,
  switchWorkspace,
  workspaceApi,
} from '@/modules/workspace/api/workspace-api';
import { cn } from '@/lib/utils';

/** 侧栏与 Dock 使用相同的身份、权限和工作区列表。 */
export function DockUserPopover({ placement = 'dock' }: { placement?: 'dock' | 'account' | 'workspace' } = {}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const storeUser = useAppStore(s => s.currentUser);
  const { currentUser: authUser, logout, roles } = useAuth();
  const currentUser = authUser || storeUser;
  const activeWorkspaceId = getCurrentWorkspaceId();

  const { data: workspaceRes } = useQuery({
    queryKey: ['workspaces-list'],
    queryFn: () => workspaceApi.list(),
    staleTime: 60 * 1000,
  });
  const workspaces = workspaceRes?.workspaces ?? [];
  const currentWorkspace = workspaces.find((w) => w.id === activeWorkspaceId);

  const initialLetter = (
    currentUser?.displayName ||
    currentUser?.username ||
    'U'
  )[0]?.toUpperCase();

  /**
   * 自己的头像统一交给 `MemberAvatar`，**不要**把 avatarUrl 直接塞给 `<img>`：
   * 头像选择器内置项存的是哨兵串（`nice-avatar:alex` / `avvvatars:claude-code`）而非 URL，
   * 直塞会渲染成坏图。MemberAvatar 会区分「真实 URL / 哨兵 / 无头像」三种情况，
   * 并对人类身份回落双表面规范里的确定性插画头像（与成员管理页显示一致）。
   */
  const selfMember = {
    type: 'human' as const,
    displayName: currentUser?.displayName || currentUser?.username || '',
    avatarUrl: currentUser?.avatarUrl ?? null,
  };

  const isGlobalAdmin = roles.some(
    (r) => r.scopeType === 'global' && r.role === 'admin',
  );

  return (
    // aui Popover：受控 + 锚点=包裹层（side top / 14px 间距沿旧值）
    <span className={placement === 'account' ? 'ui-as-user-menu' : placement === 'workspace' ? 'ui-as-anchor' : 'inline-flex'}>
      {placement === 'account' ? (
        <button type="button" className="ui-as-user" aria-haspopup="dialog" aria-expanded={open}
          onClick={() => setOpen(!open)} title={selfMember.displayName} aria-label={t('flat.account')}>
          <MemberAvatar member={selfMember} size="xs" showBadge={false} fallbackInitials={initialLetter} />
          <span className="ui-as-user__name">{selfMember.displayName}</span>
          <ChevronDown size={14} aria-hidden />
        </button>
      ) : placement === 'workspace' ? (
        <button type="button" className="ui-as-side__workspace" aria-haspopup="dialog" aria-expanded={open}
          onClick={() => setOpen(!open)} aria-label={t('flat.switchSpace')} title={currentWorkspace?.name}>
          <Logo size="sm" tone="light" className="shrink-0" />
          <span className="ui-as-side__name">{currentWorkspace && currentWorkspace.id !== 'default' ? currentWorkspace.name : 'Ordo'}</span>
          <ChevronDown size={14} aria-hidden />
        </button>
      ) : (
        <button type="button" className="dock-identity"
          aria-label={t('flat.dockIdentity','账号与工作区菜单')}
          title={selfMember.displayName + ' · ' + (currentWorkspace?.name ?? t('flat.dockDefault'))}
          aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(!open)}>
          <MemberAvatar member={selfMember} size="sm" showBadge={false} fallbackInitials={initialLetter}/>
          <span className="dock-workspace">{currentWorkspace?.name ?? t('flat.dockDefault')}</span>
          <ChevronDown size={13} aria-hidden="true"/>
        </button>
      )}
      <Popover open={open} onClose={() => setOpen(false)} side={placement === 'workspace' ? 'bottom' : 'top'} align="start" offset={14} width={288}>
        {/* 1. 一体化紧凑身份条：头像 + 姓名/角色 + 快捷设置与登出 */}
        <div className="flex items-center gap-2.5 rounded-xl bg-accent/40 px-3 py-2 border border-border/40">
          <MemberAvatar
            member={selfMember}
            size="md"
            showBadge={false}
            fallbackInitials={initialLetter}
          />
          <div className="min-w-0 flex-1">
            <div className="font-semibold text-xs truncate text-foreground leading-snug">
              {currentUser?.displayName || currentUser?.username || 'User'}
            </div>
            <div className="text-3xs text-content-text-muted truncate">
              {isGlobalAdmin ? t('flat.dockAdmin','全局管理员') : t('flat.dockCollab','协作者')}
            </div>
          </div>
          <div className="flex items-center gap-0.5 shrink-0">
            <Button
              variant="ghost"
              size="sm"
              icon={<Settings className="size-3.5" />}
              onClick={() => {
                navigate('/app/settings');
                setOpen(false);
              }}
              title={t('flat.dockPrefs')}
              aria-label={t('flat.dockPrefs')}
            />
            <Button
              variant="ghost"
              size="sm"
              icon={<LogOut className="size-3.5" />}
              onClick={() => {
                setOpen(false);
                logout();
              }}
              title={t('shell.logout')}
              aria-label={t('shell.logout')}
            />
          </div>
        </div>

        {/* 2. 工作区空间列表区 */}
        <div className="mt-2 px-1">
          <div className="flex items-center justify-between pb-1.5 pt-1 px-1">
            <span className="text-3xs font-semibold uppercase tracking-wider text-content-text-muted flex items-center gap-1.5">
              <Database className="size-3 text-accent-purple" />
              <span>{t('flat.dockSwitch')}</span>
              <Badge count={workspaces.length} tone="neutral" />
            </span>
            <Button
              variant="ghost"
              size="sm"
              icon={<Plus className="size-3" />}
              onClick={() => {
                navigate('/app/workspaces/new');
                setOpen(false);
              }}
            >
              {t('dock.new')}
            </Button>
          </div>

          {/* aui ScrollArea：自绘细滚动条（hover 显现），176px = 旧 max-h-44 档位 */}
          <ScrollArea maxHeight={176} type="hover" fade>
            <div className="space-y-1">
            {workspaces.map((ws) => {
              const isActive = ws.id === activeWorkspaceId;
              return (
                <button
                  key={ws.id}
                  type="button"
                  onClick={() => {
                    if (!isActive) switchWorkspace(ws.id);
                    setOpen(false);
                  }}
                  className={cn(
                    'group/ws flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs transition-all text-left border',
                    isActive
                      ? 'bg-accent/80 border-accent-purple/40 text-foreground shadow-xs font-medium'
                      : 'border-transparent text-content-text-secondary hover:bg-accent/40 hover:text-foreground',
                  )}
                >
                  <span
                    className={cn(
                      'flex size-6 shrink-0 items-center justify-center rounded-lg transition-colors',
                      isActive
                        ? 'bg-accent-purple text-primary-foreground'
                        : 'bg-muted/70 text-content-text-muted group-hover/ws:text-foreground',
                    )}
                  >
                    <Layers className="size-3.5" />
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs leading-tight font-medium">
                      {ws.name}
                    </div>
                    <div className="text-3xs text-content-text-muted font-mono leading-tight truncate">
                      {ws.id.slice(0, 8)}
                    </div>
                  </div>

                  {isActive && (
                    <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-accent-green-light text-accent-green">
                      <Check className="size-3" strokeWidth={2.5} />
                    </span>
                  )}
                </button>
              );
            })}
            </div>
          </ScrollArea>
        </div>

        {/* 3. 底部极简仪表盘快捷入口（aui Separator 发丝分隔替代 border-t） */}
        <div className="mt-2 px-1">
          <Separator className="mb-1" />
          <button
            type="button"
            onClick={() => {
              navigate('/app/projects/dashboard');
              setOpen(false);
            }}
            className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-xs text-content-text-muted hover:bg-accent hover:text-foreground transition-colors"
          >
            <span className="text-2xs">{t('flat.dockDashboard')}</span>
            <ArrowUpRight className="size-3.5 text-content-text-muted" />
          </button>
        </div>
      </Popover>
    </span>
  );
}
