/**
 * @file 设置页 · 访问 Token（PAT）管理区块
 * @description 创建（明文一次性展示+复制）、列表（前缀/状态/最近使用）、吊销。
 *              Token 供 AI/外部工具免登录调用 API：ordo login --token <token>。
 * 批 12 affectui 化：PageShell/SettingsHeader/SectionCard/ui-card/DataTableShell/
 * AsyncState/StatusPill/ui-label/HeaderActionButton 退役 → 屏版式行卡 + Badge +
 * aui 表格自绘壳（data-ai-page 保留 settings.tokens）。
 */
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { KeyRound, Plus, Copy, Check, Trash2, Terminal } from 'lucide-react';
import { api } from '@/infrastructure/api-client';
import { FavoriteToggle } from '@/shared/components/favorite-toggle';
import { Button } from '@/components/aui/button';
import { Dialog } from '@/components/aui/dialog';
import { TextField as Input } from '@/components/aui/text-field';
import { Select } from '@/components/aui/select';
import { Alert } from '@/components/aui/o-alert';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/aui/o-table';
import { Badge } from '@/components/aui/badge';
import { Skeleton } from '@/components/aui/skeleton';
import { EmptyState } from '@/shared/components/empty-state';
import { Spinner } from '@/components/aui/spinner';
import { toast } from '@/components/aui/toaster';
import { useConfirm } from '@/shared/confirm/use-confirm';
import { useCopyToClipboard } from '@/hooks/use-copy-to-clipboard';
import { formatDateTime } from '@/shared/lib/date-format';

interface AccessTokenItem {
  id: string;
  name: string;
  tokenPrefix: string;
  expiresAt: string | null;
  lastUsedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

const EXPIRY_OPTIONS = [
  { value: '0', days: 0 },
  { value: '30', days: 30 },
  { value: '90', days: 90 },
  { value: '365', days: 365 },
] as const;

export function AccessTokensSettingsSection() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const confirmAction = useConfirm();
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [expiry, setExpiry] = useState('0');
  const [createdToken, setCreatedToken] = useState<string | null>(null);
  const { copyToClipboard, isCopied } = useCopyToClipboard({
    onCopy: () => toast(t('settings.tokenCopied')),
  });

  const tokens = useQuery({
    queryKey: ['accessTokens'],
    queryFn: async (): Promise<AccessTokenItem[]> => api.get('/auth/tokens'),
  });

  const createToken = useMutation({
    mutationFn: async () =>
      api.post<{ token: string }>('/auth/tokens', {
        name: name.trim(),
        ...(Number(expiry) > 0
          ? { expiresInDays: Number(expiry) }
          : {}),
      }),
    onSuccess: (data) => {
      setCreatedToken(data.token);
      setCreateOpen(false);
      setName('');
      queryClient.invalidateQueries({ queryKey: ['accessTokens'] });
    },
    onError: () => toast.error(t('settings.tokenCreateFailed')),
  });

  const revokeToken = useMutation({
    mutationFn: async (id: string) => api.delete(`/auth/tokens/${id}`),
    onSuccess: () => {
      toast(t('settings.tokenRevoked'));
      queryClient.invalidateQueries({ queryKey: ['accessTokens'] });
    },
    onError: () => toast.error(t('settings.tokenRevokeFailed')),
  });

  const handleRevoke = async (item: AccessTokenItem) => {
    const ok = await confirmAction({
      title: t('settings.tokenRevokeTitle'),
      description: t('settings.tokenRevokeDesc', { name: item.name }),
      confirmText: t('common.confirm'),
      cancelText: t('common.cancel'),
      variant: 'destructive',
    });
    if (ok) revokeToken.mutate(item.id);
  };

  // 过期判定需要当前时间：以挂载时刻为快照（无 SSR，一次定格即可保持渲染纯度）
  const [nowMs] = useState(() => Date.now());

  const tokenStatus = (item: AccessTokenItem) => {
    if (item.revokedAt) return { tone: 'neutral' as const, label: t('settings.tokenStatusRevoked') };
    if (item.expiresAt && Date.parse(item.expiresAt) < nowMs) {
      return { tone: 'danger' as const, label: t('settings.tokenStatusExpired') };
    }
    return { tone: 'success' as const, label: t('settings.tokenStatusActive') };
  };

