import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Layers, Check, Plus, ArrowUpRight, LogOut, Settings, Database } from 'lucide-react';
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

/**
 * DockUserPopover - 为底部 Dock 定制的工作区与用户中枢（affectui 批 6 重皮，2026-12-26）
 * 精致紧凑的桌面级弹窗设计，去臃肿化，专注工作区切换与核心身份操作。
 * 叶子件 aui 化：Button（偏好设置/登出/新建钮，ghost icon 或 icon+文案）、Badge（工作区
 * 计数，替代自绘数字丸）、Separator（底部发丝分隔）、ScrollArea（工作区列表自绘细滚动条，
 * maxHeight 176px = 旧 max-h-44）；Popover 沿 aui（批前已是）。
 * 能力保留声明：头像沿用 MemberAvatar 而非 aui Avatar——哨兵头像协议（nice-avatar 星号前缀、
 * avvvatars 星号前缀两类哨兵串 + 确定性插画回落）是双表面规范能力，aui Avatar 仅认 URL，
 * 换用即丢能力（坏图/降级为字母）；触发钮与菜单行（工作区项/仪表盘入口）保留原生
 * row-button 形态（aui Button 的居中/label 省略/宽度动效与行式菜单语义不符）。菜单结构零变化。
 */
export function DockUserPopover() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { currentUser: storeUser } = useAppStore();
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
    <span className="inline-flex">
      <button
        type="button"
        aria-label="账号与工作区菜单"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={cn(
          'group flex items-center gap-2 py-1 pl-1 pr-2.5 rounded-full transition-all duration-normal',
          'hover:bg-accent/70 text-foreground active:scale-95',
          open && 'bg-accent/80 shadow-xs',
        )}
      >
        <div className="relative">
          <MemberAvatar
            member={selfMember}
            size="sm"
            showBadge={false}
            fallbackInitials={initialLetter}
          />
          {/* 在线指示绿点 */}
          <span
            className="absolute -bottom-0.5 -right-0.5 size-2 rounded-full bg-accent-green ring-2 ring-popover"
            aria-hidden="true"
          />
        </div>

        <div className="flex flex-col text-left">
          <span className="text-xs font-semibold text-foreground max-w-24 truncate leading-tight">
            {currentWorkspace?.name ?? '默认空间'}
          </span>
          <span className="text-3xs text-content-text-muted leading-tight">
            工作区路由
          </span>
        </div>
      </button>

      <Popover open={open} onClose={() => setOpen(false)} side="top" align="start" offset={14} width={288}>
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
              {isGlobalAdmin ? '全局管理员' : '协作者'} · 在线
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
              title="偏好设置"
              aria-label="偏好设置"
            />
            <Button
              variant="ghost"
              size="sm"
              icon={<LogOut className="size-3.5" />}
              onClick={() => {
                setOpen(false);
                logout();
              }}
              title="退出登录"
              aria-label="退出登录"
            />
          </div>
        </div>

        {/* 2. 工作区空间列表区 */}
        <div className="mt-2 px-1">
          <div className="flex items-center justify-between pb-1.5 pt-1 px-1">
            <span className="text-3xs font-semibold uppercase tracking-wider text-content-text-muted flex items-center gap-1.5">
              <Database className="size-3 text-accent-purple" />
              <span>工作区切换</span>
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
              新建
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
            <span className="text-2xs">进入项目仪表盘</span>
            <ArrowUpRight className="size-3.5 text-content-text-muted" />
          </button>
        </div>
      </Popover>
    </span>
  );
}
