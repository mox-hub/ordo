import { useState } from 'react';
import { Button } from '@/components/aui/button';
import { TextField } from '@/components/aui/text-field';
import { Badge } from '@/components/aui/badge';
import { Github, CheckCircle2, AlertCircle } from 'lucide-react';
import { Spinner } from '@/components/aui/spinner';
import { githubApi } from '../api/github-api';
import { useGithubTestStored } from '../hooks/use-github';

/**
 * GitHub 集成配置面板（批 11：ui/card 退役 → clean 发丝卡壳）
 * - 输入 PAT 测试
 * - 显示已存 integration 信息
 */
export function GithubSetupCard({
  integrationId,
  repoFullName,
}: {
  integrationId: string;
  repoFullName?: string;
}) {
  const [token, setToken] = useState('');
  const [testResult, setTestResult] = useState<{
    loading: boolean;
    data?: { ok: boolean; viewer?: { login: string }; error?: string };
  }>({ loading: false });

  const storedTest = useGithubTestStored(integrationId);

  async function testInline() {
    if (!token.trim()) return;
    setTestResult({ loading: true });
    try {
      const res = await githubApi.testInline(token.trim());
      setTestResult({ loading: false, data: res });
    } catch (err) {
      setTestResult({
        loading: false,
        data: { ok: false, error: (err as Error).message },
      });
    }
  }

  return (
    <section className="rounded-xl border border-border bg-card shadow-xs">
      <div className="px-4 pt-3.5">
        <h2 className="flex items-center gap-2 text-base font-medium text-foreground">
          <Github className="h-4 w-4" />
          GitHub Integration Setup
        </h2>
        <p className="text-xs text-muted-foreground mt-1">
          通过 Personal Access Token (PAT) 连接 GitHub。V3 阶段2 启用 PR 状态追踪。
        </p>
      </div>
      <div className="space-y-4 p-4">
        <div className="space-y-2">
          <label htmlFor="pat-token" className="text-xs">
            GitHub PAT（仅测试，不保存）
          </label>
          <div className="flex gap-2">
            <TextField
              id="pat-token"
              type="password"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="ghp_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
              size="lg" inputClassName="font-mono"
            />
            <Button
              onClick={testInline}
              disabled={testResult.loading || !token.trim()}
              className="h-9"
            >
              {testResult.loading ? (
                <Spinner className="h-3 w-3 mr-1 text-inherit" />
              ) : null}
              Test
            </Button>
          </div>
          {testResult.data && (
            <div
              className={
                testResult.data.ok
                  ? 'text-xs text-accent-green flex items-center gap-1'
                  : 'text-xs text-destructive flex items-center gap-1'
              }
            >
              {testResult.data.ok ? (
                <>
                  <CheckCircle2 className="h-3 w-3" />
                  连接成功：{testResult.data.viewer?.login}
                </>
              ) : (
                <>
                  <AlertCircle className="h-3 w-3" />
                  {testResult.data.error || '连接失败'}
                </>
              )}
            </div>
          )}
        </div>

        <div className="space-y-2 border-t pt-4">
          <div className="flex items-center justify-between">
            <label className="text-xs">已存配置</label>
            <Badge tone="neutral" className="font-mono text-3xs">
              ID: {integrationId.slice(-6)}
            </Badge>
          </div>
          {storedTest.isLoading ? (
            <div className="text-xs text-muted-foreground flex items-center gap-1">
              <Spinner className="h-3 w-3 text-inherit" />
              验证已存凭据…
            </div>
          ) : storedTest.data ? (
            <div className="text-xs">
              {storedTest.data.ok ? (
                <span className="text-accent-green">✓ 凭据有效</span>
              ) : (
                <span className="text-destructive">
                  ✗ 凭据失效：{storedTest.data.error}
                </span>
              )}
            </div>
          ) : null}
          {repoFullName && (
            <div className="text-xs text-muted-foreground">
              当前仓库：<span className="font-mono">{repoFullName}</span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
