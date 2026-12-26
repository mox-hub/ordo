import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/aui/button';
import { TextField as Input } from '@/components/aui/text-field';
import { Checkbox } from '@/components/aui/checkbox';
import { Select } from '@/components/aui/select';
import { FavoriteToggle } from '@/shared/components/favorite-toggle';
import { Spinner } from '@/components/aui/spinner';
import { OPathInput } from '@/components/aui/o-path-input';
import { useGlobalConfig, useUpdateGlobalConfig } from '@/modules/config/hooks/use-global-config';
import { useGitToolStatus, useSetGitPath } from '@/modules/git/hooks/use-git-tool';
import { GitBranch, RefreshCw, CheckCircle2, XCircle, Settings2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from '@/components/aui/toaster';

// 表单类型定义
type GitConfigForm = {
  defaultProvider: string;
  defaultBranch: string;
  userName: string;
  userEmail: string;
  sshKeyPath: string;
  autoSync: boolean;
  diffShowWhitespace: boolean;
};

const defaultGitConfig: GitConfigForm = {
  defaultProvider: 'github',
  defaultBranch: 'main',
  userName: '',
  userEmail: '',
  sshKeyPath: '',
  autoSync: true,
  diffShowWhitespace: false,
};

// Git 工具状态卡片
function GitToolStatusCard() {
  const { t } = useTranslation();
  const { data: gitStatus, isLoading, refetch } = useGitToolStatus();
  const setGitPath = useSetGitPath();
  const [gitPathInput, setGitPathInput] = useState('');
  const [testing, setTesting] = useState(false);

  // gitStatus.path 就绪后填充输入框（渲染期间调整，避免 effect 内同步 setState）
  const [prevGitStatus, setPrevGitStatus] = useState(gitStatus);
  if (prevGitStatus !== gitStatus && gitStatus?.path) {
    setPrevGitStatus(gitStatus);
    setGitPathInput(gitStatus.path);
  }

  const handleTestGit = async () => {
    setTesting(true);
    await refetch();
    setTesting(false);
  };

  const handleSaveGitPath = async () => {
    if (!gitPathInput.trim()) {
      toast.error(t('settings.gitPathInvalid'));
      return;
    }
    try {
      await setGitPath.mutateAsync(gitPathInput.trim());
      toast.success(t('settings.gitPathSaved'));
      await refetch();
    } catch {
      toast.error(t('settings.gitPathSaveFailed'));
    }
  };

  return (
    <section aria-label={t('settings.gitToolStatus')} className="rounded-xl border border-border bg-card">
      <div className="flex items-start justify-between gap-4 border-b border-border/60 px-5 py-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <GitBranch className="size-4 shrink-0 text-accent-blue" />
            <h2 className="text-sm font-medium text-foreground">{t('settings.gitToolStatus')}</h2>
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">{t('settings.gitToolStatusDesc')}</p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={handleTestGit}
          disabled={testing || isLoading}
          className="gap-1.5"
        >
          {testing ? <Spinner className="size-3.5 text-inherit" /> : <RefreshCw size={14} />}
          {testing ? t('settings.gitTesting') : t('settings.gitTest')}
        </Button>
      </div>
      <div className="space-y-4 px-5 py-4">
        {isLoading ? (
          <div className="flex items-center gap-2 text-muted-foreground">
            <Spinner size={14} />
            <span>{t('settings.gitChecking')}</span>
          </div>
        ) : gitStatus?.available ? (
          <div className="rounded-lg border border-accent-green/30 bg-accent-green/5 p-4">
            <div className="flex items-center gap-2 text-accent-green">
              <CheckCircle2 size={16} />
              <span className="font-medium">{t('settings.gitAvailable')}</span>
            </div>
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">{t('settings.gitVersion')}</p>
                <p className="font-mono text-sm">{gitStatus.version || t('settings.gitUnknown')}</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">{t('settings.gitPath')}</p>
                <p className="truncate font-mono text-sm" title={gitStatus.path}>
                  {gitStatus.path || t('settings.gitInPath')}
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-lg border border-accent-red/30 bg-accent-red/5 p-4">
            <div className="flex items-center gap-2 text-accent-red">
              <XCircle size={16} />
              <span className="font-medium">{t('settings.gitUnavailable')}</span>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              {gitStatus?.error || t('settings.gitNotFound')}
            </p>
            {gitStatus?.suggestion && (
              <p className="mt-1 text-xs text-muted-foreground">{gitStatus.suggestion}</p>
            )}
          </div>
        )}

        {/* Git 路径配置（CAP-A-28：kind=file 系统选择器；验证走 Save→check 链，无目录域端点故无验证/创建钮） */}
        <div className="space-y-3 pt-2">
          <p className="text-sm font-medium text-foreground">{t('settings.gitPathInput')}</p>
          <OPathInput
            kind="file"
            value={gitPathInput}
            onChange={setGitPathInput}
            placeholder={t('settings.gitPathPlaceholder')}
            inputClassName="font-mono text-sm"
            pickerTitle={t('settings.gitPathPickerTitle')}
            pickerFilters={
              /Win/i.test(navigator.userAgent)
                ? [{ name: 'git.exe', extensions: ['exe'] }]
                : undefined
            }
          />
          <div className="flex gap-2">
            <Button
              onClick={handleSaveGitPath}
              disabled={setGitPath.isPending}
            >
              {setGitPath.isPending ? (
                <Spinner className="size-3.5 text-inherit" />
              ) : (
                t('settings.gitPathSave')
              )}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            {t('settings.gitPathDesc')}
          </p>

          {/* 常用路径快捷选择 */}
          <div className="rounded-lg border border-dashed border-border p-3">
            <p className="text-xs font-medium text-muted-foreground">{t('settings.gitQuickSelect')}</p>
            <div className="mt-2 space-y-1">
              {[
                { label: t('settings.gitPathSystem'), value: 'git' },
                { label: 'C:\\Program Files\\Git\\bin\\git.exe', value: 'C:\\Program Files\\Git\\bin\\git.exe' },
                { label: 'C:\\Program Files (x86)\\Git\\bin\\git.exe', value: 'C:\\Program Files (x86)\\Git\\bin\\git.exe' },
              ].map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setGitPathInput(option.value)}
                  className="block w-full rounded-md px-2 py-1 text-left font-mono text-xs hover:bg-muted/50"
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Git 设置子页：工具状态 + git 配置表单（脏状态底部保存区承担保存动作）
 *  批 12 affectui 化：ui/form 复合件（Form/FormField/FormItem/FormLabel）退役 →
 *  RHF 实例零变化，字段改原生 label + register/watch 直绘（批 7 create-release-dialog 先例）；
 *  StickySaveBar → 屏版自带底部保存区（dirty 时出现，交互等价）。 */
export function GitSettingsSection() {
  const { t } = useTranslation();
  const { data: config = {}, isLoading } = useGlobalConfig();
  const updateConfig = useUpdateGlobalConfig();
  const [isSaving, setIsSaving] = useState(false);

  const gitForm = useForm<GitConfigForm>({
    defaultValues: defaultGitConfig,
  });
  const {
    formState: { isDirty },
  } = gitForm;

  // 服务器 config → 表单值映射（effect 回填与「放弃」共用，保证回落到已保存值）
  const toFormValues = (c: typeof config): GitConfigForm => ({
    defaultProvider: (c['git.defaultProvider'] as GitConfigForm['defaultProvider']) || 'github',
    defaultBranch: c['git.defaultBranch'] || 'main',
    userName: c['git.user.name'] || '',
    userEmail: c['git.user.email'] || '',
    sshKeyPath: c['git.sshKeyPath'] || '',
    autoSync: c['git.autoSync'] ?? true,
    diffShowWhitespace: c['git.diff.showWhitespace'] ?? false,
  });

  useEffect(() => {
    if (!isLoading && Object.keys(config).length > 0) {
      gitForm.reset(toFormValues(config));
    }
  }, [config, gitForm, isLoading]);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const gitValues = gitForm.getValues();
      await updateConfig.mutateAsync({
        'git.defaultProvider': gitValues.defaultProvider,
        'git.defaultBranch': gitValues.defaultBranch,
        'git.user.name': gitValues.userName,
        'git.user.email': gitValues.userEmail,
        'git.sshKeyPath': gitValues.sshKeyPath,
        'git.autoSync': gitValues.autoSync,
        'git.diff.showWhitespace': gitValues.diffShowWhitespace,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const checkboxLabelClassName = 'flex items-center gap-2 text-sm text-muted-foreground';

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-6 py-8">
      {/* 页头（screens 安静形态） */}
      <header className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-1 flex size-6 shrink-0 items-center justify-center rounded-md bg-accent-blue/10 text-accent-blue">
            <GitBranch className="size-4" />
          </span>
          <div className="min-w-0">
            <h1 className="text-2xl font-medium leading-normal text-foreground">
              {t('settings.git')}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">{t('settings.gitPageDesc')}</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <FavoriteToggle label={t('settings.git').trim()} />
        </div>
      </header>

      {/* Git 工具状态卡片 */}
      <GitToolStatusCard />

      {/* Git 配置卡片（原生 label + register/watch 直绘，RHF 受控流零变化） */}
      <section
        aria-label={t('settings.gitTitle')}
        className="rounded-xl border border-border bg-card"
        data-ai-component="settings.global-settings.git-card"
      >
        <div className="border-b border-border/60 px-5 py-4">
          <div className="flex items-center gap-2">
            <Settings2 className="size-4 shrink-0 text-accent-blue" />
            <h2 className="text-sm font-medium text-foreground">{t('settings.gitTitle')}</h2>
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">{t('settings.gitDesc')}</p>
        </div>
        <div className="grid gap-4 px-5 py-4 md:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-muted-foreground" htmlFor="defaultProvider">
              {t('settings.gitProvider')}
            </label>
            <Select
              value={gitForm.watch('defaultProvider')}
              onChange={(v) => gitForm.setValue('defaultProvider', v, { shouldDirty: true })}
              options={[
                { value: 'github', label: 'GitHub' },
                { value: 'gitlab', label: 'GitLab' },
                { value: 'gitea', label: 'Gitea' },
                { value: 'local', label: t('settings.gitProviderLocal') },
              ]}
            />
            <p className="text-xs text-muted-foreground">{t('settings.gitProviderDesc')}</p>
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-muted-foreground" htmlFor="defaultBranch">
              {t('settings.gitDefaultBranch')}
            </label>
            <Input
              id="defaultBranch"
              {...gitForm.register('defaultBranch')}
            />
            <p className="text-xs text-muted-foreground">{t('settings.gitDefaultBranchDesc')}</p>
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-muted-foreground" htmlFor="gitUserName">
              {t('settings.gitUserName')}
            </label>
            <Input
              id="gitUserName"
              {...gitForm.register('userName')}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-muted-foreground" htmlFor="gitUserEmail">
              {t('settings.gitUserEmail')}
            </label>
            <Input
              id="gitUserEmail"
              type="email"
              {...gitForm.register('userEmail')}
            />
          </div>
          <div className="flex flex-col gap-1.5 md:col-span-2">
            <label className="text-xs font-medium text-muted-foreground" htmlFor="sshKeyPath">
              {t('settings.gitSshKey')}
            </label>
            <Input
              id="sshKeyPath"
              {...gitForm.register('sshKeyPath')}
            />
          </div>
          <Checkbox
            checked={gitForm.watch('autoSync')}
            onChange={(event) => gitForm.setValue('autoSync', event.target.checked, { shouldDirty: true })}
            label={t('settings.gitAutoSync')}
            className={checkboxLabelClassName}
          />
          <Checkbox
            checked={gitForm.watch('diffShowWhitespace')}
            onChange={(event) => gitForm.setValue('diffShowWhitespace', event.target.checked, { shouldDirty: true })}
            label={t('settings.gitShowWhitespace')}
            className={checkboxLabelClassName}
          />
        </div>
      </section>

      {/* 脏状态底部保存区（屏版式自带；语义组件批二的 StickySaveBar 交互等价替代） */}
      {isDirty && (
        <div className="sticky bottom-0 flex items-center justify-between gap-3 rounded-xl border border-border bg-background px-5 py-3">
          <p className="text-xs text-muted-foreground">{t('settings.unsavedChanges')}</p>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => gitForm.reset(toFormValues(config))}
            >
              {t('settings.discardChanges')}
            </Button>
            <Button size="sm" onClick={() => void handleSave()} disabled={isSaving}>
              {isSaving ? t('common.saving') : t('common.save')}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
