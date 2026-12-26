import { useState } from "react";
import { Button } from '@/components/aui/button';
import {
 Dialog,
} from '@/components/aui/dialog';
import { TextField } from "@/components/aui/text-field";
import { Select } from '@/components/aui/select';
import { Skeleton } from '@/components/aui/skeleton';
import { EmptyState } from '@/shared/components/empty-state';
import { useCreateRepository, useRepositories } from "../hooks/use-repositories";
import { useProjectList } from "@/modules/project/hooks/use-project-list";
import { gitApi, type CreateRepositoryDto } from "../api/git-api";
import { OPathInput } from "@/components/aui/o-path-input";

interface RepositoryListProps {
  projectId?: string;
  provider?: string;
  query?: string;
}

export function RepositoryList({ projectId: propProjectId, provider = "all", query = "" }: RepositoryListProps) {
  const { data: projects } = useProjectList();
  const { data: repositories, isLoading } = useRepositories({
    projectId: propProjectId,
    provider: provider === "all" ? undefined : provider,
  });
  const createRepository = useCreateRepository();
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formData, setFormData] = useState<CreateRepositoryDto>({
    projectId: propProjectId || "",
    name: "",
  });
  const normalizedQuery = query.trim().toLowerCase();
  const filteredRepositories = (repositories ?? []).filter((repo) => {
    if (!normalizedQuery) {
      return true;
    }
    const haystack = `${repo.name} ${repo.localPath ?? ""} ${repo.remoteUrl ?? ""} ${repo.defaultBranch ?? ""}`.toLowerCase();
    return haystack.includes(normalizedQuery);
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!formData.name) {
      setFormError("Name is required");
      return;
    }
    if (!propProjectId && !formData.projectId) {
      setFormError("Please select a project");
      return;
    }

    try {
      await createRepository.mutateAsync(formData);
      setShowCreateForm(false);
      setFormData({
        projectId: propProjectId || "",
        name: "",
      });
    } catch (error) {
      const err = error as { response?: { data?: { message?: string } }; message?: string };
      const errorMessage =
        err?.response?.data?.message || err?.message || "Failed to create repository";
      setFormError(errorMessage);
    }
  };

  return (
    <>
    <section className="rounded-xl border border-border bg-card shadow-xs" aria-label="Repositories">
      <div className="flex items-center justify-between px-4 pt-3.5">
        <h2 className="text-sm font-medium text-foreground">Repositories</h2>
        <Button
          size="sm"
          onClick={() => setShowCreateForm(true)}
          data-ai-component="git.repository-list.section.add-repository"
          data-ai-action="git.repository-list.section.add-repository.click"
          data-ai-role="submit"
        >
          Add Repository
        </Button>
      </div>
      <div className="p-4">
        {isLoading ? (
          <div className="space-y-2" role="status" aria-label="加载中">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} height={44} />
            ))}
          </div>
        ) : filteredRepositories.length === 0 ? (
          <EmptyState title="No repositories found" />
        ) : (
          <div className="divide-y divide-border">
            {filteredRepositories.map((repo) => (
              <div
                key={repo.id}
                className="space-y-1 p-3 text-sm motion-shift hover:bg-muted/50"
                data-ai-component={`git.repository-list.row.${repo.id}`}
                data-ai-role="content"
              >
                <div className="font-medium text-foreground">{repo.name}</div>
                {repo.localPath ? <div className="text-muted-foreground">{repo.localPath}</div> : null}
                {repo.remoteUrl ? <div className="text-muted-foreground">{repo.remoteUrl}</div> : null}
                {repo.defaultBranch ? <div className="text-muted-foreground">Branch: {repo.defaultBranch}</div> : null}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>

    {/* 新建仓库弹窗（F3.6 表单容器铁律：实体表单走模态 Dialog） */}
    <Dialog
      open={showCreateForm}
      onOpenChange={(open) => {
        setShowCreateForm(open);
        if (!open) setFormError(null);
      }}
      width={512}
      title="Add Repository"
      footer={
        <>
          <Button
            type="button"
            variant="secondary"
            onClick={() => setShowCreateForm(false)}
            data-ai-component="git.repository-list.create-form.cancel"
            data-ai-action="git.repository-list.create-form.cancel.click"
            data-ai-role="jump"
          >
            Cancel
          </Button>
          {/* form 属性关联表单：aui footer 位于 form 外，靠原生 form 关联保持 submit 语义 */}
          <Button
            type="submit"
            form="repo-create-form"
            disabled={createRepository.isPending}
            data-ai-component="git.repository-list.create-form.submit"
            data-ai-action="git.repository-list.create-form.submit.click"
            data-ai-role="submit"
          >
            Create
          </Button>
        </>
      }
    >
        <form
          id="repo-create-form"
          onSubmit={handleSubmit}
          className="space-y-3"
          data-ai-component="git.repository-list.create-form"
          data-ai-role="input"
        >
          {formError && (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {formError}
            </div>
          )}

          {!propProjectId && (
            <Select
              label="Project"
              value={formData.projectId || null}
              placeholder="Select a project"
              options={(projects?.items ?? []).map((project) => ({ value: project.id, label: project.name }))}
              onChange={(value) => setFormData({ ...formData, projectId: value })}
            />
          )}

          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Name</label>
            <TextField
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
              data-ai-component="git.repository-list.create-form.name"
              data-ai-action="git.repository-list.create-form.name.change"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Local Path</label>
            {/* AI 协议标记挂容器（PathInput 封闭 props 不透传 data-ai-*） */}
            <div data-ai-component="git.repository-list.create-form.local-path">
              <OPathInput
                value={formData.localPath || ""}
                onChange={(localPath) => setFormData({ ...formData, localPath })}
                placeholder="E:/code/app"
                inputClassName="font-mono text-sm"
                onValidate={
                  formData.projectId
                    ? (path) => gitApi.validateWorkspacePath(formData.projectId, path)
                    : undefined
                }
                onCreate={
                  formData.projectId
                    ? (path) => gitApi.ensureWorkspaceDirectory(formData.projectId, path)
                    : undefined
                }
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Remote URL</label>
            <TextField
              value={formData.remoteUrl || ""}
              onChange={(e) => setFormData({ ...formData, remoteUrl: e.target.value })}
              placeholder="git@github.com:user/repo.git"
              data-ai-component="git.repository-list.create-form.remote-url"
              data-ai-action="git.repository-list.create-form.remote-url.change"
            />
          </div>
        </form>
    </Dialog>
    </>
  );
}
