import { useState } from 'react';
import { EmptyState } from '@/shared/components/empty-state';
import { Clipboard, ClipboardCheck } from 'lucide-react';
import { toast } from '@/components/aui/toaster';
import {
  Dialog,
} from '@/components/aui/dialog';
import { Button } from '@/components/aui/button';
import { copyToClipboard } from '../lib/log-formatter';
import type { BootErrorEntry } from '../types';

export interface BootErrorDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  errors: BootErrorEntry[];
  onCopy: () => string;
}

export function BootErrorDrawer({ open, onOpenChange, errors, onCopy }: BootErrorDrawerProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const ok = await copyToClipboard(onCopy());
    if (ok) {
      setCopied(true);
      toast.success('日志已复制到剪贴板', {
        description: '可粘贴到工单、聊天窗口或邮件中',
      });
      setTimeout(() => setCopied(false), 2000);
    } else {
      toast.error('复制失败，请手动选择文本');
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      width={672}
      title={<>启动日志（{errors.length}）</>}
      description="点击右下角「复制日志」可将完整日志（含时间戳与堆栈）写入剪贴板，方便贴到反馈渠道。"
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            关闭
          </Button>
          <Button onClick={handleCopy} disabled={errors.length === 0}>
            {copied ? (
              <>
                <ClipboardCheck className="mr-2 h-4 w-4" />
                已复制
              </>
            ) : (
              <>
                <Clipboard className="mr-2 h-4 w-4" />
                复制日志
              </>
            )}
          </Button>
        </>
      }
    >
      {/* 迁移注记：旧 DialogHeader 内 FileWarning 图标未平移，视觉走查批回看 */}
        <div className="max-h-90 overflow-auto rounded-md border border-border/60 bg-muted/30 p-3">
          {errors.length === 0 ? (
            <EmptyState title="暂无错误" />
          ) : (
            <pre className="whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-foreground/90">
              {errors.map((err) => (
                <span key={err.id} className="block">
                  <span className="text-destructive">[{err.timestamp}]</span>{' '}
                  <span className="text-foreground">[{err.stepId}]</span> {err.stepTitle}
                  {'\n'}  消息：{err.message}
                  {err.stack ? `\n  堆栈：\n${err.stack.split('\n').map((line) => `    ${line}`).join('\n')}` : ''}
                  {'\n'}  上下文：platform={err.context.platform} mode={err.context.mode} url={err.context.url} desktop={err.context.isDesktopShell}
                </span>
              ))}
            </pre>
          )}
        </div>
    </Dialog>
  );
}

export default BootErrorDrawer;