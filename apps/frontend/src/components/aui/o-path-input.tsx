/**
 * o-path-input —— 绝对路径输入件（aui 自建件，D3 登记制，批 10）。
 *
 * 来源：affectui screens 化（批 10）——semantic/path-input 为冻结件，领地内
 * （workspace 新建向导）不得再消费 semantic/，故按 semantic/path-input.tsx 同构
 * 建立本件：展示与验证状态机仍在 @mox-hub/patterns（唯一真相），本件只注入
 * Electron 壳选择器（pick）与 react-i18next 文案，与旧件行为逐字等价。
 * 后续 settings / git 域的 PathInput 消费（同为 semantic 冻结件）迁移时可直接改挂本件。
 */
import { useTranslation } from 'react-i18next';
import {
  PathInput as PatternPathInput,
  type PathInputProps,
  type PathPickRequest,
} from '@mox-hub/patterns/components/path-input';
import type { PatternTranslate } from '@mox-hub/patterns/lib/translate';
import { invoke, isDesktopShellAvailable } from '@/shared/types/electron-api';

export type { PathCheckResult, PathInputProps } from '@mox-hub/patterns/components/path-input';

async function pickWithDesktopShell(request: PathPickRequest): Promise<string | null> {
  const result = await invoke<{ path: string | null }>(
    request.kind === 'file' ? 'choose_file' : 'choose_directory',
    { title: request.title, filters: request.filters },
  );
  return result.path ?? null;
}

export function OPathInput(props: PathInputProps) {
  const { t } = useTranslation();
  const translate: PatternTranslate = (key, fallbackOrOptions) =>
    typeof fallbackOrOptions === 'string'
      ? t(key, fallbackOrOptions)
      : t(key, fallbackOrOptions as Record<string, unknown>);
  return (
    <PatternPathInput
      {...props}
      pick={props.pick ?? (isDesktopShellAvailable() ? pickWithDesktopShell : undefined)}
      translate={props.translate ?? translate}
    />
  );
}
