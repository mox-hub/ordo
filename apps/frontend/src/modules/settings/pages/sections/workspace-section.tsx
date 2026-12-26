/**
 * 设置·「工作区」区块（CAP-A-26；2026-10-02 新增）。
 *
 * 承载「公开工作区名单」管理员开关：开启后，**未认证**的登录页可以拉到注册表里的
 * 工作区（仅 id + 名称）供用户在登录前选定目标工作区；关闭（默认）时登录页回落到
 * **本机最近使用过**的工作区 + 手动输入 id。
 *
 * 边界（与卡片同源，不可静默放宽）：
 *  - 仅放开「名称」这一层，库路径 `path` 永不暴露；
 *  - 每工作区一库的隔离与路由语义不变（P0-7 不松动）——这只是一个登录页的下拉数据源；
 *  - 写入走 PUT /workspaces/public-list（服务端 RolesGuard 限 admin/maintainer）。
 *
 * 读值复用公开端点（与登录页同一真相源）；非管理员据 useAuth().isAdmin 提前禁用控件。
 * 批 12 affectui 化：PageShell/SettingsHeader/SettingsFieldRow/ui-card 退役 →
 * 屏版式行卡自绘（行卡 = label 左 / control 右，settings-* 屏形态）。
 */
import { Building2, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { FavoriteToggle } from '@/shared/components/favorite-toggle';
import { Switch } from '@/components/aui/switch';
import { Spinner } from '@/components/aui/spinner';
import { useAuth } from '@/modules/auth/hooks/use-auth';
import { usePublicWorkspaceList } from '@/modules/workspace/hooks/use-public-workspace-list';
import { useSetPublicWorkspaceList } from '@/modules/workspace/hooks/use-public-workspace-setting';

export function WorkspaceSection() {
  const { t } = useTranslation();
  const { isAdmin } = useAuth();
  const { data, isLoading } = usePublicWorkspaceList();
  const setPublicList = useSetPublicWorkspaceList();

  const enabled = data?.enabled ?? false;
  const count = data?.workspaces.length ?? 0;

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-6 py-8">
      {/* 页头（screens 安静形态） */}
      <header className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-1 flex size-6 shrink-0 items-center justify-center rounded-md bg-accent-blue/10 text-accent-blue">
            <Building2 className="size-4" />
          </span>
          <div className="min-w-0">
            <h1 className="text-2xl font-medium leading-normal text-foreground">
              {t('settings.workspaceVisibility')}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {t('settings.workspaceVisibilityDesc')}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <FavoriteToggle label={t('settings.workspaceVisibility').trim()} />
        </div>
      </header>

      <section
        aria-label={t('settings.workspaceVisibilityPublicListTitle')}
        className="rounded-xl border border-border bg-card"
      >
        <div className="border-b border-border/60 px-5 py-4">
          <h2 className="text-sm font-medium text-foreground">
            {t('settings.workspaceVisibilityPublicListTitle')}
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {t('settings.workspaceVisibilityPublicListDesc')}
          </p>
        </div>
        <div className="space-y-4 px-5 py-4">
          {/* 开关行（label 左 / control 右） */}
          <div className="flex min-h-15 items-center justify-between gap-6">
            <div className="min-w-0">
              <p className="text-sm font-medium text-foreground">
                {t('settings.workspaceVisibilitySwitchLabel')}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {isLoading
                  ? t('settings.workspaceVisibilityLoading')
                  : enabled
                    ? t('settings.workspaceVisibilityOnHint', { count })
                    : t('settings.workspaceVisibilityOffHint')}
              </p>
            </div>
            {isLoading ? (
              <Spinner />
            ) : (
              <Switch
                checked={enabled}
                disabled={!isAdmin || setPublicList.isPending}
                onChange={(e) =>
                  setPublicList.mutate({ enabled: e.target.checked })
                }
                aria-label={t('settings.workspaceVisibilitySwitchLabel')}
              />
            )}
          </div>

          {!isAdmin && (
            <p className="text-xs text-muted-foreground">
              {t('settings.workspaceVisibilityAdminOnly')}
            </p>
          )}

          {/* 安全边界提示：把「放开的是什么、没放开什么」写在开关旁边，避免误读为全量暴露 */}
          <div className="flex items-start gap-2 rounded-lg bg-muted/50 p-3">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
            <p className="text-xs text-muted-foreground">
              {t('settings.workspaceVisibilitySecurityNote')}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

export default WorkspaceSection;
