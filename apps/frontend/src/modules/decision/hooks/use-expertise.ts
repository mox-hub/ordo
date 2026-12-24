import { useCallback, useMemo } from 'react';

/** 专长度档位（v2 纪要 §2.1）：按 人 × 领域 的解释密度 */
export type ExpertiseLevel = 'detailed' | 'terse' | 'suppressed';

/** 学习信号：ignored 折叠忽略 / asked 主动追问 / suppress 别再解释 / reset */
export type ExpertiseSignal = 'ignored' | 'asked' | 'suppress' | 'reset';

export interface ExpertiseDomainState {
  domain: string;
  level: ExpertiseLevel;
  ignoreCount: number;
  updatedAt?: string;
}

/**
 * 档位 hook（v2 纪要 §2.1 专长度向量）：level() 供决策卡知识夹层渲染
 * （suppressed 隐藏 / terse 索引 / detailed 完整），feedback() 上报学习信号。
 *
 * ⚠️ ADR-023 断供适配（2026-12-24）：档位原由 memory 模块按 人 × 领域 持久化
 * （GET/POST /memory/expertise），memory 随内置 AI 退役后无后端可供。本 hook 退化为
 * 无后端实现：档位恒 detailed、feedback 不上报、learnable=false（决策卡据此隐藏
 * 「别再解释这类」）。返回形状不变，决策卡其余代码面不动。
 */
export function useExpertise() {
  const level = useCallback((..._args: [domain: string | undefined]): ExpertiseLevel => {
    void _args;
    return 'detailed';
  }, []);
  const feedback = useCallback(
    async (..._args: [domain: string, signal: ExpertiseSignal, context?: string]) => {
      void _args;
    },
    [],
  );
  return useMemo(
    () => ({
      domains: [] as ExpertiseDomainState[],
      level,
      feedback,
      isLoading: false,
      learnable: false,
    }),
    [level, feedback],
  );
}
