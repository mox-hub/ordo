import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FolderOpen, Save, RefreshCw, FileText, AlertCircle } from 'lucide-react';
import { Button } from '@/components/aui/button';
import { TextField as Input } from '@/components/aui/text-field';
import { Checkbox } from '@/components/aui/checkbox';
import { Spinner } from '@/components/aui/spinner';
import { toast } from '@/components/aui/toaster';
import {
  useStorageConfig,
  useUpdateStorageConfig,
  useStorageFiles,
  useDetectDefaultStoragePath,
} from '@/modules/settings/hooks/use-storage-config';
import { cn } from '@/lib/utils';

export function StorageSettings() {
  const { t } = useTranslation();
  const { data: config, isLoading } = useStorageConfig();
  const updateConfig = useUpdateStorageConfig();
  const detectDefault = useDetectDefaultStoragePath();
  const { data: files, refetch: refetchFiles, isFetching: filesFetching } = useStorageFiles();

  const [basePath, setBasePath] = useState('');
  const [autoSync, setAutoSync] = useState(false);
  const [syncOnUpdate, setSyncOnUpdate] = useState(true);
  const [defaultSubfolder, setDefaultSubfolder] = useState('');
  const [fileExtension, setFileExtension] = useState<'md' | 'mdx'>('md');

  // config 加载完成后填充表单（渲染期间调整，避免 effect 内同步 setState）
  const [prevConfig, setPrevConfig] = useState(config);
  if (prevConfig !== config && config) {
    setPrevConfig(config);
    setBasePath(config.basePath);
    setAutoSync(config.autoSync);
    setSyncOnUpdate(config.syncOnUpdate);
    setDefaultSubfolder(config.defaultSubfolder);
    setFileExtension(config.fileExtension);
  }

  const handleSave = async () => {
    if (!basePath.trim()) {
      toast.error(t('settings.storagePathEmpty'));
      return;
    }
    try {
      await updateConfig.mutateAsync({
        basePath: basePath.trim(),
        autoSync,
        syncOnUpdate,
        defaultSubfolder: defaultSubfolder.trim(),
        fileExtension,
      });
    } catch {
      // toast handled in hook
    }
  };

  const handleDetectDefault = async () => {
    try {
      const result = await detectDefault.refetch();
      if (result.data?.path) {
        setBasePath(result.data.path);
        toast.success(t('settings.defaultPathDetected'));
      }
    } catch {
      toast.error(t('settings.defaultPathDetectFailed'));
    }
  };

  const handleListFiles = () => {
    refetchFiles();
  };

  if (isLoading) {
    return (
      <section className="flex items-center gap-2 rounded-xl border border-border bg-card p-6 text-muted-foreground">
        <Spinner size={14} />
        {t('settings.storageLoading')}
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <section aria-label={t('settings.storageTitle')} className="rounded-xl border border-border bg-card">
        <div className="border-b border-border/60 px-5 py-4">
          <div className="flex items-center gap-2">
            <FolderOpen size={16} className="text-accent-yellow" />
            <h2 className="text-sm font-medium text-foreground">{t('settings.storageTitle')}</h2>
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {t('settings.storageDesc')}
          </p>
        </div>
        <div className="space-y-5 px-5 py-4">
          {/* 存储路径 */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-foreground">{t('settings.storagePathLabel')}</label>
            <div className="flex gap-2">
              <Input
                value={basePath}
                onChange={(e) => setBasePath(e.target.value)}
                placeholder={t('settings.storagePathPlaceholder')}
                className="font-mono text-sm"
              />
              <Button
                variant="secondary"
                onClick={handleDetectDefault}
                className="shrink-0"
                disabled={detectDefault.isFetching}
              >
                {detectDefault.isFetching ? (
                  <Spinner className="text-inherit" />
                ) : (
                  t('settings.detectDefault')
                )}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              <>{t('settings.storagePathFormatPrefix')}<code className="rounded-sm bg-muted px-1.5 py-0.5">{`<id>_<slug>.{fileExtension}`}</code>{t('settings.storagePathFormatSuffix')}</>
            </p>
          </div>

          {/* 子目录 */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-foreground">{t('settings.storageSubfolderLabel')}</label>
            <Input
              value={defaultSubfolder}
              onChange={(e) => setDefaultSubfolder(e.target.value)}
              placeholder={t('settings.storageSubfolderPlaceholder')}
              className="font-mono text-sm"
            />
          </div>

          {/* 文件格式 */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-foreground">{t('settings.storageFileFormatLabel')}</label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setFileExtension('md')}
                className={cn(
                  'flex items-center gap-2 rounded-md border px-3 py-2 text-sm transition-colors',
                  fileExtension === 'md'
                    ? 'border-accent-blue bg-accent-blue/10 text-accent-blue'
                    : 'border-border text-muted-foreground hover:border-muted-foreground'
                )}
              >
                <FileText className="h-4 w-4" />
                .md
              </button>
              <button
                type="button"
                onClick={() => setFileExtension('mdx')}
                className={cn(
                  'flex items-center gap-2 rounded-md border px-3 py-2 text-sm transition-colors',
                  fileExtension === 'mdx'
                    ? 'border-accent-blue bg-accent-blue/10 text-accent-blue'
                    : 'border-border text-muted-foreground hover:border-muted-foreground'
                )}
              >
                <FileText className="h-4 w-4" />
                .mdx
              </button>
            </div>
            <p className="text-xs text-muted-foreground">
              {t('settings.storageMdxDesc')}
            </p>
          </div>

          {/* 自动同步 */}
          <div className="space-y-3 rounded-lg border border-dashed border-border p-4">
            <label className="flex items-center gap-2 text-sm text-foreground">
              <Checkbox
                checked={autoSync}
                onChange={(e) => setAutoSync(e.target.checked)}
              />
              {t('settings.storageAutoSyncLabel')}
            </label>
            <label className="flex items-center gap-2 text-sm text-foreground">
              <Checkbox
                checked={syncOnUpdate}
                onChange={(e) => setSyncOnUpdate(e.target.checked)}
                disabled={!autoSync}
              />
              {t('settings.storageSyncOnUpdateLabel')}
            </label>
          </div>

          {/* 保存按钮 */}
          <div className="flex justify-end pt-2">
            <Button onClick={handleSave} disabled={updateConfig.isPending} className="gap-2">
              {updateConfig.isPending ? (
                <Spinner className="text-inherit" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {t('settings.storageSaveConfig')}
            </Button>
          </div>
        </div>
      </section>

      {/* 已同步文件列表 */}
      <section aria-label={t('settings.storageSyncedFiles')} className="rounded-xl border border-border bg-card">
        <div className="flex items-start justify-between gap-4 border-b border-border/60 px-5 py-4">
          <div className="flex items-center gap-2">
            <FileText size={16} className="text-accent-yellow" />
            <h2 className="text-sm font-medium text-foreground">{t('settings.storageSyncedFiles')}</h2>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={handleListFiles}
            disabled={filesFetching}
            className="gap-1.5"
          >
            {filesFetching ? <Spinner className="text-inherit" /> : <RefreshCw className="h-4 w-4" />}
            {t('common.refresh')}
          </Button>
          <p className="sr-only">{t('settings.storageSyncedFilesDesc')}</p>
        </div>
        <div className="px-5 py-4">
          {files === undefined ? (
            <p className="text-sm text-muted-foreground">{t('settings.storageRefreshHint')}</p>
          ) : files.length === 0 ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <AlertCircle className="h-4 w-4" />
              {t('settings.storageNoFiles')}
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {files.map((f) => (
                <li
                  key={f.documentId + f.fileName}
                  className="flex items-center justify-between py-2.5 text-sm"
                >
                  <div className="flex items-center gap-2 truncate">
                    <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <div className="flex flex-col">
                      <span className="font-mono">{f.fileName}</span>
                      <span className="text-xs text-muted-foreground">
                        {(f.size / 1024).toFixed(1)} KB · {new Date(f.modifiedAt).toLocaleString()}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
