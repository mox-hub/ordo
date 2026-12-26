/**
 * GithubIntegrationSection - 设置页「GitHub 集成」子页
 * @description 由 github 模块的 GithubIntegrationPage 迁移而来（原路由 /app/integrations/github，2026-08-19 迁入设置页）
 * - 列出 GitHub integration 配置
 * - 显示 PR 状态、设置连接
 * 批 12 affectui 化：PageShell/SettingsHeader/ui-card 退役，屏版式行卡自绘。
 */
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FavoriteToggle } from '@/shared/components/favorite-toggle';
import { useIntegrations } from '@/modules/integration/hooks/use-integrations';
import { GithubPanel } from '@/modules/github/components/github-panel';
import { GithubSetupCard } from '@/modules/github/components/github-setup-card';
import { GithubConfigForm } from '@/modules/github/components/github-config-form';
import { Github, AlertCircle } from 'lucide-react';
import { Badge } from '@/components/aui/badge';
import { Button } from '@/components/aui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/aui/o-table';

export function GithubIntegrationSection() {
  const { t } = useTranslation();
  const { data: integrationsResp } = useIntegrations();
  const integrations = integrationsResp?.data ?? [];
  const githubInts = integrations.filter((i) => i.provider === 'github');
  const firstId = githubInts[0]?.id;
  const [connectOpen, setConnectOpen] = useState(false);

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-6 py-8">
      {/* 页头（screens 安静形态） */}
      <header className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-1 flex size-6 shrink-0 items-center justify-center rounded-md bg-accent-purple/10 text-accent-purple">
            <Github className="size-4" />
          </span>
          <div className="min-w-0">
            <h1 className="text-2xl font-medium leading-normal text-foreground">
              {t('settings.integration.githubIntegration.title')}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {t('settings.integration.githubIntegration.desc')}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <FavoriteToggle label={t('settings.integration.githubIntegration.title').trim()} />
          <Button size="sm" onClick={() => setConnectOpen(true)}>
            <Github className="mr-1 h-3.5 w-3.5" />
            {t('settings.integration.githubIntegration.connect')}
          </Button>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 space-y-4">
          {githubInts.length === 0 ? (
            <section className="rounded-xl border border-border bg-card">
              <div className="flex items-start justify-between gap-4 px-5 py-4">
                <div className="flex min-w-0 items-center gap-2">
                  <AlertCircle className="size-4 shrink-0 text-accent-yellow" />
                  <h2 className="text-sm font-medium text-foreground">
                    {t('settings.integration.githubIntegration.emptyTitle')}
                  </h2>
                </div>
              </div>
              <div className="space-y-3 px-5 pb-5">
                <p className="text-xs text-muted-foreground">
                  {t('settings.integration.githubIntegration.emptyDesc')}
                </p>
                <Button size="sm" onClick={() => setConnectOpen(true)}>
                  <Github className="mr-1 h-3.5 w-3.5" />
                  {t('settings.integration.githubIntegration.emptyCta')}
                </Button>
              </div>
            </section>
          ) : (
            <>
              <GithubPanel integrationId={firstId} />
              <PrLifecycleExplainerCard />
            </>
          )}
        </div>
        <div className="space-y-4">
          {firstId && <GithubSetupCard integrationId={firstId} />}
        </div>
      </div>

      <GithubConfigForm
        open={connectOpen}
        onClose={() => setConnectOpen(false)}
      />
    </div>
  );
}

function PrLifecycleExplainerCard() {
  const { t } = useTranslation();
  return (
    <section className="rounded-xl border border-border bg-card">
      <div className="border-b border-border/60 px-5 py-4">
        <h2 className="text-sm font-medium text-foreground">
          {t('settings.integration.githubIntegration.prLifecycleTitle')}
        </h2>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {t('settings.integration.githubIntegration.prLifecycleDesc')}
        </p>
      </div>
      <div className="space-y-2 px-5 py-4 text-sm">
        <Table className="w-full text-xs">
          <TableHeader className="text-muted-foreground">
            <TableRow>
              <TableHead className="text-left py-1">{t('settings.integration.githubIntegration.colStatus')}</TableHead>
              <TableHead className="text-left py-1">{t('settings.integration.githubIntegration.colMeaning')}</TableHead>
              <TableHead className="text-left py-1">{t('settings.integration.githubIntegration.colTrustDelta')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell className="py-1">
                <Badge className="bg-accent-purple">merged</Badge>
              </TableCell>
              <TableCell className="py-1">{t('settings.integration.githubIntegration.meaningMerged')}</TableCell>
              <TableCell className="py-1 text-accent-green font-semibold">+8</TableCell>
            </TableRow>
            <TableRow>
              <TableCell className="py-1">
                <Badge tone="neutral">merged_with_comments</Badge>
              </TableCell>
              <TableCell className="py-1">{t('settings.integration.githubIntegration.meaningMergedComments')}</TableCell>
              <TableCell className="py-1 text-accent-green">+4</TableCell>
            </TableRow>
            <TableRow>
              <TableCell className="py-1">
                <Badge tone="danger">changes_requested</Badge>
              </TableCell>
              <TableCell className="py-1">{t('settings.integration.githubIntegration.meaningChangesRequested')}</TableCell>
              <TableCell className="py-1 text-destructive">−4</TableCell>
            </TableRow>
            <TableRow>
              <TableCell className="py-1">
                <Badge tone="danger">closed</Badge>
              </TableCell>
              <TableCell className="py-1">{t('settings.integration.githubIntegration.meaningClosed')}</TableCell>
              <TableCell className="py-1 text-destructive">−2</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>
    </section>
  );
}
