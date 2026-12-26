import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { UserRound, KeyRound, Pencil } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/aui/button';
import { TextField, TextField as Input } from '@/components/aui/text-field';
import { FormField } from '@/components/aui/form-field';
import { Select } from '@/components/aui/select';
import { AvatarPickerField } from '@/components/aui/o-avatar-picker-field';
import { Dialog } from '@/components/aui/dialog';
import { FavoriteToggle } from '@/shared/components/favorite-toggle';
import { toast } from '@/components/aui/toaster';
import { useAppStore } from '@/infrastructure/store/app-store';
import { authApi } from '@/modules/auth/api/auth-api';
import { useAuth } from '@/modules/auth/hooks/use-auth';

/** 常用时区清单（空值 = 不设置）；城市名走 i18n（settings.timezone.*） */
const TIMEZONES: Array<{ value: string; label?: string; labelKey?: string }> = [
  { value: '', label: '—' },
  { value: 'UTC', label: 'UTC' },
  { value: 'Asia/Shanghai', labelKey: 'settings.timezone.shanghai' },
  { value: 'Asia/Hong_Kong', labelKey: 'settings.timezone.hongKong' },
  { value: 'Asia/Singapore', labelKey: 'settings.timezone.singapore' },
  { value: 'Asia/Tokyo', labelKey: 'settings.timezone.tokyo' },
  { value: 'Asia/Seoul', labelKey: 'settings.timezone.seoul' },
  { value: 'Asia/Kolkata', labelKey: 'settings.timezone.mumbai' },
  { value: 'Asia/Dubai', labelKey: 'settings.timezone.dubai' },
  { value: 'Europe/London', labelKey: 'settings.timezone.london' },
  { value: 'Europe/Paris', labelKey: 'settings.timezone.paris' },
  { value: 'Europe/Berlin', labelKey: 'settings.timezone.berlin' },
  { value: 'Europe/Moscow', labelKey: 'settings.timezone.moscow' },
  { value: 'America/New_York', labelKey: 'settings.timezone.newYork' },
  { value: 'America/Chicago', labelKey: 'settings.timezone.chicago' },
  { value: 'America/Denver', labelKey: 'settings.timezone.denver' },
  { value: 'America/Los_Angeles', labelKey: 'settings.timezone.losAngeles' },
  { value: 'Australia/Sydney', labelKey: 'settings.timezone.sydney' },
  { value: 'Pacific/Auckland', labelKey: 'settings.timezone.auckland' },
];

function timezoneLabel(value: string, t: (key: string) => string): string {
  const tz = TIMEZONES.find((item) => item.value === value);
  if (!tz) return value || '—';
  return tz.labelKey ? t(tz.labelKey) : (tz.label ?? tz.value);
}

/** 只读键值行（settings-* 屏行卡形态：label 左 / 值右，发丝分隔） */
function ReadonlyRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-h-11 items-start justify-between gap-6 px-5 py-2.5 text-sm">
      <span className="shrink-0 text-muted-foreground">{label}</span>
      <span className="min-w-0 break-words text-right text-foreground">{value || '—'}</span>
    </div>
  );
}

/** 个人资料设置子页：基本信息（昵称/邮箱/头像/时区）+ 修改密码——常驻只读，编辑走弹窗（F3.6/J14）
 *  批 12 affectui 化：PageShell/SettingsHeader/ui-card 退役 → 屏版式行卡自绘；
 *  e2e 契约（ST01/ST02）逐字保持：只读卡 + 「编辑」/「更新密码」钮 + dialog[open] 内
 *  #profileDisplayName/#currentPassword/#newPassword/#confirmPassword + 保存钮。 */
