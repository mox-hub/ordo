// Mock 模式角标（宪法 §9.3）：mock 模式下全局显性化，避免评审时误判数据来源
// 批 14（affectui 清偿退役）迁移：原 `components/ui/mock-badge.tsx`（依赖主仓 mock
// 系统的留置实体）——ui/ 目录随收口退役，实体平移 shared/components（tab-bar 先例）。
import { FlaskConical } from 'lucide-react';
import { isMockModeEnabled } from '@/mocks';

export function MockBadge() {
  if (!isMockModeEnabled()) return null;
  return (
    <div className="fixed bottom-3 left-3 z-modal inline-flex items-center gap-1.5 rounded-full border border-accent-yellow/40 bg-accent-yellow/10 px-2.5 py-1 text-2xs font-medium text-accent-yellow shadow-xs">
      <FlaskConical className="h-3 w-3" />
      MOCK
    </div>
  );
}
