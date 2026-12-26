/**
 * MCP 服务设置分区 —— 外部 MCP 服务器注册表（新增 / 编辑 / 删除 / 探活 / 启停）。
 * @description 由原「AI 管理」页 mcp 页签迁出为独立设置分区（ADR-023 定位重审：
 * 内置 AI 族退役，MCP 接入配置保留）。
 * 批 12 affectui 化：PageShell/SettingsHeader/ui-card/StatusPill 退役 →
 * 屏版式行卡 + aui Badge（dot/live 语义等价）自绘。
 */
import { useState } from 'react';
import { AlertCircle, Globe, Pencil, Plus, RefreshCw, Server, Terminal, Trash2 } from 'lucide-react';
import { Spinner } from '@/components/aui/spinner';
import { toast } from '@/components/aui/toaster';
import { Button } from '@/components/aui/button';
import { Badge } from '@/components/aui/badge';
import { Skeleton } from '@/components/aui/skeleton';
import { TextField as Input } from '@/components/aui/text-field';
import { Dialog } from '@/components/aui/dialog';
import { SegmentedControl } from '@/components/aui/segmented-control';
import { FavoriteToggle } from '@/shared/components/favorite-toggle';
import { useTranslation } from 'react-i18next';
import { useConfirm } from '@/shared/confirm/use-confirm';
import {
  MCP_TRANSPORTS,
  useCreateMcpServer,
  useDeleteMcpServer,
  useMcpServers,
  useRefreshAllMcpServers,
  useRefreshMcpServer,
  useUpdateMcpServer,
  type McpServerStatus,
  type McpTransportType,
  type SaveMcpServerRequest,
} from '@/modules/mcp-server';

function mcpServerStatus(s: McpServerStatus): 'online' | 'offline' | 'disabled' | 'unknown' {
  if (!s.enabled) return 'disabled';
  return s.status;
}

const MCP_TONE: Record<'online' | 'offline' | 'disabled' | 'unknown', 'success' | 'danger' | 'neutral'> = {
  online: 'success',
  offline: 'danger',
  disabled: 'neutral',
  unknown: 'neutral',
};

function McpStatusBadge({ status }: { status: 'online' | 'offline' | 'disabled' | 'unknown' }) {
  const { t } = useTranslation();
  const labelMap = {
    online: t('aiHub.statusOnline'),
    offline: t('aiHub.statusOffline'),
    disabled: t('aiHub.disabled'),
    unknown: t('aiHub.statusUnknown'),
  } as const;
  return (
    <Badge tone={MCP_TONE[status]} dot live={status === 'online'}>
      {labelMap[status]}
    </Badge>
  );
}

function serverToRequest(server: McpServerStatus, overrides?: Partial<SaveMcpServerRequest>): SaveMcpServerRequest {
  return {
    name: server.name,
    description: server.description,
    transport: server.transport,
    command: server.command,
    args: server.args,
    env: server.env,
    url: server.url,
    headers: server.headers,
    enabled: server.enabled,
    ...overrides,
  };
}