export function ProfileSettingsSection() {
  const { t } = useTranslation();
  const { currentUser, isLoading } = useAuth();
  const queryClient = useQueryClient();
  const setCurrentUser = useAppStore((s) => s.setCurrentUser);

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [timezone, setTimezone] = useState('');
  const [saving, setSaving] = useState(false);
  const [editOpen, setEditOpen] = useState(false);

  useEffect(() => {
    if (!isLoading && currentUser) {
      setDisplayName(currentUser.displayName ?? '');
      setEmail(currentUser.email ?? '');
      setAvatarUrl(currentUser.avatarUrl ?? null);
      setTimezone(currentUser.timezone ?? '');
    }
  }, [currentUser, isLoading]);

  const handleSave = async () => {
    if (!currentUser) return;
    if (!displayName.trim()) {
      toast.error(t('settings.profileDisplayNameRequired'));
      return;
    }
    setSaving(true);
    try {
      const res = await authApi.updateProfile({
        displayName: displayName.trim(),
        email: email.trim() || undefined,
        avatarUrl: avatarUrl ?? '',
        timezone,
      });
      setCurrentUser(res.user);
      await queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
      toast.success(t('settings.profileSaveSuccess'));
      setEditOpen(false);
    } catch (err) {
      type ApiError = { response?: { data?: { error?: { message?: string } } } };
      const apiError = err as ApiError;
      toast.error(
        apiError.response?.data?.error?.message || t('settings.profileSaveFailed'),
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-6 py-8">
      {/* 页头（screens 安静形态） */}
      <header className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-1 flex size-6 shrink-0 items-center justify-center rounded-md bg-accent-blue/10 text-accent-blue">
            <UserRound className="size-4" />
          </span>
          <div className="min-w-0">
            <h1 className="text-2xl font-medium leading-normal text-foreground">
              {t('settings.profile')}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">{t('settings.profileDesc')}</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <FavoriteToggle label={t('settings.profile').trim()} />
        </div>
      </header>

      {/* 基本资料只读卡（卡头右侧「编辑」开弹窗） */}
      <section aria-label={t('settings.profileBasic')} className="rounded-xl border border-border bg-card">
        <div className="flex items-start justify-between gap-4 border-b border-border/60 px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <UserRound className="size-4 shrink-0 text-accent-blue" />
              <h2 className="text-sm font-medium text-foreground">{t('settings.profileBasic')}</h2>
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">{t('settings.profileBasicDesc')}</p>
          </div>
          <Button size="sm" variant="secondary" onClick={() => setEditOpen(true)} disabled={isLoading}>
            <Pencil className="size-3.5" />
            {t('common.edit')}
          </Button>
        </div>
        <div className="py-1">
          <div className="flex items-center gap-3 px-5 py-3">
            <AvatarPickerField
              value={avatarUrl}
              onValueChange={setAvatarUrl}
              memberType="human"
              disabled
            />
          </div>
          <div className="divide-y divide-border border-t border-border/60">
            <ReadonlyRow label={t('settings.profileDisplayName')} value={currentUser?.displayName ?? ''} />
            <ReadonlyRow label={t('settings.profileEmail')} value={currentUser?.email ?? ''} />
            <ReadonlyRow label={t('settings.profileUsername')} value={currentUser?.username ?? ''} />
            <ReadonlyRow
              label={t('settings.profileTimezone')}
              value={timezoneLabel(currentUser?.timezone ?? '', t)}
            />
          </div>
        </div>
      </section>

      {/* 资料编辑弹窗（F3.6/J14：带显式保存的常驻设置表单迁 Dialog，页面转只读+编辑入口） */}
      <Dialog
        open={editOpen}
        onOpenChange={setEditOpen}
        width={512}
        title={t('settings.profileBasic')}
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button onClick={() => void handleSave()} disabled={saving || isLoading}>
              {saving ? t('settings.saving') : t('settings.saveChanges')}
            </Button>
          </>
        }
      >
          <div className="space-y-4">
            <FormField label={t('settings.profileAvatar')}>
              <AvatarPickerField
                value={avatarUrl}
                onValueChange={setAvatarUrl}
                memberType="human"
                disabled={isLoading}
              />
            </FormField>
            <FormField label={t('settings.profileDisplayName')}>
              <Input
                id="profileDisplayName"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                disabled={isLoading}
              />
            </FormField>
            <FormField label={t('settings.profileEmail')}>
              <Input
                id="profileEmail"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isLoading}
              />
            </FormField>
            <FormField label={t('settings.profileTimezone')}>
              <Select
                value={timezone}
                onChange={(v) => setTimezone(v)}
                options={TIMEZONES.map((tz) => ({
                  value: tz.value,
                  label: tz.labelKey ? t(tz.labelKey) : (tz.label ?? tz.value),
                }))}
                disabled={isLoading}
              />
            </FormField>
          </div>
      </Dialog>

      <PasswordCard />
    </div>
  );
}

/** 修改密码卡片：常驻只读 + 入口按钮，表单在弹窗（独立提交，不随资料保存） */
function PasswordCard() {
  const { t } = useTranslation();
  const [editOpen, setEditOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const closeDialog = () => {
    setEditOpen(false);
    setCurrentPassword('');
    setNewPassword('');
    setConfirm('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast.error(t('settings.profilePasswordTooShort'));
      return;
    }
    if (newPassword !== confirm) {
      toast.error(t('settings.profilePasswordMismatch'));
      return;
    }
    setSubmitting(true);
    try {
      await authApi.changePassword({ currentPassword, newPassword });
      toast.success(t('settings.profilePasswordSuccess'));
      closeDialog();
    } catch (err) {
      type ApiError = { response?: { data?: { error?: { message?: string } } } };
      const apiError = err as ApiError;
      toast.error(
        apiError.response?.data?.error?.message ||
          t('settings.profilePasswordFailed'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <section aria-label={t('settings.profilePassword')} className="rounded-xl border border-border bg-card">
        <div className="flex items-start justify-between gap-4 px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <KeyRound className="size-4 shrink-0 text-accent-yellow" />
              <h2 className="text-sm font-medium text-foreground">{t('settings.profilePassword')}</h2>
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">{t('settings.profilePasswordDesc')}</p>
          </div>
          <Button size="sm" variant="secondary" onClick={() => setEditOpen(true)}>
            <KeyRound className="size-3.5" />
            {t('settings.profilePasswordSubmit')}
          </Button>
        </div>
      </section>

      {/* 修改密码弹窗（F3.6/J14） */}
      <Dialog
        open={editOpen}
        onOpenChange={(open) => {
          if (!open) closeDialog();
          else setEditOpen(true);
        }}
        width={448}
        title={t('settings.profilePassword')}
        footer={
          <>
            <Button type="button" variant="ghost" onClick={closeDialog}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" form="password-change-form" disabled={submitting}>
              {submitting ? '…' : t('settings.profilePasswordSubmit')}
            </Button>
          </>
        }
      >
          <form id="password-change-form" onSubmit={handleSubmit} className="space-y-4">
            <FormField label={t('settings.profileCurrentPassword')}>
              <TextField
                type="password"
                id="currentPassword"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
                autoComplete="current-password"
              />
            </FormField>
            <FormField label={t('settings.profileNewPassword')}>
              <TextField
                type="password"
                id="newPassword"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                minLength={8}
                autoComplete="new-password"
              />
            </FormField>
            <FormField label={t('settings.profileConfirmPassword')}>
              <TextField
                type="password"
                id="confirmPassword"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                required
                minLength={8}
                autoComplete="new-password"
              />
            </FormField>
          </form>
      </Dialog>
    </>
  );
}
