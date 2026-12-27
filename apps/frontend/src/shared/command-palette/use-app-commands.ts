import { useMemo } from 'react';
import { useAuth } from '@/modules/auth/hooks/use-auth';
import { useAppStore } from '@/infrastructure/store/app-store';
import { type CommandPaletteItem } from '@/shared/command-palette/command-palette-provider';
import { commandEntries, COMMAND_GROUP_LABEL_KEYS, type CommandActionId } from '@/shared/command-palette/commands';
import { OPEN_COMMAND_PALETTE_EVENT } from '@/shared/command-palette/command-palette-provider';
import { getEntityIcon } from '@/shared/entity-icons/entity-icons';
import { useTheme } from '@/shared/theme/theme-context';
import { PAGE_REGISTRY } from '@/shared/layout/page-registry';
import { useGlobalHotkey } from '@/shared/hotkeys/use-global-hotkey';
import { useHotkeyStore, getEffectiveCombo } from '@/shared/hotkeys/hotkey-store';
import { formatComboForDisplay } from '@/shared/hotkeys/hotkey-utils';
import { useTranslation } from '@/hooks/useTranslation';

/** 主界面与全屏设置使用同一组命令和权限过滤，订阅设备级快捷键配置。 */
export function useAppCommands() {
  const { t } = useTranslation();
  const { roles, logout } = useAuth();
  const { resolvedMode, toggleTheme } = useTheme();
  const overrides = useHotkeyStore((state) => state.overrides);
  const isAdminRole = roles.some((role) => role.scopeType === 'global' && role.role === 'admin');

  useGlobalHotkey('create-dialog', () => {
    if (!document.querySelector('dialog[open]')) useAppStore.getState().openCreateDialog({ type: 'task' });
  });

  // 命令面板注册表：条目声明在 shared/command-palette/commands.ts（i18n key + 动作 id），
  // 这里负责翻译时点（t() 把 labelKey/groupKey 映射成已翻译字符串）与运行时动作绑定
  const commandActions = useMemo<Record<CommandActionId, () => void>>(
    () => ({
      toggleTheme: () => toggleTheme(),
      // 全局搜索（v0.7.4 悬浮化）：与面板热键同一路径，打开同一命令面板
      openGlobalSearch: () => window.dispatchEvent(new CustomEvent(OPEN_COMMAND_PALETTE_EVENT)),
      logout,
    }),
    [logout, toggleTheme],
  );

  return useMemo<CommandPaletteItem[]>(
    () =>
      commandEntries
        .filter((entry) => !entry.adminOnly || isAdminRole)
        .map((entry) => ({
          id: entry.id,
          label: t(
            entry.darkModeLabelKey && resolvedMode === 'dark'
              ? entry.darkModeLabelKey
              : entry.labelKey,
          ),
          keywords: entry.keywords,
          // hotkeyId 优先：从快捷键注册表解析当前生效键（含用户自定义）
          shortcut: entry.hotkeyId
            ? formatComboForDisplay(overrides[entry.hotkeyId] ?? getEffectiveCombo(entry.hotkeyId) ?? '').join(' ').trim() || undefined
            : entry.shortcut,
          group: t(COMMAND_GROUP_LABEL_KEYS[entry.group]),
          to: entry.to,
          // 实体命令经 entity-icons 注册表解析（单一图标真相源），动作命令用自带 lucide 图标
          icon: entry.entity
            ? getEntityIcon(entry.entity).icon
            : (entry.icon ?? undefined),
          // 品牌彩色（page-registry 唯一真相源），命令面板图标着色与侧边栏同源
          iconColor: entry.to ? PAGE_REGISTRY[entry.to]?.color : undefined,
          // 创建类命令：直接唤起统一创建面板（app-store 全局实例）
          onSelect: entry.createType
            ? () => useAppStore.getState().openCreateDialog({ type: entry.createType })
            : entry.action
              ? commandActions[entry.action]
              : undefined,
        })),
    [commandActions, isAdminRole, resolvedMode, t, overrides],
  );
}
