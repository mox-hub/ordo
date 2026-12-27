import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/aui/button';
import { Dialog } from '@/components/aui/dialog';
import { DecisionReader, reviewKey, type ResolveAction } from './decision-reader';
import { DecisionReceiptRow } from './decision-receipt';
import type { Decision, DecisionReceiptData } from './types';

export interface DecisionReviewModalProps {
  open: boolean;
  onClose: () => void;
  decisions: Decision[];
  busyId?: string | null;
  onAction: ResolveAction;
  onVisit?: (path: string) => void;
  onRefresh?: () => void;
  onUndo?: (receipt: DecisionReceiptData) => void;
  onReceipt?: (receipt: DecisionReceiptData) => void;
}

export function DecisionReviewModal(props: DecisionReviewModalProps) {
  return props.open ? <ReviewSession {...props} /> : null;
}

/** 本次审阅仅保留开始时的顺序。内容始终用最新投影，已解决的项保留服务端成功凭证。 */
function ReviewSession({
  decisions,
  busyId,
  onAction,
  onClose,
  onVisit,
  onRefresh,
  onReceipt,
  onUndo,
}: DecisionReviewModalProps) {
  const { t } = useTranslation();
  const [ids] = useState(() => decisions.map((d) => d.id));
  const [at, setAt] = useState(0);
  const [receipts, setReceipts] = useState<Record<string, DecisionReceiptData>>({});
  const current = decisions.find((d) => d.id === ids[at]);
  const receipt = receipts[ids[at]];
  return (
    <Dialog
      open
      onOpenChange={(next) => {
        if (!next && !busyId) onClose();
      }}
      title={t('decision.review.modalTitle')}
      width={680}
      closeLabel={t('common.close')}
      footer={
        <div className="flex w-full items-center gap-2">
          <span role="status" className="mr-auto text-xs text-muted-foreground">
            {t('decision.review.progress', { current: at + 1, total: ids.length })}
          </span>
          <Button variant="ghost" disabled={!at || !!busyId} onClick={() => setAt(at - 1)}>
            {t('flat.inPrev')}
          </Button>
          {at < ids.length - 1 ? (
            <Button variant="secondary" disabled={!!busyId} onClick={() => setAt(at + 1)}>
              {t('flat.inNext')}
            </Button>
          ) : (
            <Button variant="secondary" disabled={!!busyId} onClick={onClose}>
              {t('decision.review.backToInbox')}
            </Button>
          )}
        </div>
      }
    >
      <div className="ui-as" data-ai-collab-overlay="">
        <div className="ui-ib ordo-quick">
          <p
            data-decision-live-count=""
            role="status"
            aria-live="polite"
            className={ids.every((id) => receipts[id]) ? '' : 'sr-only'}
          >
            {ids.every((id) => receipts[id])
              ? t('flat.inFinished', { count: ids.length })
              : t('decision.review.progress', { current: at + 1, total: ids.length })}
          </p>
          {receipt ? (
            <div role="status">
              <h2 className="mb-4">{receipt.decision.title}</h2>
              <DecisionReceiptRow
                receipt={receipt}
                onUndo={
                  onUndo && current
                    ? (r) => {
                        onUndo(r);
                        setReceipts((prev) => {
                          const copy = { ...prev };
                          delete copy[r.decision.id];
                          return copy;
                        });
                      }
                    : undefined
                }
              />
            </div>
          ) : current ? (
            <DecisionReader
              key={reviewKey(current)}
              decision={current}
              busy={!!busyId}
              onAction={onAction}
              onVisit={onVisit}
              onRefresh={onRefresh}
              onResolved={(r) => {
                setReceipts((prev) => ({ ...prev, [r.decision.id]: r }));
                onReceipt?.(r);
              }}
            />
          ) : (
            <p role="status">{t('flat.inMissing')}</p>
          )}
        </div>
      </div>
    </Dialog>
  );
}
