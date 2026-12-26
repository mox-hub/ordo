/**
 * shared/layout/error-boundary —— 页面级错误边界 + 降级 UI（批 14 aui 清偿退役自建）。
 *
 * 替代 @mox-hub/patterns error-boundary / page-error-fallback 在 shell-layout 的消费
 * （semantic/ 目录随收口退役）。捕获逻辑与旧件同构（getDerivedStateFromError +
 * componentDidCatch + console.error）；降级 UI 换 aui OAlert + Button，文案走主仓
 * react-i18next（缺省键缺失时回落中文默认值，i18n 资源零改动）。
 * 消费方：shell-layout（路由 Outlet 两处包壳）。
 */
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Alert, AlertDescription } from '@/components/aui/o-alert';
import { Button } from '@/components/aui/button';

export interface ErrorBoundaryProps {
  children: ReactNode;
  /** 错误降级 UI（缺省渲染内置 ErrorFallback）；shell-layout 传 <PageErrorFallback /> */
  fallback?: ReactNode;
  /** 错误上报回调 */
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundaryImpl extends Component<ErrorBoundaryProps, State> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('[ErrorBoundary]', error, errorInfo);
    this.props.onError?.(error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback ?? <PageErrorFallback error={this.state.error} />;
    }
    return this.props.children;
  }
}

/** 函数壳：class 组件不能直接用 hook，文案由壳读取后传入（与旧件同构） */
export function ErrorBoundary(props: ErrorBoundaryProps) {
  return <ErrorBoundaryImpl {...props} />;
}

export interface PageErrorFallbackProps {
  /** 捕获到的错误（缺省显示通用文案） */
  error?: Error | null;
  /** 返回首页地址（缺省 /app） */
  homeHref?: string;
  /** 重试动作（缺省整页刷新） */
  onRetry?: () => void;
  className?: string;
}

/** 页面级错误降级（安静居中形态 + destructive Alert） */
export function PageErrorFallback({
  error,
  homeHref = '/app',
  onRetry,
  className,
}: PageErrorFallbackProps) {
  const { t } = useTranslation();
  const reload = onRetry ?? (() => window.location.reload());
  return (
    <div
      className={className ?? 'flex min-h-100 flex-col items-center justify-center gap-6 p-6'}
      data-slot="page-error-fallback"
      role="alert"
    >
      <Alert variant="destructive" className="w-full max-w-md">
        <AlertTriangle className="size-4 text-destructive" />
        <AlertDescription className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-semibold text-destructive">EERR</span>
              <span className="font-semibold text-destructive">{t('common.error', '错误')}</span>
            </div>
            <p className="text-sm text-destructive/80">
              {error?.message || t('common.errorFallback', '页面出了点问题，请重试')}
            </p>
          </div>
          <div className="flex gap-2">
            <Button size="sm" onClick={reload}>
              <RefreshCw className="me-1.5 size-3.5" />
              {t('common.retry', '重试')}
            </Button>
            <a
              href={homeHref}
              className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted"
            >
              <Home className="me-0.5 size-3.5" />
              {t('nav.backHome', '返回首页')}
            </a>
          </div>
        </AlertDescription>
      </Alert>
    </div>
  );
}
