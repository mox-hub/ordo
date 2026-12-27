/* affectUI screens/kanban.tsx @32459ff · 由 scripts/sync-affectui-screens.mjs 生成 */
import type { KeyboardEvent, ReactNode } from 'react';
import { HugeiconsIcon as Icon } from '@hugeicons/react';
import { BubbleChatIcon, Attachment01Icon } from '@hugeicons/core-free-icons';

export type KanbanColumn = { id: string; label: string; tone: "low" | "medium" | "high" | "done" };
export type KanbanStatus = "review" | "attention" | "progress" | "fixed";

/* ---------- Small marks ---------- */

/** Priority as three small bars – one, two or three of them filled; done is a check */
export const Priority = ({ tone }: { tone: KanbanColumn["tone"] }) =>
  tone === "done" ? (
    <svg className="ui-kbn-mark ui-kbn-mark--done" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ) : (
    <svg className="ui-kbn-mark" data-tone={tone} viewBox="0 0 16 16" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <rect key={i} x={2.5 + i * 4} y={10 - i * 3} width="3" height={3.5 + i * 3} rx="1" data-on={i < { low: 1, medium: 2, high: 3 }[tone] || undefined} />
      ))}
    </svg>
  );

/** Status: a small ring that fills like progress – half for review and work, a dot when fixed, a triangle when it needs attention */
export const StatusMark = ({ status }: { status: KanbanStatus }) =>
  status === "attention" ? (
    <svg className="ui-kbn-status" data-status={status} viewBox="0 0 14 14" aria-hidden="true">
      <path d="M7 2.2 12.4 11.4H1.6Z" fill="currentColor" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
    </svg>
  ) : (
    <svg className="ui-kbn-status" data-status={status} viewBox="0 0 14 14" aria-hidden="true">
      {status === "fixed" ? (
        <circle cx="7" cy="7" r="3.5" fill="currentColor" />
      ) : (
        <>
          <circle cx="7" cy="7" r="5.4" fill="none" stroke="currentColor" strokeWidth="1.5" opacity="0.3" />
          <path d={status === "review" ? "M7 3.4A3.6 3.6 0 0 1 7 10.6Z" : "M7 3.4A3.6 3.6 0 0 1 10.6 7H7Z"} fill="currentColor" />
        </>
      )}
    </svg>
  );

/** Arrow keys move between the buttons of a tab list or radio group and pick the one they land on */
export const arrowPick = (e: KeyboardEvent<HTMLElement>) => {
  const keys = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"];
  if (!keys.includes(e.key)) return;
  const list = [...e.currentTarget.querySelectorAll<HTMLButtonElement>("button")];
  const at = list.indexOf(document.activeElement as HTMLButtonElement);
  const next = e.key === "Home" ? 0 : e.key === "End" ? list.length - 1 : (at + (e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 1) + list.length) % list.length;
  e.preventDefault();
  list[next]?.focus();
  list[next]?.click();
};

const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const count = (n: number) => (Math.abs(n) >= 1000 ? compact.format(n) : String(n));

type Card = {
  id: string; title: string; description?: string; comments?: number; attachments?: number;
};
export function KanbanFooter({card, state, commentLabel, fileLabel}: {
  card: Card; state: ReactNode; commentLabel: string; fileLabel: string;
}) {
  return (
      <span className="ui-kbn-card__foot">
        {state}
        <span className="ui-kbn-card__counts">
          {card.comments !== undefined && (
            <span title={commentLabel}>
              <Icon icon={BubbleChatIcon} size={13} />
              {count(card.comments)}
            </span>
          )}
          {card.attachments !== undefined && (
            <span title={fileLabel}>
              <Icon icon={Attachment01Icon} size={13} />
              {count(card.attachments)}
            </span>
          )}
        </span>
      </span>
    );
}

export function KanbanCardBody({card, column, empty, children}: {
  card: Card; column: Pick<KanbanColumn,'tone'>; empty: string; children: ReactNode;
}) {
  return <article className="ui-kbn-card" data-card={card.id}>
        <b className="ui-kbn-card__title">
          <Priority tone={column.tone} />
          <span title={card.title}>{card.title}</span>
        </b>
        {/* Always there, so a card without detail keeps the same height */}
        <p className="ui-kbn-card__text" data-empty={!card.description || undefined} title={card.description || undefined}>
          {card.description || empty}
        </p>
    {children}
  </article>;
}

export function KanbanColumnHead({column, mark, size}: {
  column: Pick<KanbanColumn,'label'>; mark: ReactNode; size: number;
}) {
  return (
                  <header className="ui-kbn-col__head">
                    {mark}
                    <h3 className="ui-kbn-col__label" title={column.label}>
                      {column.label}
                    </h3>
                    {<span className="ui-kbn-col__count">{size}</span>}
                  </header>
  );
}

export function KanbanListRow({card, number, children}: {
  card: Card; number: ReactNode; children: ReactNode;
}) {
  return <>
                      <span className="ui-kbn-row__id">{number}</span>
                      <b className="ui-kbn-row__title" title={card.title}>
                        {card.title}
                      </b>
                      {card.description && (
                        <span className="ui-kbn-row__text" title={card.description}>
                          {card.description}
                        </span>
                      )}
                      <span className="ui-kbn-row__end">{children}</span>
  </>;
}

export function KanbanIssue({label, children, sidebar}: {
  label: string; children: ReactNode; sidebar?: ReactNode;
}) {
  return (
    <div className="ui-kbn-issue" tabIndex={-1} aria-label={label} data-wide={!sidebar || undefined}>
      <div className="ui-kbn-issue__main ui-as-rise">
        {children}
      </div>
      {sidebar}
    </div>
  );
}

export function KanbanProperties({label, heading, children, meta}: {
  label: string; heading: ReactNode; children: ReactNode; meta?: ReactNode;
}) {
  return (
      <aside className="ui-kbn-props ui-as-rise" aria-label={label}>
        <span className="ui-kbn-props__title">{heading}</span>
        <dl>
          {children}
        </dl>
        {meta && <span className="ui-kbn-props__meta">{meta}</span>}
      </aside>
  );
}
