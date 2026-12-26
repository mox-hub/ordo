import { useState } from 'react';
import { Button } from '@/components/aui/button';
import { TextField as Input } from '@/components/aui/text-field';
import { FavoriteToggle } from '@/shared/components/favorite-toggle';
import { Spinner } from '@/components/aui/spinner';
import { useUpdateShortIdPrefix, useShortIdPrefix } from '@/modules/config/hooks/use-global-config';
import { useBackfillShortIds, useShortIdStats } from '@/modules/issue/hooks/use-project-tasks';
import { Hash, RefreshCw, CheckCircle, AlertCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from '@/components/aui/toaster';
import { cn } from '@/lib/utils';

/** Short ID 设置子页：ID 统计与回填 + 前缀配置
 *  批 12 affectui 化：PageShell/SettingsHeader/ui-card 退役，屏版式行卡自绘。 */
export function ShortIdSettingsSection() {
  const { t } = useTranslation();

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-6 py-8">
      {/* 页头（screens 安静形态） */}
      <header className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-1 flex size-6 shrink-0 items-center justify-center rounded-md bg-accent-blue/10 text-accent-blue">
            <Hash className="size-4" />
          </span>
          <div className="min-w-0">
            <h1 className="text-2xl font-medium leading-normal text-foreground">
              {t('settings.shortId')}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">{t('settings.shortIdDesc')}</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <FavoriteToggle label={t('settings.shortId').trim()} />
        </div>
      </header>
      <ShortIdSettingsCard />
    </div>
  );
}

