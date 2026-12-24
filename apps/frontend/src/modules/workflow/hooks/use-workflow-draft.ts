import { useMutation } from '@tanstack/react-query';

/**
 * 工作流草拟（CAP-A-12 切片④）：自然语言描述 → workflow-draft 静默场景
 * 生成 definition 草稿（name/description/steps），进画布编辑器人工修改后保存。
 * 内置 AI 已随定位重审退役（2026-12）：工作流模块冻结保留（路由已摘、入口隐藏），
 * 草拟通道不再可用，mutationFn 恒抛错；parseWorkflowDraft 保留供历史草稿收敛。
 */

export interface WorkflowDraft {
  name: string;
  description: string;
  steps: Array<Record<string, unknown>>;
}

/** 防御性收敛模型输出：形状不对整单拒绝，绝不出半截草稿 */
export function parseWorkflowDraft(data: Record<string, unknown>): WorkflowDraft | null {
  const name = typeof data.name === 'string' ? data.name.trim() : '';
  const steps = Array.isArray(data.steps)
    ? (data.steps as unknown[]).filter(
        (s): s is Record<string, unknown> =>
          typeof s === 'object' && s !== null && typeof (s as { id?: unknown }).id === 'string',
      )
    : [];
  if (!name || steps.length === 0) return null;
  return {
    name,
    description: typeof data.description === 'string' ? data.description.trim() : '',
    steps,
  };
}

export function useWorkflowDraft() {
  return useMutation({
    mutationFn: async (input: { description: string }): Promise<WorkflowDraft> => {
      void input;
      throw new Error('工作流 AI 草拟已随内置 AI 下线');
      // 原静默场景调用已删（assistantApi.silent('workflow-draft', ...)）
    },
  });
}
