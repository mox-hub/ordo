import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RunApprovalsSection } from './run-approvals-section';
import { api } from '@/infrastructure/api-client';
import { toast } from '@/components/aui/toaster';

// i18n mock 仅透传键名，断言直接对着键写（run-isolation-badge.test 同款）
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock('@/infrastructure/api-client', () => ({
  api: { post: vi.fn() },
}));

vi.mock('@/components/aui/toaster', () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}));

const base = {
  id: 'appr1',
  requestedAction: '提交工单「登录链路回归」的验收申请',
  actionType: 'execution_completion',
  riskLevel: 'medium',
  status: 'pending',
  requestedAt: '2026-10-02T00:00:00Z',
};

beforeEach(() => {
  vi.mocked(api.post).mockReset();
  vi.mocked(toast.error).mockClear();
});

describe('RunApprovalsSection（CAP-A-27 审批段 + AI 定级附注 → ApprovalCard 操作件）', () => {
  it('无审批单 → 整段不渲染', () => {
    const { container } = render(<RunApprovalsSection approvals={[]} />);
    expect(container.querySelector('[data-approval-card]')).toBeNull();
  });

  it('待决审批单渲染：requestedAction + 风险徽章（折算档位）+ 统一审阅入口', () => {
    render(<RunApprovalsSection approvals={[{ ...base, riskLevel: 'high_risk' }]} />);

    expect(screen.getByText('提交工单「登录链路回归」的验收申请')).toBeTruthy();
    // 自报风险折算：high_risk → 档 3，档名沿用既有 i18n 键
    expect(screen.getByText('runApprovals.risk.high_risk')).toBeTruthy();
    const card = screen.getByRole('group');
    expect(card.getAttribute('data-risk-tier')).toBe('3');
    expect(screen.getByRole('link').getAttribute('href')).toBe('/app/notifications?decision=approval:appr1');
    expect(screen.queryByRole('button', { name: '拒绝' })).toBeNull();
    // §22.1 可计数：段头有待决数
    expect(screen.getByTitle('待审 1')).toBeTruthy();
  });

  it('metadata.aiJudge 存在 → 渲染 AI 定级附注（高置信不带低置信标注）', () => {
    render(
      <RunApprovalsSection
        approvals={[
          {
            ...base,
            metadata: {
              aiJudge: {
                riskLevel: 'write',
                confidence: 0.92,
                safeToAutoApprove: 0.4,
                advisory: true,
              },
            },
          },
        ]}
      />,
    );

    expect(screen.getByText(/runApprovals\.risk\.write/)).toBeTruthy();
    expect(screen.getByText(/92%/)).toBeTruthy();
    expect(screen.queryByText('runApprovals.lowConfidence')).toBeNull();
  });

  it('低置信（<0.7）→ 显式标注低置信', () => {
    render(
      <RunApprovalsSection
        approvals={[
          {
            ...base,
            metadata: {
              aiJudge: { riskLevel: 'write', confidence: 0.41, advisory: true },
            },
          },
        ]}
      />,
    );

    expect(screen.getByText(/41%/)).toBeTruthy();
    expect(screen.getByText(/runApprovals\.lowConfidence/)).toBeTruthy();
  });

  it('AI 定级与自报不一致 → 渲染偏差提示（双轨对照观察位）', () => {
    render(
      <RunApprovalsSection
        approvals={[
          {
            ...base,
            riskLevel: 'read',
            metadata: {
              aiJudge: { riskLevel: 'high_risk', confidence: 0.9, advisory: true },
            },
          },
        ]}
      />,
    );

    expect(screen.getByText(/runApprovals\.riskMismatch/)).toBeTruthy();
  });

  it('metadata 无 aiJudge → 只渲染审批单本体，无 AI 附注', () => {
    render(<RunApprovalsSection approvals={[{ ...base, metadata: { source: 'manual' } }]} />);

    expect(screen.getByText('提交工单「登录链路回归」的验收申请')).toBeTruthy();
    expect(screen.queryByText(/AI /)).toBeNull();
  });

  it('高风险审批无法在日志中通过快捷键绕过证据与冷却', () => {
    render(<RunApprovalsSection approvals={[{ ...base, riskLevel: 'high_risk' }]} />);
    fireEvent.keyDown(screen.getByRole('group'), { key: 'Enter', ctrlKey: true });
    fireEvent.keyDown(screen.getByRole('group'), { key: 'Escape' });
    expect(api.post).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: '批准' })).toBeNull();
  });

  it('终态审批单渲染为凭证行（approved → 已通过），无操作键', () => {
    const { container } = render(
      <RunApprovalsSection approvals={[{ ...base, status: 'approved' }]} />,
    );

    expect(screen.getByText('runApprovals.statusApproved')).toBeTruthy();
    expect(screen.queryByRole('button', { name: '批准' })).toBeNull();
    expect(container.querySelector('[data-approval-card]')?.getAttribute('data-approval-state')).toBe(
      'approve',
    );
    // 无待决 → 段头不渲染计数徽
    expect(screen.queryByTitle('待审 1')).toBeNull();
  });

  it('系统处置状态（expired）→ neutral 凭证行，不冒充人决', () => {
    const { container } = render(
      <RunApprovalsSection approvals={[{ ...base, status: 'expired' }]} />,
    );

    expect(screen.getByText('runApprovals.statusExpired')).toBeTruthy();
    expect(container.querySelector('[data-approval-card]')?.getAttribute('data-approval-state')).toBe(
      'neutral',
    );
  });

  it('混合状态：待决数只计 pending', () => {
    render(
      <RunApprovalsSection
        approvals={[
          { ...base, id: 'a1', status: 'pending' },
          { ...base, id: 'a2', status: 'approved' },
          { ...base, id: 'a3', status: 'rejected' },
        ]}
      />,
    );
    expect(screen.getByTitle('待审 1')).toBeTruthy();
    expect(screen.getAllByRole('link')).toHaveLength(1);
  });

});
