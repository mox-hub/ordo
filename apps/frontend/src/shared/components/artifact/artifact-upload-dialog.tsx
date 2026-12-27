import { useCallback, useRef, useState } from 'react';
import { CheckCircle2, TriangleAlert, Upload } from 'lucide-react';
import { Dialog } from '@/components/aui/dialog';
import { Button } from '@/components/aui/button';
import { FileTypeIcon } from '@/shared/components/file-type-icon';
import { useUploadArtifacts } from '@/modules/artifact/hooks/use-artifacts';
import { useTranslation } from '@/hooks/useTranslation';
import { Select } from '@/components/aui/select';
import { UploadStack } from '@/shared/layout/affectui/dropzone';

/**
 * 产物上传对话框（CAP-A-32）：拖拽 + 多选，逐个上传并按文件呈现状态。
 * 归属（projectId/issueId）由宿主页面注入——嵌入工单页即自动挂工单。
 */
export interface ArtifactUploadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  projects?: Array<{ id: string; name: string }>;
  issueId?: string;
  /** 全部上传完成后回调（宿主刷新列表） */
  onUploaded?: () => void;
}

type UploadState = 'pending' | 'uploading' | 'done' | 'error';

interface UploadItem {
  file: File;
  state: UploadState;
}

export function ArtifactUploadDialog({
  open,
  onOpenChange,
  projectId,
  projects,
  issueId,
  onUploaded,
}: ArtifactUploadDialogProps) {
  const { t } = useTranslation();
  const [chosen, setChosen] = useState('');
  const target = chosen || projectId;
  const [items, setItems] = useState<UploadItem[]>([]);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const uploadMutation = useUploadArtifacts();

  const startUpload = useCallback(
    async (files: File[]) => {
      if (files.length === 0 || !target) return;
      setItems(files.map((file) => ({ file, state: 'uploading' })));
      let allDone = true;
      for (let index = 0; index < files.length; index++) {
        try {
          await uploadMutation.mutateAsync({
            file: files[index],
            projectId: target,
            issueId,
          });
        } catch {
          allDone = false;
          setItems((prev) => prev.map((item, i) => (i === index ? { ...item, state: 'error' } : item)));
          continue;
        }
        setItems((prev) => prev.map((item, i) => (i === index ? { ...item, state: 'done' } : item)));
      }
      if (allDone) onUploaded?.();
    },
    [uploadMutation, target, issueId, onUploaded],
  );

  const resetAndClose = (next: boolean) => {
    if (items.some((i) => i.state === 'uploading')) return;
    if (!next) {
      setItems([]);
      setChosen('');
    }
    onOpenChange(next);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={resetAndClose}
      width={512}
      title={t('artifact.upload.title', '上传产物')}
      description={t('artifact.upload.description', '支持多选与拖拽；单文件上限 50MB。')}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary" size="sm" onClick={() => resetAndClose(false)}>
            {items.some((i) => i.state === 'error') ? t('common.close', '关闭') : t('common.done', '完成')}
          </Button>
          {items.length > 0 && !items.some((i) => i.state === 'uploading') && (
            <Button size="sm" icon={<Upload size={15} />} onClick={() => inputRef.current?.click()}>
              {t('artifact.upload.more', '继续添加')}
            </Button>
          )}
        </div>
      }
    >
      {projects && (
        <div className="mb-4">
          <Select
            options={projects.map((p) => ({ value: p.id, label: p.name }))}
            value={target || null}
            disabled={items.length > 0}
            onChange={setChosen}
            aria-label={t('flat.p4ChooseProject')}
            placeholder={t('flat.p4ChooseProject')}
          />
        </div>
      )}
      <div className="ui-dzc">
        <input
          ref={inputRef}
          type="file"
          multiple
          disabled={!target}
          className="ui-dzc__input"
          tabIndex={-1}
          onChange={(e) => {
            void startUpload(Array.from(e.target.files ?? []));
            e.target.value = '';
          }}
        />
        {!items.length && (
          <button
            type="button"
            className="ui-dzc__area"
            disabled={!target}
            aria-label={t('artifact.upload.dropzone', '选择或拖入文件')}
            data-dragging={dragging || undefined}
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(!!target);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              void startUpload(Array.from(e.dataTransfer.files));
            }}
          >
            <UploadStack />
            <span className="ui-dzc__title">
              {target ? t('artifact.upload.dropTitle', '拖入文件，或点击选择') : t('flat.p4ChooseProject')}
            </span>
            <span className="ui-dzc__hint">
              {t('artifact.upload.dropHint', '上传后自动进入产物库，可随时预览与版本管理')}
            </span>
          </button>
        )}
      </div>
      {items.length > 0 && (
        <ul className="flex max-h-64 flex-col gap-1 overflow-auto" aria-live="polite">
          {items.map((item) => (
            <li
              key={item.file.name + item.file.size}
              className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm"
            >
              <FileTypeIcon name={item.file.name} mimeType={item.file.type} />
              <span className="min-w-0 flex-1 truncate">{item.file.name}</span>
              {item.state === 'uploading' && (
                <span className="text-xs text-muted-foreground">
                  {t('artifact.upload.uploading', '上传中…')}
                </span>
              )}
              {item.state === 'done' && <CheckCircle2 aria-hidden className="size-4 text-accent-green" />}
              {item.state === 'error' && (
                <span className="flex items-center gap-1 text-xs text-accent-red">
                  <TriangleAlert aria-hidden className="size-3.5" />
                  {t('artifact.upload.failed', '失败')}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  );
}
