import React, { useState } from 'react';
import { useGitToolStatus, useSetGitPath } from '../hooks/use-git-tool';
import { Alert, AlertDescription, AlertTitle } from '@/components/aui/o-alert';
import { Button } from '@/components/aui/button';
import { Spinner } from '@/components/aui/spinner';
import { TextField } from '@/components/aui/text-field';

export interface GitToolStatusProps {
  onStatusChange?: (available: boolean) => void;
}

export function GitToolStatusPanel(_props: GitToolStatusProps) {
  const [showPathDialog, setShowPathDialog] = useState(false);
  const [pathInput, setPathInput] = useState('');

  const { data: status, isLoading, isFetching, refetch } = useGitToolStatus();
  const setGitPath = useSetGitPath();

  const handleSetPath = async () => {
    if (!pathInput.trim()) return;
    await setGitPath.mutateAsync(pathInput.trim());
    setShowPathDialog(false);
    setPathInput('');
  };

  if (isLoading) {
    return (
      <section className="rounded-xl border border-border bg-card shadow-xs">
        <div className="flex items-center gap-2 p-4 text-sm text-muted-foreground">
          <Spinner />
          <span>Checking Git tool...</span>
        </div>
      </section>
    );
  }

  if (!status) return null;

  return (
    <section className="rounded-xl border border-border bg-card shadow-xs">
      <div className="space-y-3 p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div
              className={`h-3 w-3 rounded-full ${
                status.available ? 'bg-accent-green' : 'bg-destructive'
              }`}
            />
            <p className="text-sm font-semibold text-foreground">Git Tool Status</p>
          </div>
          <Button size="sm" variant="ghost" onClick={() => refetch()} disabled={isFetching}>
            Refresh
          </Button>
        </div>

        {status.available ? (
          <div className="space-y-2 text-sm">
            {status.version && (
              <p>
                <span className="text-muted-foreground">Version:</span>{' '}
                <span className="font-medium text-foreground">{status.version}</span>
              </p>
            )}
            {status.path && (
              <p>
                <span className="text-muted-foreground">Path:</span>{' '}
                <span className="font-mono font-medium text-foreground">{status.path}</span>
              </p>
            )}
            {status.config && (
              <div className="space-y-1 pt-1">
                <p className="text-sm font-medium text-muted-foreground">Configuration:</p>
                {status.config['user.name'] && (
                  <p className="text-xs">
                    <span className="text-muted-foreground">Name:</span>{' '}
                    <span className="text-foreground">{status.config['user.name']}</span>
                  </p>
                )}
                {status.config['user.email'] && (
                  <p className="text-xs">
                    <span className="text-muted-foreground">Email:</span>{' '}
                    <span className="text-foreground">{status.config['user.email']}</span>
                  </p>
                )}
              </div>
            )}
          </div>
        ) : (
          <Alert variant="destructive">
            <AlertTitle>Git tool is not available</AlertTitle>
            <AlertDescription>
              <div className="space-y-2">
                {status.error && <p>{status.error}</p>}
                {status.suggestion && <p>{status.suggestion}</p>}
                <div className="mt-2 flex gap-2">
                  <Button
                    size="sm"
                    onClick={() => setShowPathDialog(true)}
                    disabled={setGitPath.isPending}
                  >
                    {setGitPath.isPending ? 'Setting...' : 'Set Git Path'}
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => refetch()}>
                    Retry
                  </Button>
                </div>
              </div>
            </AlertDescription>
          </Alert>
        )}

        {showPathDialog && (
          <div className="flex gap-2">
            <TextField
              value={pathInput}
              onChange={(e) => setPathInput(e.target.value)}
              placeholder="C:\\Program Files\\Git\\bin\\git.exe"
              className="flex-1"
            />
            <Button size="sm" onClick={handleSetPath} disabled={setGitPath.isPending}>
              {setGitPath.isPending ? <Spinner /> : 'Save'}
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setShowPathDialog(false)}>
              Cancel
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}
