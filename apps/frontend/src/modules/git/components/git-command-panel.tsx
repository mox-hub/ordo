import React, { useState } from 'react';
import { useExecuteCommand, useCommandHistory } from '../hooks/use-git-command';
import { Alert, AlertDescription, AlertTitle } from '@/components/aui/o-alert';
import { Button } from '@/components/aui/button';
import { Checkbox } from '@/components/aui/checkbox';
import { TextField } from '@/components/aui/text-field';
import { Spinner } from '@/components/aui/spinner';
import { SegmentedControl } from '@/components/aui/segmented-control';
import { TerminalSquare } from 'lucide-react';

export interface GitCommandPanelProps {
  repoId: string;
}

export function GitCommandPanel({ repoId }: GitCommandPanelProps) {
  const [command, setCommand] = useState('');
  const [args, setArgs] = useState('');
  const [allowDangerous, setAllowDangerous] = useState(false);
  // aui SegmentedControl 为纯选项条（无内容面板）：原 Tabs defaultValue 受控化，内容区条件渲染
  const [tab, setTab] = useState<'command' | 'quick' | 'history'>('command');

  const { data: commandResult, mutateAsync: executeCommand, isPending: executing } = useExecuteCommand();
  const { data: history, refetch } = useCommandHistory(repoId, 10);

  const commonCommands = [
    { label: 'Status', command: 'status', args: [] },
    { label: 'Pull', command: 'pull', args: ['origin'] },
    { label: 'Push', command: 'push', args: ['origin'] },
    { label: 'Fetch', command: 'fetch', args: [] },
    { label: 'Add All', command: 'add', args: ['.'] },
    { label: 'Commit', command: 'commit', args: ['-m', 'Update'] },
  ];

  const handleExecute = async () => {
    if (!command.trim()) return;

    const argsArray = args
      .split(' ')
      .map((arg) => arg.trim())
      .filter((arg) => arg.length > 0);

    await executeCommand({
      repoId,
      dto: {
        command: command.trim(),
        args: argsArray,
        options: { allowDangerous, timeout: 30000 },
      },
    });
  };

  const handleQuickCommand = (cmd: string, cmdArgs: string[]) => {
    setCommand(cmd);
    setArgs(cmdArgs.join(' '));
  };

  return (
    <section className="rounded-xl border border-border bg-card shadow-xs">
      <div className="space-y-4 p-4">
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold text-foreground">Git Command Panel</p>
          <Button size="sm" variant="ghost" onClick={() => refetch()}>
            History
          </Button>
        </div>

        <SegmentedControl<'command' | 'quick' | 'history'>
          variant="tray"
          aria-label="Git 面板页签"
          className="mb-3"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'command', label: 'Command' },
            { value: 'quick', label: 'Quick Actions' },
            { value: 'history', label: 'History' },
          ]}
        />

        {tab === 'command' && (
          <div className="space-y-3">
            <div className="space-y-2">
              <div>
                <p className="text-sm font-medium text-foreground">Command</p>
                {/* InputGroup 退役：图标/文本前缀改走 aui TextField 的 prefix 槽 */}
                <TextField
                  value={command}
                  onChange={(e) => setCommand(e.target.value)}
                  placeholder="git command (e.g., pull, push, status)"
                  disabled={executing}
                  prefix={<TerminalSquare size={15} className="text-muted-foreground" />}
                />
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">Arguments</p>
                <TextField
                  value={args}
                  onChange={(e) => setArgs(e.target.value)}
                  placeholder="command arguments (space-separated)"
                  disabled={executing}
                  prefix={<span className="text-xs text-muted-foreground">args</span>}
                />
              </div>
              <label className="flex items-center gap-2 text-sm text-muted-foreground">
                <Checkbox
                  id="allowDangerous"
                  checked={allowDangerous}
                  onChange={(e) => setAllowDangerous(e.target.checked)}
                />
                Allow dangerous commands
              </label>
              <Button
                onClick={handleExecute}
                disabled={executing || !command.trim()}
                className="w-full"
              >
                {executing ? (
                  <>
                    <Spinner />
                    Executing...
                  </>
                ) : (
                  'Execute'
                )}
              </Button>
            </div>
          </div>
        )}

        {tab === 'quick' && (
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">Click a command to fill the input:</p>
            <div className="grid grid-cols-2 gap-2">
              {commonCommands.map((cmd) => (
                <Button
                  key={cmd.label}
                  variant="secondary"
                  size="sm"
                  onClick={() => handleQuickCommand(cmd.command, cmd.args)}
                >
                  {cmd.label}
                </Button>
              ))}
            </div>
          </div>
        )}

        {tab === 'history' && (
          <div className="space-y-2">
            {history && history.length === 0 ? (
              <p className="text-sm text-muted-foreground">No command history</p>
            ) : (
              <div className="space-y-2">
                {history?.map((item) => (
                  <div
                    key={item.id}
                    className="space-y-1 rounded-md border p-2 text-sm"
                  >
                    <div className="flex items-center justify-between">
                      <p className="font-mono font-medium text-foreground">
                        git {item.command}{' '}
                        {Array.isArray(item.args)
                          ? item.args.join(' ')
                          : ''}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(item.executedAt).toLocaleString()}
                      </p>
                    </div>
                    {item.exitCode !== undefined && (
                      <p
                        className={`text-xs ${item.exitCode === 0 ? 'text-accent-green' : 'text-destructive'}`}
                      >
                        Exit code: {item.exitCode}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {commandResult && (
          <div className="space-y-2">
            {commandResult.success ? (
              <Alert>
                <AlertTitle>Command executed successfully</AlertTitle>
                <AlertDescription>
                  {commandResult.stdout && (
                    <pre className="mt-2 max-h-40 overflow-auto rounded-sm bg-muted/50 p-2 text-xs">
                      {commandResult.stdout}
                    </pre>
                  )}
                </AlertDescription>
              </Alert>
            ) : (
              <Alert variant="destructive">
                <AlertTitle>Command failed (exit code: {commandResult.exitCode})</AlertTitle>
                <AlertDescription>
                  <div className="space-y-2">
                    {commandResult.errorMessage && <p>{commandResult.errorMessage}</p>}
                    {commandResult.suggestion && (
                      <p className="text-muted-foreground">{commandResult.suggestion}</p>
                    )}
                    {commandResult.stderr && (
                      <pre className="max-h-40 overflow-auto rounded-sm bg-destructive/10 p-2 text-xs">
                        {commandResult.stderr}
                      </pre>
                    )}
                  </div>
                </AlertDescription>
              </Alert>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