function McpServerCard({
  server,
  onRefresh,
  refreshing,
  onToggle,
  onEdit,
  onDelete,
}: {
  server: McpServerStatus;
  onRefresh: () => void;
  refreshing: boolean;
  onToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { t } = useTranslation();
  return (
    <section aria-label={server.name} className="rounded-xl border border-border bg-card">
      <div className="border-b border-border/60 px-5 py-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex min-w-0 items-center gap-2 text-sm font-medium text-foreground">
            {server.transport === 'stdio' ? <Terminal size={15} className="shrink-0 text-accent-blue" /> : <Globe size={15} className="shrink-0 text-accent-blue" />}
            <span className="truncate">{server.name}</span>
          </h2>
          <div className="flex shrink-0 items-center gap-1.5">
            <Badge tone="neutral" className="text-xs uppercase">{server.transport}</Badge>
            <McpStatusBadge status={mcpServerStatus(server)} />
          </div>
        </div>
        {server.description ? (
          <p className="mt-0.5 text-xs text-muted-foreground">{server.description}</p>
        ) : null}
      </div>
      <div className="space-y-3 px-5 py-4">
        <p className="truncate rounded-md border border-border bg-muted/40 px-2.5 py-1.5 font-mono text-xs text-muted-foreground">
          {server.transport === 'stdio'
            ? [server.command, ...(server.args ?? [])].filter(Boolean).join(' ')
            : server.url}
        </p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
          {typeof server.toolCount === 'number' ? <span>{t('aiHub.toolsCount', { count: server.toolCount })}</span> : null}
          {typeof server.lastLatencyMs === 'number' ? <span>{server.lastLatencyMs}ms</span> : null}
          {server.lastPingAt ? (
            <span>{t('aiHub.probedAt', { time: new Date(server.lastPingAt).toLocaleString() })}</span>
          ) : (
            <span>{t('aiHub.notProbed')}</span>
          )}
        </div>
        {server.lastError && server.status === 'offline' ? (
          <p className="flex items-start gap-1.5 rounded-md bg-accent-red-light/50 p-2 text-xs text-accent-red">
            <AlertCircle size={13} className="mt-0.5 shrink-0" />
            <span className="min-w-0 break-words">{server.lastError}</span>
          </p>
        ) : null}
        <div className="flex items-center gap-1.5">
          <Button variant="secondary" size="sm" onClick={onRefresh} disabled={refreshing} className="gap-1.5">
            {refreshing ? <Spinner className="size-3.5 text-inherit" /> : <RefreshCw size={13} />}
            {t('aiHub.probe')}
          </Button>
          <Button variant="secondary" size="sm" onClick={onEdit} className="gap-1.5">
            <Pencil size={13} />
            {t('common.edit')}
          </Button>
          <Button variant="secondary" size="sm" onClick={onToggle}>
            {server.enabled ? t('aiHub.disable') : t('aiHub.enable')}
          </Button>
          <Button variant="ghost" size="sm" onClick={onDelete} className="ml-auto text-accent-red hover:bg-accent-red-light/50 hover:text-accent-red">
            <Trash2 size={13} />
          </Button>
        </div>
      </div>
    </section>
  );
}

/** 添加 / 编辑 MCP server 的弹窗表单 */
function McpServerDialog({
  open,
  onOpenChange,
  server,
  onSubmit,
  pending,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  server: McpServerStatus | null;
  onSubmit: (data: SaveMcpServerRequest) => void;
  pending: boolean;
}) {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [transport, setTransport] = useState<McpTransportType>('stdio');
  const [command, setCommand] = useState('');
  const [args, setArgs] = useState('');
  const [url, setUrl] = useState('');

  // 打开时用编辑目标初始化（Dialog 保持挂载，key 由 open 控制）
  const [initializedFor, setInitializedFor] = useState<string | null>(null);
  const initKey = `${server?.id ?? 'new'}:${open}`;
  if (open && initializedFor !== initKey) {
    setInitializedFor(initKey);
    setName(server?.name ?? '');
    setDescription(server?.description ?? '');
    setTransport(server?.transport ?? 'stdio');
    setCommand(server?.command ?? '');
    setArgs((server?.args ?? []).join(' '));
    setUrl(server?.url ?? '');
  }

  const valid =
    name.trim().length > 0 &&
    (transport === 'stdio' ? command.trim().length > 0 : url.trim().length > 0);

  const handleSubmit = () => {
    if (!valid) return;
    onSubmit({
      name: name.trim(),
      description: description.trim() || undefined,
      transport,
      ...(transport === 'stdio'
        ? { command: command.trim(), args: args.trim() ? args.trim().split(/\s+/) : undefined }
        : { url: url.trim() }),
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      width={448}
      title={server ? t('aiHub.editServerTitle') : t('aiHub.addServerTitle')}
      description={t('aiHub.mcpDialogDesc')}
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={() => onOpenChange(false)}>{t('common.cancel')}</Button>
          <Button size="sm" onClick={handleSubmit} disabled={!valid || pending} className="gap-1.5">
            {pending ? <Spinner className="size-3.5 text-inherit" /> : null}
            {server ? t('aiHub.saveProbe') : t('aiHub.addProbe')}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-foreground">{t('aiHub.mcpFieldName')}</label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="filesystem" />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-foreground">{t('aiHub.mcpFieldDescription')}</label>
            <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder={t('aiHub.mcpOptionalDescription')} />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-foreground">{t('aiHub.mcpFieldTransport')}</label>
            <SegmentedControl
              variant="tray"
              value={transport}
              onChange={(value) => setTransport(value as McpTransportType)}
              options={MCP_TRANSPORTS.map((item) => ({ value: item, label: item.toUpperCase() }))}
            />
          </div>
          {transport === 'stdio' ? (
            <>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">{t('aiHub.mcpFieldCommand')}</label>
                <Input value={command} onChange={(e) => setCommand(e.target.value)} placeholder="npx" className="font-mono" />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">{t('aiHub.mcpFieldArgs')}</label>
                <Input value={args} onChange={(e) => setArgs(e.target.value)} placeholder="-y @modelcontextprotocol/server-filesystem ." className="font-mono" />
              </div>
            </>
          ) : (
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">{t('aiHub.mcpFieldUrl')}</label>
              <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://mcp.example.com/mcp" className="font-mono" />
            </div>
          )}
      </div>
    </Dialog>
  );
}

export function McpTab() {
  const { t } = useTranslation();
  const confirmDialog = useConfirm();

  const { data: mcpData, isLoading: mcpLoading } = useMcpServers();
  const createServerMutation = useCreateMcpServer();
  const updateServerMutation = useUpdateMcpServer();
  const deleteServerMutation = useDeleteMcpServer();
  const refreshServerMutation = useRefreshMcpServer();
  const refreshAllServersMutation = useRefreshAllMcpServers();
  const servers = mcpData?.servers ?? [];

  const [serverDialogOpen, setServerDialogOpen] = useState(false);
  const [editingServer, setEditingServer] = useState<McpServerStatus | null>(null);

  const failMessage = (err: unknown) => (err instanceof Error ? err.message : t('common.unknown'));

  const handleDeleteServer = async (server: McpServerStatus) => {
    const ok = await confirmDialog({
      title: t('aiHub.deleteServerTitle', { name: server.name }),
      description: t('aiHub.deleteServerDesc'),
      variant: 'destructive',
    });
    if (!ok) return;
    deleteServerMutation.mutate(server.id, {
      onSuccess: () => toast.success(t('aiHub.serverDeletedToast', { name: server.name })),
      onError: (err) => toast.error(t('aiHub.deleteFailed', { message: failMessage(err) })),
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">{t('aiHub.externalMcpTitle')}</h2>
          <p className="text-xs text-muted-foreground">{t('aiHub.externalMcpDesc')}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() =>
              refreshAllServersMutation.mutate(undefined, {
                onSuccess: () => toast.success(t('aiHub.refreshedAllToast')),
                onError: (err) => toast.error(t('aiHub.refreshFailed', { message: failMessage(err) })),
              })
            }
            disabled={refreshAllServersMutation.isPending || servers.length === 0}
            className="gap-1.5"
          >
            {refreshAllServersMutation.isPending ? <Spinner className="size-3.5 text-inherit" /> : <RefreshCw size={14} />}
            {t('aiHub.refreshAll')}
          </Button>
          <Button size="sm" onClick={() => { setEditingServer(null); setServerDialogOpen(true); }} className="gap-1.5">
            <Plus size={14} />
            {t('aiHub.addServer')}
          </Button>
        </div>
      </div>

      {mcpLoading ? (
        <div className="grid gap-3 lg:grid-cols-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} height={128} />
          ))}
        </div>
      ) : servers.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border p-10 text-center">
          <Server size={20} className="mb-2 text-muted-foreground/50" />
          <p className="text-sm text-muted-foreground">{t('aiHub.noMcpServers')}</p>
          <Button size="sm" variant="secondary" className="mt-3" onClick={() => { setEditingServer(null); setServerDialogOpen(true); }}>
            <Plus size={14} className="mr-1" /> {t('aiHub.addFirstServer')}
          </Button>
        </div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {servers.map((server) => (
            <McpServerCard
              key={server.id}
              server={server}
              onRefresh={() =>
                refreshServerMutation.mutate(server.id, {
                  onSuccess: (result) => {
                    if (result.status === 'online') {
                      toast.success(t('aiHub.serverOnlineToast', { name: result.name, tools: result.toolCount ?? 0, ms: result.lastLatencyMs ?? 0 }));
                    } else if (result.lastError) {
                      toast.error(t('aiHub.serverOfflineErrToast', { name: result.name, message: result.lastError }));
                    } else {
                      toast.error(t('aiHub.serverOfflineToast', { name: result.name }));
                    }
                  },
                  onError: (err) => toast.error(t('aiHub.serverProbeFailed', { message: failMessage(err) })),
                })
              }
              refreshing={refreshServerMutation.isPending && refreshServerMutation.variables === server.id}
              onToggle={() =>
                updateServerMutation.mutate(
                  { id: server.id, data: serverToRequest(server, { enabled: !server.enabled }) },
                  {
                    onSuccess: () => toast.success(t(server.enabled ? 'aiHub.toggleOffToast' : 'aiHub.toggleOnToast', { name: server.name })),
                    onError: (err) => toast.error(t('aiHub.updateFailed', { message: failMessage(err) })),
                  },
                )
              }
              onEdit={() => { setEditingServer(server); setServerDialogOpen(true); }}
              onDelete={() => handleDeleteServer(server)}
            />
          ))}
        </div>
      )}

      {/* 添加 / 编辑 MCP server */}
      <McpServerDialog
        open={serverDialogOpen}
        onOpenChange={setServerDialogOpen}
        server={editingServer}
        onSubmit={(data) => {
          if (editingServer) {
            updateServerMutation.mutate(
              { id: editingServer.id, data },
              {
                onSuccess: () => {
                  toast.success(t('aiHub.serverUpdatedToast', { name: data.name }));
                  setServerDialogOpen(false);
                },
                onError: (err) => toast.error(t('aiHub.updateFailed', { message: failMessage(err) })),
              },
            );
          } else {
            createServerMutation.mutate(data, {
              onSuccess: (result) => {
                if (result.status === 'online') {
                  toast.success(t('aiHub.serverCreatedOnlineToast', { name: result.name, tools: result.toolCount ?? 0 }));
                } else {
                  toast.error(t('aiHub.serverCreatedProbeFailToast', { name: result.name, message: result.lastError || t('common.unknown') }));
                }
                setServerDialogOpen(false);
              },
              onError: (err) => toast.error(t('aiHub.createFailed', { message: failMessage(err) })),
            });
          }
        }}
        pending={createServerMutation.isPending || updateServerMutation.isPending}
      />
    </div>
  );
}

/** 设置分区壳：屏版式页头 + 内容（与其它 settings sections 同构） */
export function McpSettingsSection() {
  const { t } = useTranslation();
  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-6 py-8">
      {/* 页头（screens 安静形态） */}
      <header className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-1 flex size-6 shrink-0 items-center justify-center rounded-md bg-accent-purple/10 text-accent-purple">
            <Server className="size-4" />
          </span>
          <div className="min-w-0">
            <h1 className="text-2xl font-medium leading-normal text-foreground">
              {t('aiHub.mcpServers')}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">{t('aiHub.externalMcpDesc')}</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <FavoriteToggle label={t('aiHub.mcpServers').trim()} />
        </div>
      </header>
      <McpTab />
    </div>
  );
}
