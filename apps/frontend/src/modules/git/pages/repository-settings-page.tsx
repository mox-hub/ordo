import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, LockKeyhole } from 'lucide-react';
import { useRepository } from '../hooks/use-repositories';
import { FavoriteToggle } from '@/shared/components/favorite-toggle';
import { SubscribeButton } from '@/shared/subscription/subscribe-button';
import { Button } from '@/components/aui/button';
import { Badge } from '@/components/aui/badge';
import { Skeleton } from '@/components/aui/skeleton';
import { EmptyState } from '@/shared/components/empty-state';
import { SettingsGroup, Setting } from '@/shared/layout/affectui/preferences';
import '@/shared/layout/affectui/collection.css';
import './repository.css';

/** ORD-140 记录待补的服务端写入契约。绑定属性只读，分支等实际 Git 操作仍在详情。 */
export function RepositorySettingsPage() {
  const { repoId } = useParams<{ repoId: string }>();
  const { t } = useTranslation();
  const { data: repo, isLoading, isError, refetch } = useRepository(repoId || '');
  const base = '/app/repositories';
  const role =
    repo?.role === 'primary'
      ? t('flat.p4RepoPrimary')
      : repo?.role === 'secondary'
        ? t('flat.p4RepoSecondary')
        : repo?.role === 'mirror'
          ? t('flat.p4RepoMirror')
          : repo?.role;
  return (
    <div
      className="ui-as-page p4-main p4-repo"
      data-ai-page="git.repository-settings"
      data-ai-component="git.repository-settings.shell"
      data-ai-role="page"
    >
      <header className="p4-repo-top" data-ai-component="git.repository-settings.sub-page-toolbar">
        <Link className="ui-as-back" to={repo ? base + '/' + repo.id : base}>
          <ArrowLeft size={14} />
          {repo?.name || t('git.title')}
        </Link>
        {repo && (
          <div className="p4-actions">
            <FavoriteToggle label={repo.name + ' · ' + t('flat.p4RepoSettings')} />
            <SubscribeButton />
          </div>
        )}
      </header>
      {isLoading ? (
        <Skeleton height={240} />
      ) : !repo || isError ? (
        <EmptyState
          title={t('flat.p4Lost')}
          action={<Button onClick={() => refetch()}>{t('common.retry')}</Button>}
        />
      ) : (
        <div className="ui-sg p4-repo-settings">
          <div className="p4-title">
            <h1 className="ui-as-page-title">{t('flat.p4RepoSettings')}</h1>
            <Badge tone="neutral" icon={<LockKeyhole size={13} />}>
              {t('flat.p4ReadOnly')}
            </Badge>
          </div>
          <p className="ui-as-page-sub">{t('flat.p4RepoHint')}</p>
          <SettingsGroup title={t('flat.p4RepoInformation')}>
            <Setting title={t('flat.p4RepoName')}>{repo.name}</Setting>
            <Setting title={t('flat.p4RepoOwner')}>
              <Link to={'/app/projects/' + repo.projectId}>{repo.project?.name || repo.projectId}</Link>
            </Setting>
            <Setting title={t('flat.p4Provider')}>
              {repo.provider === 'local' ? t('flat.p4Local') : repo.provider || '—'}
            </Setting>
            <Setting title={t('flat.p4RepoRole')}>{role || '—'}</Setting>
          </SettingsGroup>
          <SettingsGroup title={t('flat.p4RepoPath')}>
            <Setting title={t('git.detail.localPath')}>
              <code>{repo.localPath || t('flat.p4Unbound')}</code>
            </Setting>
            <Setting title={t('flat.p4Remote')}>
              <code>{repo.remoteUrl || '—'}</code>
            </Setting>
            <Setting title={t('flat.p4DefaultBranch')}>
              <code>{repo.defaultBranch || '—'}</code>
            </Setting>
          </SettingsGroup>
        </div>
      )}
    </div>
  );
}
