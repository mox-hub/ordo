import { useState } from 'react';
import { useApiDocLinks, useAddApiDocLink, useDeleteApiDocLink } from '../hooks/use-project-links';
import type { ProjectApiDocLinkRequest } from '../api/project-api';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/aui/button';
import { Checkbox } from '@/components/aui/checkbox';
import { TextField } from '@/components/aui/text-field';
import { Select } from '@/components/aui/select';

const API_DOC_TYPE_OPTIONS = [
  { value: 'openapi', label: 'OpenAPI/Swagger', icon: '🔵' },
  { value: 'apifox', label: 'Apifox', icon: '🟠' },
  { value: 'postman', label: 'Postman', icon: '🟡' },
  { value: 'other', label: 'Other', icon: '📁' },
];

interface ApiDocLinksManagerProps {
  projectId: string;
}

export function ApiDocLinksManager({ projectId }: ApiDocLinksManagerProps) {
  const { data: links = [], isLoading } = useApiDocLinks(projectId);
  const addLink = useAddApiDocLink(projectId);
  const deleteLink = useDeleteApiDocLink(projectId);

  const [isAdding, setIsAdding] = useState(false);
  const [newLink, setNewLink] = useState<ProjectApiDocLinkRequest>({
    label: '',
    url: '',
    type: 'openapi',
    description: '',
    aiIndexed: false,
  });

  const handleAdd = async () => {
    if (!newLink.label || !newLink.url) return;
    await addLink.mutateAsync(newLink);
    setNewLink({ label: '', url: '', type: 'openapi', description: '', aiIndexed: false });
    setIsAdding(false);
  };

  if (isLoading) {
    return <div className="text-muted-foreground">Loading...</div>;
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-4">
        <div>
          <h3 className="text-base font-semibold m-0">API Documentation</h3>
          <p className="text-sm text-muted-foreground mt-1">
            Link to Swagger, Apifox, Postman, etc.
          </p>
        </div>
        <Button variant="primary" onClick={() => setIsAdding(true)} disabled={isAdding}>
          + Add API Doc
        </Button>
      </div>

      {isAdding && (
        <Card className="mb-4 bg-muted/50">
          <CardContent className="flex flex-col gap-4 pt-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-sm text-muted-foreground font-medium">Label</label>
                <TextField
                  type="text"
                  value={newLink.label}
                  onChange={(e) => setNewLink({ ...newLink, label: e.target.value })}
                  placeholder="User API"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm text-muted-foreground font-medium">Type</label>
                <Select
                  className="w-full"
                  value={newLink.type}
                  onChange={(type) => setNewLink({ ...newLink, type: type as ProjectApiDocLinkRequest['type'] })}
                  options={API_DOC_TYPE_OPTIONS}
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-sm text-muted-foreground font-medium">URL</label>
              <TextField
                type="url"
                value={newLink.url}
                onChange={(e) => setNewLink({ ...newLink, url: e.target.value })}
                placeholder="https://api.example.com/docs"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm text-muted-foreground font-medium">Description (optional)</label>
              <TextField
                type="text"
                value={newLink.description}
                onChange={(e) => setNewLink({ ...newLink, description: e.target.value })}
                placeholder="Brief description..."
              />
            </div>
            <Checkbox
              label="Index for AI context"
              checked={newLink.aiIndexed}
              onChange={(e) => setNewLink({ ...newLink, aiIndexed: e.target.checked })}
            />
            <div className="flex gap-2 justify-end">
              <Button variant="secondary" onClick={() => setIsAdding(false)}>
                Cancel
              </Button>
              <Button onClick={handleAdd} disabled={addLink.isPending}>
                {addLink.isPending ? 'Adding...' : 'Add'}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {links.length === 0 && !isAdding ? (
        <div className="text-center p-8 text-muted-foreground">
          No API documentation linked yet.
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {links.map((link) => (
            <div
              key={link.id}
              className="flex items-center justify-between p-4 bg-muted/50 rounded-lg border border-border"
            >
              <div className="flex items-center gap-4">
                <span style={{ fontSize: '20px' }}>
                  {API_DOC_TYPE_OPTIONS.find((t) => t.value === link.type)?.icon || '📁'}
                </span>
                <div>
                  <div className="font-medium">{link.label}</div>
                  <div className="text-sm text-muted-foreground">
                    {link.description}
                  </div>
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-primary hover:underline"
                  >
                    Open ↗
                  </a>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {link.aiIndexed && (
                  <span
                    className="px-2 py-0.5 rounded-full text-xs"
                    style={{
                      backgroundColor: 'hsl(var(--primary))20',
                      color: 'hsl(var(--primary))',
                    }}
                  >
                    AI Indexed
                  </span>
                )}
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => deleteLink.mutate(link.id)}
                  disabled={deleteLink.isPending}
                >
                  Remove
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