// Short ID 设置卡片
function ShortIdSettingsCard() {
  const { t } = useTranslation();
  const { data: prefix, isLoading: prefixLoading } = useShortIdPrefix();
  const updatePrefix = useUpdateShortIdPrefix();
  const { data: stats, isLoading: statsLoading, refetch: refetchStats } = useShortIdStats();
  const backfillMutation = useBackfillShortIds();
  const [inputValue, setInputValue] = useState('');
  const [error, setError] = useState('');

  // prefix 就绪后填充输入框（渲染期间调整，避免 effect 内同步 setState）
  const [prevPrefix, setPrevPrefix] = useState(prefix);
  if (prevPrefix !== prefix && prefix) {
    setPrevPrefix(prefix);
    setInputValue(prefix);
  }

  const validatePrefix = (value: string): boolean => {
    if (!/^[A-Z]{2,4}$/.test(value)) {
      setError(t('settings.shortIdPrefixInvalid'));
      return false;
    }
    setError('');
    return true;
  };

  const handleSave = async () => {
    if (!validatePrefix(inputValue)) return;

    try {
      await updatePrefix.mutateAsync(inputValue);
      toast.success(t('settings.shortIdPrefixUpdated'));
    } catch {
      toast.error(t('settings.updateFailed'));
    }
  };

  const handleBackfill = async () => {
    try {
      await backfillMutation.mutateAsync();
      refetchStats();
    } catch {
      // Error handled in hook
    }
  };

  return (
    <div className="space-y-6">
      {/* 统计卡片 */}
      <section aria-label={t('settings.shortIdStatsTitle')} className="rounded-xl border border-border bg-card">
        <div className="flex items-start justify-between gap-4 border-b border-border/60 px-5 py-4">
          <div className="flex min-w-0 items-center gap-2">
            <Hash className="size-4 shrink-0 text-accent-blue" />
            <h2 className="text-sm font-medium text-foreground">{t('settings.shortIdStatsTitle')}</h2>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => refetchStats()}
            disabled={statsLoading}
          >
            {statsLoading ? <Spinner className="size-3.5 text-inherit" /> : <RefreshCw size={14} />}
          </Button>
        </div>
        <div className="px-5 py-4">
          <p className="mb-3 text-xs text-muted-foreground">{t('settings.shortIdStatsDesc')}</p>
          {statsLoading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Spinner className="size-3.5" />
              {t('common.loading')}
            </div>
          ) : stats ? (
            <div className="grid grid-cols-3 gap-4">
              <div className="rounded-lg border border-border bg-muted/30 p-4 text-center">
                <p className="text-2xl font-semibold text-foreground">{stats.total}</p>
                <p className="text-xs text-muted-foreground">{t('settings.shortIdStatTotal')}</p>
              </div>
              <div className="rounded-lg border border-accent-green/30 bg-accent-green/5 p-4 text-center">
                <div className="flex items-center justify-center gap-1">
                  <CheckCircle size={16} className="text-accent-green" />
                  <p className="text-2xl font-semibold text-accent-green">{stats.withShortId}</p>
                </div>
                <p className="text-xs text-muted-foreground">{t('settings.shortIdStatWith')}</p>
              </div>
              <div className="rounded-lg border border-accent-yellow/30 bg-accent-yellow/5 p-4 text-center">
                <div className="flex items-center justify-center gap-1">
                  <AlertCircle size={16} className="text-accent-yellow" />
                  <p className="text-2xl font-semibold text-accent-yellow">{stats.withoutShortId}</p>
                </div>
                <p className="text-xs text-muted-foreground">{t('settings.shortIdStatWithout')}</p>
              </div>
            </div>
          ) : (
            <div className="text-sm text-muted-foreground">{t('settings.shortIdStatsError')}</div>
          )}

          {/* Backfill 按钮 */}
          {stats && stats.withoutShortId > 0 && (
            <div className="mt-4 flex items-center justify-between rounded-lg border border-border bg-muted/20 p-4">
              <div>
                <p className="text-sm font-medium">{t('settings.shortIdBackfill')}</p>
                <p className="text-xs text-muted-foreground">
                  {t('settings.shortIdBackfillDesc', { count: stats.withoutShortId })}
                </p>
              </div>
              <Button
                size="sm"
                onClick={handleBackfill}
                disabled={backfillMutation.isPending}
                className="gap-1.5"
              >
                {backfillMutation.isPending ? (
                  <>
                    <Spinner className="size-3.5 text-inherit" />
                    {t('settings.backfillRunning')}
                  </>
                ) : (
                  <>
                    <RefreshCw size={14} />
                    {t('settings.backfillNow')}
                  </>
                )}
              </Button>
            </div>
          )}

          {stats && stats.withoutShortId === 0 && (
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-accent-green/30 bg-accent-green/5 p-4">
              <CheckCircle size={16} className="text-accent-green" />
              <p className="text-sm text-accent-green">{t('settings.shortIdAllDone')}</p>
            </div>
          )}
        </div>
      </section>

      {/* 前缀设置卡片 */}
      <section aria-label={t('settings.shortIdPrefixTitle')} className="rounded-xl border border-border bg-card">
        <div className="border-b border-border/60 px-5 py-4">
          <div className="flex items-center gap-2">
            <Hash className="size-4 shrink-0 text-accent-blue" />
            <h2 className="text-sm font-medium text-foreground">{t('settings.shortIdPrefixTitle')}</h2>
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">{t('settings.shortIdPrefixDesc')}</p>
        </div>
        <div className="space-y-4 px-5 py-4">
          {prefixLoading ? (
            <div className="text-sm text-muted-foreground">{t('common.loading')}</div>
          ) : (
            <>
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">{t('settings.shortIdPrefixLabel')}</label>
                <div className="flex gap-2">
                  <Input
                    value={inputValue}
                    onChange={(e) => {
                      setInputValue(e.target.value.toUpperCase());
                      setError('');
                    }}
                    placeholder={t('settings.shortIdPlaceholder')}
                    maxLength={4}
                    className={cn('w-32 font-mono', error && 'border-destructive')}
                  />
                  <Button
                    onClick={handleSave}
                    disabled={updatePrefix.isPending || !inputValue}
                  >
                    {updatePrefix.isPending ? t('settings.saving') : t('common.save')}
                  </Button>
                </div>
                {error && <p className="text-xs text-destructive">{error}</p>}
                <p className="text-xs text-muted-foreground">
                  {t('settings.shortIdHint')}
                </p>
              </div>

              {/* 预览（两段式：前缀-全局递增序号） */}
              <div className="rounded-lg border border-border bg-muted/30 p-4">
                <p className="mb-2 text-xs font-medium text-muted-foreground">{t('settings.preview')}</p>
                <div className="font-mono text-sm">
                  <span className="text-muted-foreground">{inputValue || '???'}</span>
                  <span className="text-muted-foreground">-</span>
                  <span className="text-accent-blue">1</span>
                  <span className="text-muted-foreground">、</span>
                  <span className="text-muted-foreground">{inputValue || '???'}</span>
                  <span className="text-muted-foreground">-</span>
                  <span className="text-accent-blue">2</span>
                  <span className="text-muted-foreground">、</span>
                  <span className="text-muted-foreground">{inputValue || '???'}</span>
                  <span className="text-muted-foreground">-</span>
                  <span className="text-accent-blue">139</span>
                </div>
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