  return (
    <div
      className="mx-auto w-full max-w-3xl space-y-6 px-6 py-8"
      data-ai-page="settings.tokens"
      data-ai-component="settings.tokens.shell"
      data-ai-role="page"
    >
      {/* 页头（screens 安静形态）：标题 + 副题 + 收藏 + 创建入口 */}
      <header className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-1 flex size-6 shrink-0 items-center justify-center rounded-md bg-accent-yellow/10 text-accent-yellow">
            <KeyRound className="size-4" />
          </span>
          <div className="min-w-0">
            <h1 className="text-2xl font-medium leading-normal text-foreground">
              {t('settings.tokensTitle')}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">{t('settings.tokensDesc')}</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <FavoriteToggle label={t('settings.tokensTitle').trim()} />
          <Button
            size="sm"
            icon={<Plus className="size-3.5" />}
            onClick={() => {
              setName('');
              setExpiry('0');
              setCreateOpen(true);
            }}
          >
            {t('settings.tokenCreate')}
          </Button>
        </div>
      </header>

      {/* Token 列表卡 */}
      <section aria-label={t('settings.tokensListTitle')} className="rounded-xl border border-border bg-card">
        <div className="border-b border-border/60 px-5 py-4">
          <div className="flex items-center gap-2">
            <KeyRound className="size-4 shrink-0 text-accent-yellow" />
            <h2 className="text-sm font-medium text-foreground">{t('settings.tokensListTitle')}</h2>
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">{t('settings.tokensListDesc')}</p>
        </div>
        <div className="px-5 py-4">
          {tokens.isLoading ? (
            <div className="space-y-3">
              <div className="flex gap-3 px-1">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} height={16} className="flex-1" />
                ))}
              </div>
              {Array.from({ length: 3 }).map((_, i) => (
                <div
                  key={i}
                  className="flex gap-3 items-center p-3 rounded-lg border border-border"
                >
                  {Array.from({ length: 5 }).map((_, j) => (
                    <Skeleton key={j} height={16} className="flex-1" />
                  ))}
                </div>
              ))}
            </div>
          ) : (tokens.data?.length ?? 0) === 0 ? (
            <EmptyState
              variant="card"
              title={t('settings.tokenEmptyTitle')}
              description={t('settings.tokenEmptyDesc')}
            />
          ) : (
            <div className="overflow-hidden rounded-lg border border-border bg-background">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('settings.tokenColName')}</TableHead>
                    <TableHead>{t('settings.tokenColPrefix')}</TableHead>
                    <TableHead>{t('settings.tokenColStatus')}</TableHead>
                    <TableHead>{t('settings.tokenColLastUsed')}</TableHead>
                    <TableHead>{t('settings.tokenColCreatedAt')}</TableHead>
                    <TableHead>{t('settings.tokenColActions')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(tokens.data ?? []).map((item) => {
                    const status = tokenStatus(item);
                    return (
                      <TableRow key={item.id}>
                        <TableCell>{item.name}</TableCell>
                        <TableCell className="font-mono">
                          {item.tokenPrefix}…
                        </TableCell>
                        <TableCell>
                          <Badge tone={status.tone}>{status.label}</Badge>
                        </TableCell>
                        <TableCell>{formatDateTime(item.lastUsedAt)}</TableCell>
                        <TableCell>{formatDateTime(item.createdAt)}</TableCell>
                        <TableCell>
                          {!item.revokedAt && (
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={revokeToken.isPending}
                              onClick={() => void handleRevoke(item)}
                            >
                              <Trash2 />
                              {t('settings.tokenRevoke')}
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      </section>

      {/* CLI 用法卡 */}
      <section aria-label={t('settings.tokenCliTitle')} className="rounded-xl border border-border bg-card">
        <div className="border-b border-border/60 px-5 py-4">
          <div className="flex items-center gap-2">
            <Terminal className="size-4 shrink-0 text-accent-yellow" />
            <h2 className="text-sm font-medium text-foreground">{t('settings.tokenCliTitle')}</h2>
          </div>
        </div>
        <div className="space-y-3 px-5 py-4">
          <Alert>{t('settings.tokenUsageTip')}</Alert>
          <div className="space-y-1.5 rounded-lg border border-border bg-muted/30 p-3 font-mono text-xs">
            <div>ordo login --token &lt;{t('settings.runtimeGuideToken')}&gt;</div>
            <div>ordo config set accessToken &lt;{t('settings.runtimeGuideToken')}&gt;</div>
          </div>
        </div>
      </section>

      <Dialog
        open={createOpen}
        onOpenChange={(open) => {
          setCreateOpen(open);
          if (!open) setCreatedToken(null);
        }}
        title={t('settings.tokenCreate')}
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              disabled={!name.trim() || createToken.isPending}
              onClick={() => createToken.mutate()}
            >
              {createToken.isPending ? (
                <Spinner className="size-3.5 text-inherit" />
              ) : null}
              {t('settings.tokenCreateSubmit')}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground" htmlFor="token-name">
              {t('settings.tokenNameLabel')}
            </label>
            <Input
              id="token-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('settings.tokenNamePlaceholder')}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground" htmlFor="token-expiry">
              {t('settings.tokenExpiryLabel')}
            </label>
            <Select
              id="token-expiry"
              value={expiry}
              onChange={(v) => setExpiry(v)}
              options={EXPIRY_OPTIONS.map((option) => ({
                value: option.value,
                label: option.days === 0
                  ? t('settings.tokenExpiryNever')
                  : t('settings.tokenExpiryDays', { days: option.days }),
              }))}
            />
          </div>
        </div>
      </Dialog>

      <Dialog
        open={Boolean(createdToken)}
        onOpenChange={(open) => {
          if (!open) setCreatedToken(null);
        }}
        title={t('settings.tokenCreatedTitle')}
        footer={
          <div className="flex justify-end">
            <Button onClick={() => setCreatedToken(null)}>
              {t('common.confirm')}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Alert variant="destructive">{t('settings.tokenCreatedWarn')}</Alert>
          <div className="flex items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded-sm bg-content-bg-secondary px-2 py-1.5 font-mono text-xs">
              {createdToken}
            </code>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => copyToClipboard(createdToken ?? '')}
            >
              {isCopied ? <Check /> : <Copy />}
              {isCopied ? t('settings.tokenCopied') : t('settings.tokenCopy')}
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
