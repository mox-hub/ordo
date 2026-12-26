// affectui 拷贝件（来源 D:/workspace/affectui/components/commit-trail-clean.tsx @ 快照 32459ff，2026-12-26 批 11 接线；
// 上游为单文件自包含组件，零分叉改动——消费方经 labels prop 注入中文文案，不改件内。登记见 ../aui/README.md）
"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";

/*
 * Commit Trail (Clean) – a branch's history as one quiet trail, in a single self-contained file.
 * Agent Trail's trail, for history: one line per commit with Agent Trail's marker – a tinted disc whose check draws
 * itself, joined by a line that is blue between commits that are in – the message, a colored tag for the kind of
 * change and how long ago. Who wrote it shows when you open a commit (an agent with its pixel mark), together with the
 * hash and Copy, what it changed and the rest of the message. A merge folds the branch it brought in – open it and
 * that branch's commits bend off the trail as small dots. While an agent commits, its marker turns and "Committing"
 * shimmers; when it lands, the check draws itself and the line fills.
 * Clean style: one white card with hairline shadows.
 * The styles are injected below, so no extra files are needed.
 */

export type TrailAuthor = {
  name: string;
  /** An AI agent – drawn with its pixel mark instead of initials */
  agent?: boolean;
  /** An agent's color (its mark) – one agent alone is blue */
  color?: string;
  /** A person's picture – an <img>, round; initials without it */
  avatar?: ReactNode;
};

export type TrailCommit = {
  /** The commit hash – the first 7 characters show */
  id: string;
  message: string;
  author: TrailAuthor;
  /** Written together with – an agent next to a person (or a person next to an agent) */
  coAuthor?: TrailAuthor;
  /** When – ms (Date.now()), a Date or ISO text; any other text is shown as it is */
  time?: number | Date | string;
  /** A tag or release – a small chip after the message */
  tag?: string;
  /** What kind of change – a colored tag on the right: feat, fix, refactor, perf, docs, test, chore, release, merge, or your own */
  kind?: string;
  files?: number;
  added?: number;
  removed?: number;
  /** More of the message – shown when the commit is open */
  body?: string;
  /** A merge: the commits of the branch it brought in, newest first – they fold under it */
  commits?: TrailCommit[];
  /** Still being written – an agent at work; it lands when you drop this */
  pending?: boolean;
};

export type CommitTrailLabels = {
  title: string;
  empty: string;
  committing: string;
  untitled: string;
  copy: string;
  copied: string;
  with: string;
  now: string;
  switchBranch: string;
  /** What a name in a message is, in its hover card */
  file: string;
  branch: string;
  /** "12 commits" in the header, "3 commits" on a merge */
  commits: (n: number) => string;
  /** "6 files" */
  files: (n: number) => string;
  /** The live region – "Claude committed: Fix …" */
  landed: (who: string, message: string) => string;
};

export type CommitTrailProps = {
  commits: TrailCommit[];
  /** Branches to switch between – the switcher shows with two or more */
  branches?: string[];
  branch?: string;
  defaultBranch?: string;
  onBranchChange?: (branch: string) => void;
  /** Which commit is open – one at a time */
  open?: string | null;
  defaultOpen?: string | null;
  onOpenChange?: (id: string | null) => void;
  /** Which merges show their branch's commits */
  expanded?: string[];
  defaultExpanded?: string[];
  onExpandedChange?: (ids: string[]) => void;
  /** Older commits exist – the trail runs on past the last one */
  hasMore?: boolean;
  /** The list scrolls past this height (px) */
  maxHeight?: number;
  /** Dates are written in this locale – set it with your labels */
  locale?: string;
  /** The kinds' names and colors – add your own or rename one: { feat: { label: "New" }, ui: { label: "UI", color: "#ee3e9e" } } */
  kinds?: Record<string, { label?: string; color?: string }>;
  /** More about a name in a message, for its hover card – { "queue.ts": "src/webhooks/queue.ts", "invoice-pdf": "3 commits by Tomás and Claude" } */
  refs?: Record<string, string>;
  labels?: Partial<CommitTrailLabels>;
  className?: string;
};

/** The kinds that come with it – each has its own color variable (--ui-cmtc-kind-feat …), in light and dark */
const KINDS: Record<string, string> = {
  feat: "Feature",
  fix: "Fix",
  refactor: "Refactor",
  perf: "Perf",
  docs: "Docs",
  test: "Tests",
  chore: "Chore",
  release: "Release",
  merge: "Merge",
};

const defaults: CommitTrailLabels = {
  title: "Commits",
  empty: "No commits yet",
  committing: "Committing",
  untitled: "No message",
  copy: "Copy hash",
  copied: "Copied",
  with: "with",
  now: "now",
  switchBranch: "Switch branch",
  file: "File",
  branch: "Branch",
  commits: (n) => `${n} ${n === 1 ? "commit" : "commits"}`,
  files: (n) => `${n} ${n === 1 ? "file" : "files"}`,
  landed: (who, message) => `${who} committed: ${message}`,
};

/* ---------- Helpers ---------- */

const stamp = (t: TrailCommit["time"]) => {
  if (t instanceof Date) return t.getTime();
  if (typeof t === "number") return Number.isFinite(t) ? t : NaN;
  if (typeof t === "string" && /^\d{4}-\d{2}-\d{2}/.test(t)) return Date.parse(t);
  return NaN;
};

/** 4m, 2h, 3d, 1w, 5mo, 2y – text that isn't a date is shown as it is */
function ago(t: TrailCommit["time"], now: number, nowLabel: string) {
  const at = stamp(t);
  if (Number.isNaN(at)) return typeof t === "string" ? t : "";
  const s = Math.max(0, (now - at) / 1000);
  if (s < 45) return nowLabel;
  const m = Math.round(s / 60);
  if (m < 60) return `${Math.max(1, m)}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d`;
  if (d < 30) return `${Math.floor(d / 7)}w`;
  if (d < 365) return `${Math.floor(d / 30)}mo`;
  return `${Math.floor(d / 365)}y`;
}

const when = (t: TrailCommit["time"], locale: string) => {
  const at = stamp(t);
  if (Number.isNaN(at)) return typeof t === "string" ? t : "";
  return new Date(at).toLocaleString(locale, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
};


const count = (n: unknown) => (typeof n === "number" && Number.isFinite(n) && n >= 0 ? Math.round(n) : null);
const fmt = (n: number) => n.toLocaleString("en-US");

const clean = (commits: unknown, depth = 0): TrailCommit[] =>
  (Array.isArray(commits) ? commits : [])
    .filter((c): c is TrailCommit => !!c && typeof c === "object" && typeof (c as TrailCommit).id === "string" && !!(c as TrailCommit).id)
    .map((c) => ({
      ...c,
      message: String(c.message ?? "").replace(/\s+/g, " ").trim(),
      author: c.author && typeof c.author === "object" ? { ...c.author, name: String(c.author.name ?? "").trim() } : { name: "" },
      // One level of branches – a branch inside a branch shows flat
      commits: depth === 0 ? clean(c.commits, 1) : undefined,
    }));

/** The time now, every 30 seconds – "now" turns into "1m" on its own */
/** Touch screens get taller rows – the same media query the styles use */
const TOUCH = "(hover: none) and (pointer: coarse)";
function useTouch() {
  const [touch, setTouch] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia(TOUCH);
    const on = () => setTouch(mq.matches);
    on();
    mq.addEventListener?.("change", on);
    return () => mq.removeEventListener?.("change", on);
  }, []);
  return touch;
}

function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

/* ---------- Pieces ---------- */

/** An agent's own 3×3 pattern, mirrored left to right, from its name – never fewer than five squares */
const pattern = (id: string) => {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  for (let k = 0; k < 64; k++) {
    const bits = (h >> (k % 26)) & 63;
    const cells = [0, 1, 2].flatMap((r) => {
      const a = (bits >> (r * 2)) & 1;
      const b = (bits >> (r * 2 + 1)) & 1;
      return [a, b, a];
    });
    if (cells.filter(Boolean).length >= 5) return cells;
    h = (h * 1103515245 + 12345) >>> 0;
  }
  return [1, 0, 1, 0, 1, 0, 1, 0, 1];
};

/** An agent's pixel mark in its color – the same one as in Collaboration Stream */
function Mark({ who }: { who: TrailAuthor }) {
  return (
    <span className="ui-cmtc__mark" style={who.color ? ({ "--ui-cmtc-mark": who.color } as CSSProperties) : undefined} aria-hidden="true">
      {pattern(who.name || "agent").map((on, i) => (
        <i key={i} data-on={on ? "" : undefined} />
      ))}
    </span>
  );
}

/** A name in an open commit – an agent's pixel mark before it, or your own icon or symbol for a person */
function Name({ who }: { who: TrailAuthor }) {
  return (
    <span className="ui-cmtc__name">
      {who.agent ? <Mark who={who} /> : who.avatar ? <span className="ui-cmtc__icon" aria-hidden="true">{who.avatar}</span> : null}
      {who.name || "—"}
    </span>
  );
}

/** The marker on the trail, as in Agent Trail: a tinted disc whose check draws itself – a turning arc while it's written */
function Marker({ pending }: { pending?: boolean }) {
  if (pending)
    return (
      <span className="ui-cmtc__marker" data-kind="running" aria-hidden="true">
        <svg viewBox="0 0 16 16" width="16" height="16">
          <circle className="ui-cmtc__track" cx="8" cy="8" r="6.25" />
          <circle className="ui-cmtc__arc" cx="8" cy="8" r="6.25" pathLength={40} />
        </svg>
      </span>
    );
  return (
    <span className="ui-cmtc__marker" data-kind="done" aria-hidden="true">
      <svg viewBox="0 0 16 16" width="16" height="16">
        <path d="M5 8.3L7 10.2L11 6" pathLength={1} />
      </svg>
    </span>
  );
}

/** A colored tag for the kind of change – the built-in ones have their own color, your own kinds bring theirs (gray without) */
function Kind({ kind, kinds }: { kind: string; kinds?: Record<string, { label?: string; color?: string }> }) {
  const key = kind.trim().toLowerCase();
  const own = kinds?.[key];
  const label = own?.label ?? KINDS[key] ?? kind;
  const color = own?.color ?? (KINDS[key] ? `var(--ui-cmtc-kind-${key})` : "var(--ui-cmtc-muted)");
  return (
    <span className="ui-cmtc__kind" title={label} style={{ "--ui-cmtc-k": color } as CSSProperties}>
      <bdi>{label}</bdi>
    </span>
  );
}

const Icon = ({ d, size = 14 }: { d: string[]; size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {d.map((p) => (
      <path key={p} d={p} />
    ))}
  </svg>
);
/* Hugeicons Free (MIT): copy-01, tick-02, arrow-down-01 */
const COPY = [
  "M7.5 14.5C7.5 11.2002 7.5 9.55025 8.52513 8.52513C9.55025 7.5 11.2002 7.5 14.5 7.5C17.7998 7.5 19.4497 7.5 20.4749 8.52513C21.5 9.55025 21.5 11.2002 21.5 14.5C21.5 17.7998 21.5 19.4497 20.4749 20.4749C19.4497 21.5 17.7998 21.5 14.5 21.5C11.2002 21.5 9.55025 21.5 8.52513 20.4749C7.5 19.4497 7.5 17.7998 7.5 14.5Z",
  "M7.5 16.5C6.10355 16.5 5.40533 16.5 4.84402 16.3036C3.83866 15.9518 3.0482 15.1613 2.69641 14.156C2.5 13.5947 2.5 12.8964 2.5 11.5V9.5C2.5 6.20017 2.5 4.55025 3.52513 3.52513C4.55025 2.5 6.20017 2.5 9.5 2.5H11.5C12.8964 2.5 13.5947 2.5 14.156 2.69641C15.1613 3.0482 15.9518 3.83866 16.3036 4.84402C16.5 5.40533 16.5 6.10355 16.5 7.5",
];
const TICK = ["M5 14L8.5 17.5L19 6.5"];
/* Hugeicons Free (MIT): git-branch, file-01 – for names in a message */
const BRANCH = ["M7 19H13C15.8284 19 17.2426 19 18.1213 18.1213C19 17.2426 19 15.8284 19 13V10M19 10C19.7002 10 21.0085 11.9943 21.5 12.5M19 10C18.2998 10 16.9915 11.9943 16.5 12.5", "M5 7L5 17", "M7 5a2 2 0 1 1-4 0a2 2 0 1 1 4 0", "M21 5a2 2 0 1 1-4 0a2 2 0 1 1 4 0", "M7 19a2 2 0 1 1-4 0a2 2 0 1 1 4 0"];
const FILE = [
  "M8 7L16 7",
  "M8 11L12 11",
  "M13 21.5V21C13 18.1716 13 16.7574 13.8787 15.8787C14.7574 15 16.1716 15 19 15H19.5M20 13.3431V10C20 6.22876 20 4.34315 18.8284 3.17157C17.6569 2 15.7712 2 12 2C8.22877 2 6.34315 2 5.17157 3.17157C4 4.34314 4 6.22876 4 10L4 14.5442C4 17.7892 4 19.4117 4.88607 20.5107C5.06508 20.7327 5.26731 20.9349 5.48933 21.1139C6.58831 22 8.21082 22 11.4558 22C12.1614 22 12.5141 22 12.8372 21.886C12.9044 21.8623 12.9702 21.835 13.0345 21.8043C13.3436 21.6564 13.593 21.407 14.0919 20.9081L18.8284 16.1716C19.4065 15.5935 19.6955 15.3045 19.8478 14.9369C20 14.5694 20 14.1606 20 13.3431Z",
];

/** A message as text – `names` lose their backticks (titles, screen readers) */
const plain = (message: string) => message.replace(/`([^`]+)`/g, "$1");

/**
 * A message, with each `name` in backticks as a light chip: a file (it has an extension) with the file icon, anything
 * else – a branch – with the branch icon
 */
const isFile = (name: string) => /\.[a-z0-9]{1,6}$/i.test(name);

function Message({ text, onHover }: { text: string; onHover?: (name: string, el: HTMLElement | null) => void }) {
  const parts = text.split(/`([^`]+)`/g);
  return (
    <>
      {parts.map((part, i) =>
        i % 2 ? (
          <span
            key={i}
            className="ui-cmtc__ref"
            onPointerEnter={(e) => e.pointerType === "mouse" && onHover?.(part, e.currentTarget)}
            onPointerLeave={() => onHover?.(part, null)}
          >
            <Icon d={isFile(part) ? FILE : BRANCH} size={11} />
            <span className="ui-cmtc__ref-name">{part}</span>
          </span>
        ) : (
          part
        ),
      )}
    </>
  );
}
const CHEVRON = ["M18 9.00005C18 9.00005 13.5811 15 12 15C10.4188 15 6 9 6 9"];

/* ---------- Component ---------- */

export function CommitTrail({
  commits,
  branches,
  branch: branchProp,
  defaultBranch,
  onBranchChange,
  open: openProp,
  defaultOpen = null,
  onOpenChange,
  expanded: expandedProp,
  defaultExpanded = [],
  onExpandedChange,
  hasMore = false,
  maxHeight,
  locale = "en-US",
  kinds,
  refs,
  labels: labelsProp,
  className,
}: CommitTrailProps) {
  const labels: CommitTrailLabels = { ...defaults, ...labelsProp };
  const list = clean(commits);
  const uid = useId();
  const now = useNow();
  const touch = useTouch();
  const rootRef = useRef<HTMLDivElement>(null);

  // A name in a message: after a short rest on it, a small card about it floats above – in the top layer, so no row,
  // card or scroller cuts it
  const [tip, setTip] = useState<{ name: string; el: HTMLElement } | null>(null);
  // The light runs up the trail into a commit being written – only over the last stretch, from the newest commit that
  // is in; every line between two checks stays blue
  const sparkRows = (i: number) => {
    let k = 0;
    for (let j = i + 1; j < list.length && k < 1; j++) {
      k++;
      const x = list[j];
      if (x.pending || (x.commits?.length && expanded.includes(x.id)) || openId === x.id) break;
    }
    return k;
  };
  const tipTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const hover = (name: string, el: HTMLElement | null) => {
    clearTimeout(tipTimer.current);
    if (!el) return setTip(null);
    tipTimer.current = setTimeout(() => setTip({ name, el }), 400);
  };
  useEffect(() => () => clearTimeout(tipTimer.current), []);

  const [openState, setOpenState] = useState<string | null>(defaultOpen);
  const openId = openProp !== undefined ? openProp : openState;
  const setOpen = (id: string | null) => {
    if (openProp === undefined) setOpenState(id);
    onOpenChange?.(id);
  };

  const [expandedState, setExpandedState] = useState<string[]>(defaultExpanded);
  const expanded = expandedProp ?? expandedState;
  const toggle = (id: string) => {
    const next = expanded.includes(id) ? expanded.filter((x) => x !== id) : [...expanded, id];
    if (expandedProp === undefined) setExpandedState(next);
    onExpandedChange?.(next);
  };

  const branchList = (branches ?? []).filter((b) => typeof b === "string" && b);
  const [branchState, setBranchState] = useState(defaultBranch ?? branchList[0] ?? "");
  const branch = branchProp ?? branchState;
  const pickBranch = (b: string) => {
    if (branchProp === undefined) setBranchState(b);
    onBranchChange?.(b);
  };

  // Which commits were there from the start – rows that come later slide in; a commit that lands is announced.
  // Another branch is a new list, not new commits.
  const seen = useRef<Set<string> | null>(null);
  const shown = useRef(branch);
  const known = shown.current === branch ? seen.current : null;
  const [announce, setAnnounce] = useState("");
  const settled = useRef(new Map<string, boolean>());
  useEffect(() => {
    const before = settled.current;
    const first = seen.current === null || shown.current !== branch;
    shown.current = branch;
    seen.current = new Set([...(first ? [] : (seen.current ?? [])), ...list.map((c) => c.id)]);
    const landed = list.find((c, i) => !c.pending && (before.get(c.id) === true || (!first && !before.has(c.id) && i === 0)));
    settled.current = new Map(list.map((c) => [c.id, !!c.pending]));
    if (first || !landed) return;
    setAnnounce(labels.landed(landed.author.name, plain(landed.message) || labels.untitled));
  });

  // The open commit went away: close it
  const all = list.flatMap((c) => [c, ...(c.commits ?? [])]);
  useEffect(() => {
    if (openId && !all.some((c) => c.id === openId && !c.pending)) setOpen(null);
  });

  // ↑ ↓ Home End between the rows you can see, Esc closes what's open
  const rows = () => [...(rootRef.current?.querySelectorAll<HTMLButtonElement>("[data-cmtc-row]") ?? [])].filter((el) => !el.closest("[inert]"));
  const onKey = (e: KeyboardEvent<HTMLButtonElement>, close?: () => void) => {
    const visible = rows();
    const i = visible.indexOf(e.currentTarget);
    let to = -1;
    if (e.key === "ArrowDown") to = Math.min(visible.length - 1, i + 1);
    else if (e.key === "ArrowUp") to = Math.max(0, i - 1);
    else if (e.key === "Home") to = 0;
    else if (e.key === "End") to = visible.length - 1;
    else if (e.key === "Escape" && close) {
      e.preventDefault();
      close();
      return;
    }
    if (to < 0) return;
    e.preventDefault();
    visible[to]?.focus();
  };

  const total = all.filter((c) => !c.pending).length;
  const style = maxHeight ? ({ "--ui-cmtc-max": `${maxHeight}px` } as CSSProperties) : undefined;

  return (
    <>
      <style href="ui-commit-trail-clean" precedence="default">
        {css}
      </style>
      <div ref={rootRef} className={["ui-cmtc", className].filter(Boolean).join(" ")} data-open={openId ? "" : undefined}>
        <div className="ui-cmtc__head">
          {branchList.length > 1 ? (
            <BranchMenu branches={branchList} branch={branch} onPick={pickBranch} label={labels.switchBranch} />
          ) : (
            <span className="ui-cmtc__branch" data-static="">
              <span className="ui-cmtc__branch-name" dir="auto">
                {branch || labels.title}
              </span>
            </span>
          )}
          <span className="ui-cmtc__count" dir="auto">
            {labels.commits(total)}
          </span>
        </div>
        {list.length ? null : <p className="ui-cmtc__empty">{labels.empty}</p>}
        <div className="ui-cmtc__scroll" style={style} hidden={!list.length}>
          <ol className="ui-cmtc__list" aria-label={branch ? `${labels.title} – ${branch}` : labels.title} data-more={hasMore || undefined}>
            {list.map((c, i, all) => {
              const subs = c.commits ?? [];
              const isMerge = subs.length > 0;
              const isOpen = openId === c.id && !c.pending && !isMerge;
              const isExpanded = isMerge && expanded.includes(c.id);
              const enter = !!known && !known.has(c.id);
              // The trail above and below the marker – blue between two commits that are in, gray next to one still written
              const prev = list[i - 1];
              const next = list[i + 1];
              // As in Agent Trail, the light runs on a gray line: the stretch it climbs stays gray while the commit is being
              // written, and fills blue when it lands
              const p = all.findIndex((x) => x.pending);
              const reach = p >= 0 ? sparkRows(p) : 0;
              const climbs = (j: number) => p >= 0 && j >= p && j < p + reach;
              const lineIn = !prev ? undefined : prev.pending || c.pending || climbs(i - 1) ? "off" : "on";
              const lineOut = !next && !hasMore ? undefined : c.pending || next?.pending || climbs(i) ? "off" : "on";
              const name = c.author.name || "—";
              const by = c.coAuthor ? `${name} ${labels.with} ${c.coAuthor.name}` : name;
              const sub = `${uid}-${i}`;

              const body = (
                <>
                  <Marker pending={c.pending} />
                  {/* Text in its own direction (<bdi>), the spacing in the list's – so a right-to-left list keeps its gaps */}
                  <span className="ui-cmtc__msg" title={plain(c.message) || labels.untitled} data-untitled={c.message ? undefined : ""}>
                    <bdi>{c.message ? <Message text={c.message} onHover={hover} /> : c.pending ? labels.committing : labels.untitled}</bdi>
                  </span>
                  <span className="ui-cmtc__sr">{` – ${by}`}</span>
                  {c.tag ? (
                    <span className="ui-cmtc__tag" title={c.tag}>
                      <bdi>{c.tag}</bdi>
                    </span>
                  ) : null}
                  {isMerge ? (
                    <>
                      <span className="ui-cmtc__fold">
                        <Icon d={CHEVRON} size={12} />
                      </span>
                      <span className="ui-cmtc__sr">{`, ${labels.commits(subs.length)}`}</span>
                    </>
                  ) : null}
                  {c.kind && !c.pending ? <Kind kind={c.kind} kinds={kinds} /> : null}
                  <span className="ui-cmtc__time">
                    <bdi>{c.pending ? <span className="ui-cmtc__status">{labels.committing}</span> : ago(c.time, now, labels.now)}</bdi>
                  </span>
                </>
              );

              return (
                <li
                  key={c.id}
                  className="ui-cmtc__item"
                  data-in={lineIn}
                  data-out={lineOut}
                  data-open={isOpen || undefined}
                  data-expanded={isExpanded || undefined}
                  data-pending={c.pending || undefined}
                  data-enter={enter || undefined}
                  style={{ "--ui-cmtc-i": Math.min(i, 12) } as CSSProperties}
                >
                  {c.pending ? <Spark rows={sparkRows(i)} row={touch ? ROW_TOUCH : ROW} /> : null}
                  {c.pending ? (
                    <div className="ui-cmtc__row" role="group" aria-label={`${name}: ${labels.committing} – ${plain(c.message)}`} title={by}>
                      {body}
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="ui-cmtc__row"
                      data-cmtc-row=""
                      title={by}
                      aria-expanded={isMerge ? isExpanded : isOpen}
                      aria-controls={sub}
                      onClick={() => (isMerge ? toggle(c.id) : setOpen(isOpen ? null : c.id))}
                      onKeyDown={(e) => onKey(e, isMerge ? (isExpanded ? () => toggle(c.id) : undefined) : isOpen ? () => setOpen(null) : undefined)}
                    >
                      {body}
                    </button>
                  )}
                  {isMerge ? (
                    <>
                      <span className="ui-cmtc__wire" aria-hidden="true">
                        <svg className="ui-cmtc__bend" viewBox="0 0 28 14" width="28" height="14">
                          <path d={`M${X} 0 C${X} 8 ${XS} 6 ${XS} 14`} />
                        </svg>
                        <span className="ui-cmtc__spine" />
                        <svg className="ui-cmtc__bend ui-cmtc__bend--in" viewBox="0 0 28 14" width="28" height="14">
                          <path d={`M${XS} 0 C${XS} 8 ${X} 6 ${X} 14`} />
                        </svg>
                      </span>
                      <div className="ui-cmtc__subs" id={sub} data-open={isExpanded || undefined} inert={!isExpanded || undefined}>
                        <ul className="ui-cmtc__sublist" aria-label={plain(c.message) || labels.commits(subs.length)}>
                          {subs.map((s, k) => {
                            const sOpen = openId === s.id;
                            const sName = s.author.name || "—";
                            const sBy = s.coAuthor ? `${sName} ${labels.with} ${s.coAuthor.name}` : sName;
                            return (
                              <li key={s.id} className="ui-cmtc__sub" data-open={sOpen || undefined}>
                                <button
                                  type="button"
                                  className="ui-cmtc__subrow"
                                  data-cmtc-row=""
                                  title={sBy}
                                  aria-expanded={sOpen}
                                  aria-controls={`${sub}-${k}`}
                                  onClick={() => setOpen(sOpen ? null : s.id)}
                                  onKeyDown={(e) => onKey(e, sOpen ? () => setOpen(null) : undefined)}
                                >
                                  <span className="ui-cmtc__dot" aria-hidden="true" />
                                  <span className="ui-cmtc__submsg" title={plain(s.message) || labels.untitled} data-untitled={s.message ? undefined : ""}>
                                    <bdi>{s.message ? <Message text={s.message} onHover={hover} /> : labels.untitled}</bdi>
                                  </span>
                                  <span className="ui-cmtc__sr">{` – ${sBy}`}</span>
                                  {s.kind ? <Kind kind={s.kind} kinds={kinds} /> : null}
                                  <span className="ui-cmtc__detail">
                                    <bdi>{ago(s.time, now, labels.now)}</bdi>
                                  </span>
                                </button>
                                <Details id={`${sub}-${k}`} commit={s} open={sOpen} labels={labels} locale={locale} nested />
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    </>
                  ) : c.pending ? null : (
                    <Details id={sub} commit={c} open={isOpen} labels={labels} locale={locale} />
                  )}
                </li>
              );
            })}
          </ol>
        </div>
        {tip ? <RefCard name={tip.name} anchor={tip.el} detail={refs?.[tip.name]} labels={labels} onGone={() => setTip(null)} /> : null}
        <span className="ui-cmtc__sr" role="status" aria-live="polite">
          {announce}
        </span>
      </div>
    </>
  );
}

/**
 * The light, as in Agent Trail: one line that fades from full at the front to nothing at the back – thin slices along
 * the trail, each a little fainter than the one ahead, all moving together. It runs up from the commits below into the
 * one being written, again and again, over the stretch of trail that stays gray until it lands – and that marker
 * rings as it arrives.
 */
const SLICES = 14;
const SLICE = 2;
function Spark({ rows, row }: { rows: number; row: number }) {
  if (rows < 1) return null;
  // From the k-th commit's marker below, straight up to the bottom edge of this one's
  const len = rows * row - 8;
  const d = `M${X} ${len} V0`;
  return (
    <svg className="ui-cmtc__spark" viewBox={`0 0 28 ${len}`} width="28" height={len} aria-hidden="true" style={{ "--len": len, "--tail": SLICES * SLICE } as CSSProperties}>
      {Array.from({ length: SLICES }, (_, i) => (
        <path key={i} d={d} className="ui-cmtc__slice" style={{ "--k": (SLICES - i) * SLICE, opacity: (i + 1) / SLICES, strokeDasharray: `${SLICE} 9999` } as CSSProperties} />
      ))}
    </svg>
  );
}

/** The tooltip over a name in a message: its icon and name, and more about it when you gave some – else what it is */
function RefCard({ name, anchor, detail, labels, onGone }: { name: string; anchor: HTMLElement; detail?: string; labels: CommitTrailLabels; onGone: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<{ left: number; top: number; below: boolean } | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    try {
      el.showPopover?.();
    } catch {
      /* no popover support – it shows in place */
    }
    const r = anchor.getBoundingClientRect();
    const h = el.offsetHeight;
    const w = el.offsetWidth;
    const below = r.top - h - 8 < 4;
    const left = Math.min(Math.max(r.left + r.width / 2 - w / 2, 8), window.innerWidth - w - 8);
    setPlace({ left, top: below ? r.bottom + 6 : r.top - h - 6, below });
    // Scrolling moves the name away from it: close
    const gone = () => onGone();
    window.addEventListener("scroll", gone, true);
    return () => {
      window.removeEventListener("scroll", gone, true);
      try {
        el.hidePopover?.();
      } catch {
        /* already gone */
      }
    };
  }, [anchor]); // eslint-disable-line react-hooks/exhaustive-deps
  const file = isFile(name);
  return (
    <div
      ref={ref}
      popover="manual"
      className="ui-cmtc__card-tip"
      data-below={place?.below || undefined}
      style={{ left: place?.left ?? -9999, top: place?.top ?? -9999, visibility: place ? undefined : "hidden" }}
      aria-hidden="true"
    >
      <span className="ui-cmtc__tip-icon">
        <Icon d={file ? FILE : BRANCH} size={12} />
      </span>
      <span className="ui-cmtc__tip-name">{name}</span>
      <span className="ui-cmtc__tip-detail" dir="auto">
        {detail || (file ? labels.file : labels.branch)}
      </span>
    </div>
  );
}

/** A commit, opened under its row: who and when, the hash with Copy, what it changed, the rest of its message */
function Details({ id, commit: c, open, labels, locale, nested }: { id: string; commit: TrailCommit; open: boolean; labels: CommitTrailLabels; locale: string; nested?: boolean }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(t);
  }, [copied]);
  const copy = () => {
    navigator.clipboard?.writeText(c.id).then(
      () => setCopied(true),
      () => undefined,
    );
  };
  const files = count(c.files);
  const added = count(c.added);
  const removed = count(c.removed);
  const date = when(c.time, locale);
  const body = typeof c.body === "string" ? c.body.trim() : "";

  return (
    <div className="ui-cmtc__details" id={id} data-open={open || undefined} data-nested={nested || undefined} inert={!open || undefined}>
      <div className="ui-cmtc__details-in">
        <div className="ui-cmtc__info">
          <p className="ui-cmtc__line">
            <span className="ui-cmtc__by" dir="auto">
              <Name who={c.author} />
              {c.coAuthor ? <span className="ui-cmtc__with">{` ${labels.with} `}</span> : null}
              {c.coAuthor ? <Name who={c.coAuthor} /> : null}
            </span>
            {date ? (
              <>
                <span className="ui-cmtc__sep" aria-hidden="true">
                  ·
                </span>
                <span className="ui-cmtc__date" dir="auto">
                  {date}
                </span>
              </>
            ) : null}
          </p>
          <p className="ui-cmtc__line">
            <code className="ui-cmtc__hash" title={c.id}>
              {c.id.slice(0, 7)}
            </code>
            <button type="button" className="ui-cmtc__copy" aria-label={copied ? labels.copied : labels.copy} title={copied ? labels.copied : labels.copy} onClick={copy} data-done={copied || undefined}>
              <Icon d={copied ? TICK : COPY} size={13} />
            </button>
            {files !== null ? (
              <>
                <span className="ui-cmtc__sep" aria-hidden="true">
                  ·
                </span>
                <span>{labels.files(files)}</span>
              </>
            ) : null}
            {added !== null || removed !== null ? (
              <span className="ui-cmtc__diff" dir="ltr">
                {added !== null ? <span className="ui-cmtc__add">+{fmt(added)}</span> : null}
                {removed !== null ? <span className="ui-cmtc__del">−{fmt(removed)}</span> : null}
              </span>
            ) : null}
          </p>
          {body ? (
            <p className="ui-cmtc__body" dir="auto">
              {body}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/** The header's branch switcher: the branch's name, and a menu of the others */
function BranchMenu({ branches, branch, onPick, label }: { branches: string[]; branch: string; onPick: (b: string) => void; label: string }) {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const id = useId();
  const items = () => [...(menu.current?.querySelectorAll<HTMLButtonElement>("[role=menuitemradio]") ?? [])];

  useLayoutEffect(() => {
    if (!open) return;
    const all = items();
    (all.find((b) => b.getAttribute("aria-checked") === "true") ?? all[0])?.focus({ preventScroll: true });
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!menu.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  const close = (focus = true) => {
    setOpen(false);
    if (focus) btn.current?.focus();
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const all = items();
    const i = all.indexOf(document.activeElement as HTMLButtonElement);
    const go = (n: number) => {
      e.preventDefault();
      all[(n + all.length) % all.length]?.focus();
    };
    if (e.key === "ArrowDown") go(i + 1);
    else if (e.key === "ArrowUp") go(i - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(all.length - 1);
    else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close();
    } else if (e.key === "Tab") close(false);
  };

  return (
    <span className="ui-cmtc__switch">
      <button
        ref={btn}
        type="button"
        className="ui-cmtc__branch"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={id}
        aria-label={`${label}: ${branch}`}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" && !open) {
            e.preventDefault();
            setOpen(true);
          }
        }}
      >
        <span className="ui-cmtc__branch-name" dir="auto">
          {branch}
        </span>
        <span className="ui-cmtc__chev">
          <Icon d={CHEVRON} size={12} />
        </span>
      </button>
      {open ? (
        <div ref={menu} id={id} className="ui-cmtc__menu" role="menu" aria-label={label} onKeyDown={onKey}>
          {branches.map((b) => (
            <button
              key={b}
              type="button"
              role="menuitemradio"
              aria-checked={b === branch}
              className="ui-cmtc__option"
              tabIndex={-1}
              onClick={() => {
                onPick(b);
                close();
              }}
            >
              <span className="ui-cmtc__option-name" dir="auto" title={b}>
                {b}
              </span>
              {b === branch ? (
                <span className="ui-cmtc__option-tick">
                  <Icon d={TICK} size={14} />
                </span>
              ) : null}
            </button>
          ))}
        </div>
      ) : null}
    </span>
  );
}

/* ---------- Styles ---------- */

/** Rows are fixed, so the trail is drawn from them: a commit, a branch's commit */
const ROW = 32;
const SUB = 24;
const ROW_TOUCH = 40;
const SUB_TOUCH = 28;
/** The trail's center and the branch's line, from the row's 8px edge – as in Agent Trail */
const X = 9;
const XS = 21;

const css = /* css */ `
/* Colors and motion as variables – override them on .ui-cmtc (e.g. --ui-cmtc-accent: #ee3e9e and --ui-cmtc-wash for a pink trail) */
.ui-cmtc {
  --ui-cmtc-card: var(--aui-surface, #ffffff);
  --ui-cmtc-strong: var(--aui-ink, #000000);
  --ui-cmtc-ink: var(--aui-ink, rgba(0, 0, 0, 0.88));
  --ui-cmtc-text: var(--aui-muted, rgba(0, 0, 0, 0.61));
  --ui-cmtc-muted: var(--aui-muted, rgba(0, 0, 0, 0.45));
  --ui-cmtc-faint: var(--aui-placeholder, rgba(0, 0, 0, 0.27));
  --ui-cmtc-line: var(--aui-border-strong, rgba(0, 0, 0, 0.1));
  --ui-cmtc-divider: var(--aui-border, rgba(0, 0, 0, 0.06));
  --ui-cmtc-hover: var(--aui-subtle, rgba(0, 0, 0, 0.035));
  --ui-cmtc-focus: var(--aui-focus, rgba(0, 96, 226, 0.7));
  --ui-cmtc-accent: var(--aui-blue, #0190fe);
  --ui-cmtc-wash: color-mix(in srgb, var(--aui-blue, #0190fe) 12%, transparent);
  /* The light, as in Agent Trail – the accent on the gray line – and one loop of it */
  --ui-cmtc-spark: var(--ui-cmtc-accent);
  --ui-cmtc-loop: 2400ms;
  /* The tooltip over a name: dark, as tooltips are */
  --ui-cmtc-tip: rgba(24, 24, 27, 0.94);
  --ui-cmtc-tip-ink: #ffffff;
  --ui-cmtc-logo-edge: var(--aui-border, rgba(0, 0, 0, 0.08));
  --ui-cmtc-logo-shadow: rgba(0, 0, 0, 0.08);
  --ui-cmtc-mark: rgba(0, 96, 226, 0.78);
  --ui-cmtc-green: var(--aui-green, #12a150);
  --ui-cmtc-red: var(--aui-red, #f04438);
  /* The kinds of change – one color each, for the tags on the right */
  --ui-cmtc-kind-feat: var(--aui-green, #12a150);
  --ui-cmtc-kind-fix: var(--aui-orange, #e8730c);
  --ui-cmtc-kind-refactor: var(--aui-violet, #7c4dff);
  --ui-cmtc-kind-perf: var(--aui-teal, #0e9f8e);
  --ui-cmtc-kind-docs: var(--aui-blue, #0a84ff);
  --ui-cmtc-kind-test: #b8860b;
  --ui-cmtc-kind-chore: rgba(0, 0, 0, 0.5);
  --ui-cmtc-kind-release: var(--aui-pink, #e0388f);
  --ui-cmtc-kind-merge: var(--aui-indigo, #5b5bd6);
  --ui-cmtc-shadow: 0 0 0 0.5px var(--aui-border, rgba(0, 0, 0, 0.06)), 0 1px 1px -1px rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.05);
  --ui-cmtc-menu-shadow: 0 0 0 0.5px rgba(0, 0, 0, 0.08), 0 4px 12px -2px rgba(0, 0, 0, 0.1), 0 12px 32px -8px rgba(0, 0, 0, 0.12);
  --ui-cmtc-ease: var(--aui-ease, cubic-bezier(0.22, 1, 0.36, 1));
  /* Row heights – the trail and the branch line are drawn from them */
  --ui-cmtc-row: ${ROW}px;
  --ui-cmtc-sub: ${SUB}px;
  position: relative;
  display: block;
  box-sizing: border-box;
  width: 100%;
  max-width: 440px;
  padding: 4px 8px 10px;
  border-radius: calc(var(--aui-radius-lg, 10px) + 2px);
  background: var(--ui-cmtc-card);
  box-shadow: var(--aui-shadow-card, var(--ui-cmtc-shadow));
  container-type: inline-size;
  font-family: var(--aui-font, "Inter", "InterVariable", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif);
  font-size: 13px;
  line-height: 20px;
  font-weight: 400;
  color: var(--ui-cmtc-ink);
  text-align: start;
  -webkit-font-smoothing: antialiased;
}
.ui-cmtc *, .ui-cmtc *::before, .ui-cmtc *::after { box-sizing: border-box; }
.ui-cmtc :is(ol, ul, p) { margin: 0; padding: 0; list-style: none; }
.ui-cmtc svg { display: block; flex: none; }
.ui-cmtc__sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }

/* ----- Header: the branch, and how many commits ----- */
.ui-cmtc__head { display: flex; align-items: center; gap: 12px; height: 36px; margin: 0 -8px; padding: 0 16px; }
.ui-cmtc__switch { position: relative; display: flex; flex: 1; min-width: 0; }
.ui-cmtc__branch { display: inline-flex; align-items: center; gap: 4px; min-width: 0; max-width: 100%; margin: 0; padding: 0; border: 0; border-radius: calc(var(--aui-radius-sm, 5px) + 1px); background: none; font: inherit; font-weight: 500; color: var(--ui-cmtc-strong); cursor: pointer; -webkit-tap-highlight-color: transparent; }

.ui-cmtc__branch[data-static] { flex: 1; cursor: default; }
button.ui-cmtc__branch:hover .ui-cmtc__chev, .ui-cmtc__branch[aria-expanded="true"] .ui-cmtc__chev { color: var(--ui-cmtc-text); }
.ui-cmtc__branch:focus-visible { outline: 2px solid var(--ui-cmtc-focus); outline-offset: 2px; }
.ui-cmtc__branch-name { min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.ui-cmtc__chev { display: grid; color: var(--ui-cmtc-faint); transition: rotate 200ms var(--ui-cmtc-ease); }
.ui-cmtc__branch[aria-expanded="true"] .ui-cmtc__chev { rotate: 180deg; }
.ui-cmtc__count { flex: none; font-size: 12px; line-height: 16px; color: var(--ui-cmtc-muted); font-variant-numeric: tabular-nums; }

/* The branch menu: a small floating card under the switcher */
.ui-cmtc__menu { position: absolute; z-index: 5; top: calc(100% + 4px); inset-inline-start: 0; display: grid; width: max-content; min-width: 180px; max-width: 280px; max-height: 260px; overflow: auto; padding: 4px; border-radius: calc(var(--aui-radius-lg, 10px) + 2px); background: var(--ui-cmtc-card); box-shadow: var(--ui-cmtc-menu-shadow); transform-origin: top left; animation: ui-cmtc-menu 180ms var(--ui-cmtc-ease) both; }
.ui-cmtc:dir(rtl) .ui-cmtc__menu { transform-origin: top right; }
.ui-cmtc__option { display: flex; align-items: center; gap: 8px; min-width: 0; height: 30px; margin: 0; padding: 0 8px; border: 0; border-radius: calc(var(--aui-radius-sm, 5px) + 1px); background: none; font: inherit; color: var(--ui-cmtc-ink); text-align: start; cursor: pointer; }
.ui-cmtc__option:hover { background: var(--ui-cmtc-hover); }
.ui-cmtc__option:focus-visible { outline: 2px solid var(--ui-cmtc-focus); outline-offset: -2px; }
.ui-cmtc__option-name { flex: 1; min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.ui-cmtc__option-tick { display: grid; color: var(--ui-cmtc-accent); }

.ui-cmtc__empty { padding: 8px 10px 6px; font-size: 12px; line-height: 16px; color: var(--ui-cmtc-muted); }
.ui-cmtc__scroll[hidden] { display: none; }
.ui-cmtc__list { padding-top: 2px; }
.ui-cmtc__scroll { max-height: var(--ui-cmtc-max, none); overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; }

/* ----- The trail, as in Agent Trail: half a line above the marker, half below – blue between commits that are in ----- */
.ui-cmtc__item { position: relative; }
.ui-cmtc__item::before, .ui-cmtc__item::after { content: ""; position: absolute; inset-inline-start: calc(8px + ${X}px - 0.75px); width: 1.5px; background: var(--ui-cmtc-line); transition: background-color 400ms ease, opacity 420ms var(--ui-cmtc-ease); }
.ui-cmtc__item::before { top: 0; height: calc(var(--ui-cmtc-row) / 2 - 8px); }
.ui-cmtc__item::after { top: calc(var(--ui-cmtc-row) / 2 + 8px); bottom: 0; }
.ui-cmtc__item:not([data-in])::before, .ui-cmtc__item:not([data-out])::after { visibility: hidden; }
.ui-cmtc__item[data-in="on"]::before, .ui-cmtc__item[data-out="on"]::after { background: var(--ui-cmtc-accent); }
/* A merge opened: the straight line steps aside for the branch, which bends back onto the trail */
.ui-cmtc__item[data-expanded]::after { opacity: 0; }
/* Older commits below: the trail fades out */
.ui-cmtc__list[data-more] { padding-bottom: 14px; }
.ui-cmtc__list[data-more] > .ui-cmtc__item:last-child::after { bottom: -14px; -webkit-mask: linear-gradient(#000 calc(100% - 24px), transparent); mask: linear-gradient(#000 calc(100% - 24px), transparent); }

/* ----- A commit: its author on the trail, the message, how long ago ----- */
.ui-cmtc__row {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  width: 100%;
  height: var(--ui-cmtc-row);
  margin: 0;
  padding: 0 8px;
  border: 0;
  border-radius: calc(var(--aui-radius-sm, 5px) + 1px);
  background: none;
  font: inherit;
  color: inherit;
  text-align: inherit;
}
button.ui-cmtc__row { cursor: pointer; -webkit-tap-highlight-color: transparent; transition: background-color 140ms ease; }
button.ui-cmtc__row:hover, .ui-cmtc__item[data-open] > .ui-cmtc__row { background: var(--ui-cmtc-hover); }
.ui-cmtc__row:focus-visible { outline: 2px solid var(--ui-cmtc-focus); outline-offset: -2px; }
/* Markers, 16px – as in Agent Trail */
.ui-cmtc__marker { position: relative; display: grid; flex: none; place-items: center; width: 18px; height: 16px; margin-inline-end: 14px; }
.ui-cmtc__marker::before { content: ""; position: absolute; inset-inline-start: ${X - 8}px; width: 16px; height: 16px; border-radius: 50%; transition: background-color 300ms ease; }
.ui-cmtc__marker > svg { position: relative; }
.ui-cmtc__marker :is(path, circle) { fill: none; stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
/* In: a tinted disc, the check draws itself */
.ui-cmtc__marker[data-kind="done"]::before { background: var(--ui-cmtc-wash); animation: ui-cmtc-pop 380ms var(--ui-cmtc-ease) both; }
.ui-cmtc__marker[data-kind="done"] path { stroke: var(--ui-cmtc-accent); stroke-width: 1.7; stroke-dasharray: 1; animation: ui-cmtc-draw 360ms 120ms var(--ui-cmtc-ease) both; }
/* Being written: a faint ring with an arc going round */
.ui-cmtc__marker[data-kind="running"]::before { background: var(--ui-cmtc-card); }
.ui-cmtc__track { stroke: var(--ui-cmtc-wash); }
/* The light arrives: the marker being written rings once, each loop */
.ui-cmtc__marker[data-kind="running"]::after { content: ""; position: absolute; inset-inline-start: ${X - 8}px; width: 16px; height: 16px; border-radius: 50%; box-shadow: 0 0 0 1.5px var(--ui-cmtc-accent); opacity: 0; }
.ui-cmtc__spark ~ .ui-cmtc__row .ui-cmtc__marker[data-kind="running"]::after { animation: ui-cmtc-ring var(--ui-cmtc-loop) ease-out infinite; }
/* The light: up the trail into the commit being written, behind the markers */
.ui-cmtc__spark { position: absolute; z-index: 1; top: calc(var(--ui-cmtc-row) / 2 + 8px); inset-inline-start: 8px; overflow: visible; pointer-events: none; }
.ui-cmtc__slice { fill: none; stroke: var(--ui-cmtc-spark); stroke-width: 1.5; stroke-linecap: butt; animation: ui-cmtc-run var(--ui-cmtc-loop) linear infinite; }
.ui-cmtc:dir(rtl) .ui-cmtc__spark { scale: -1 1; }
.ui-cmtc__arc { stroke: var(--ui-cmtc-accent); stroke-dasharray: 12 28; transform-origin: 8px 8px; animation: ui-cmtc-spin 900ms linear infinite; }
.ui-cmtc__msg { flex: 0 1 auto; min-width: 0; margin-inline-end: 16px; overflow: hidden; color: var(--ui-cmtc-text); transition: color 300ms ease; white-space: nowrap; text-overflow: ellipsis; text-align: match-parent; }
/* Commits read quiet, as Agent Trail's done steps – the one being written and the one you opened read dark */
.ui-cmtc__item:is([data-pending], [data-open]) > .ui-cmtc__row .ui-cmtc__msg { color: var(--ui-cmtc-ink); }
.ui-cmtc__msg[data-untitled], .ui-cmtc__submsg[data-untitled] { color: var(--ui-cmtc-faint) !important; }
.ui-cmtc__tag { flex: none; max-width: 88px; height: 18px; margin-inline: 0 10px; padding: 0 6px; overflow: hidden; border-radius: calc(var(--aui-radius-sm, 5px) + 1px); background: var(--ui-cmtc-hover); font-size: 11px; font-weight: 500; line-height: 18px; color: var(--ui-cmtc-text); white-space: nowrap; text-overflow: ellipsis; font-variant-numeric: tabular-nums; }
/* A merge: a chevron after the message, shown on hover – it folds the branch's commits open */
.ui-cmtc__fold { display: grid; flex: none; margin-inline-start: 4px; color: var(--ui-cmtc-faint); opacity: 0; transition: opacity 140ms ease; }
.ui-cmtc__row:is(:hover, :focus-visible) .ui-cmtc__fold { opacity: 1; }
.ui-cmtc__fold > svg { rotate: -90deg; transition: rotate 200ms var(--ui-cmtc-ease); }
.ui-cmtc:dir(rtl) .ui-cmtc__fold > svg { rotate: 90deg; }
.ui-cmtc__item[data-expanded] .ui-cmtc__fold > svg { rotate: 0deg; }
/* A branch or file named in a message: a very light chip with its icon */
/* Inline, so a long message is cut inside the chip ("proration.t…") instead of dropping it */
.ui-cmtc__ref { display: inline; margin: 0 1px; padding: 2px 5px 2px 4px; border-radius: calc(var(--aui-radius-sm, 5px) + 1px); background: var(--ui-cmtc-hover); box-shadow: inset 0 0 0 0.5px var(--ui-cmtc-divider); font-family: var(--aui-mono, ui-monospace, "SF Mono", Menlo, Consolas, monospace); font-size: 11px; line-height: 16px; color: var(--ui-cmtc-text); -webkit-box-decoration-break: clone; box-decoration-break: clone; }
.ui-cmtc__ref > svg { display: inline-block; margin-inline-end: 3px; vertical-align: -1.5px; color: var(--ui-cmtc-faint); }
.ui-cmtc__ref-name { white-space: nowrap; }
.ui-cmtc__ref { cursor: default; transition: background-color 140ms ease, box-shadow 140ms ease; }
.ui-cmtc__ref:hover { background: color-mix(in srgb, var(--ui-cmtc-strong) 6%, transparent); box-shadow: inset 0 0 0 0.5px var(--ui-cmtc-line); }
/* Its tooltip: one compact dark line, in the top layer */
.ui-cmtc__card-tip { position: fixed; inset: auto; z-index: 50; display: flex; align-items: center; gap: 5px; width: max-content; max-width: 320px; height: 24px; margin: 0; padding: 0 8px 0 7px; border: 0; border-radius: calc(var(--aui-radius-sm, 5px) + 2px); background: var(--ui-cmtc-tip); box-shadow: 0 2px 8px rgba(0, 0, 0, 0.16); color: var(--ui-cmtc-tip-ink); font-family: var(--aui-font, "Inter", "InterVariable", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif); font-size: 11px; line-height: 16px; text-align: start; white-space: nowrap; -webkit-font-smoothing: antialiased; pointer-events: none; overflow: hidden; animation: ui-cmtc-tip 140ms var(--ui-cmtc-ease) both; }
.ui-cmtc__card-tip[data-below] { animation-name: ui-cmtc-tip-below; }
.ui-cmtc__tip-icon { display: grid; flex: none; color: color-mix(in srgb, var(--ui-cmtc-tip-ink) 60%, transparent); }
.ui-cmtc__tip-name { flex: none; font-family: var(--aui-mono, ui-monospace, "SF Mono", Menlo, Consolas, monospace); font-weight: 500; }
.ui-cmtc__tip-detail { min-width: 0; overflow: hidden; color: color-mix(in srgb, var(--ui-cmtc-tip-ink) 62%, transparent); text-overflow: ellipsis; }
.ui-cmtc__sub .ui-cmtc__ref { padding-block: 1px; font-size: 10.5px; }
/* The kind of change: a colored tag on the right, before the time */
.ui-cmtc__kind { flex: none; max-width: 96px; height: 20px; margin-inline-start: auto; padding: 0 7px; overflow: hidden; border-radius: calc(var(--aui-radius-sm, 5px) + 1px); background: color-mix(in srgb, var(--ui-cmtc-k) 12%, transparent); font-size: 11px; font-weight: 500; line-height: 20px; color: var(--ui-cmtc-k); white-space: nowrap; text-overflow: ellipsis; }
.ui-cmtc__kind + .ui-cmtc__time { margin-inline-start: 0; padding-inline-start: 10px; }
/* One column for every time – "Committing" takes the room it needs */
.ui-cmtc__time:has(.ui-cmtc__status) { width: auto; }
.ui-cmtc__time { flex: none; box-sizing: content-box; width: 30px; margin-inline-start: auto; padding-inline-start: 12px; overflow: hidden; font-size: 12px; line-height: 16px; color: var(--ui-cmtc-faint); text-align: end; white-space: nowrap; text-overflow: ellipsis; font-variant-numeric: tabular-nums; }
/* Being written: "Committing", shimmering – as Agent Trail's status */
.ui-cmtc__status {
  font-weight: 500;
  background: linear-gradient(90deg, var(--ui-cmtc-accent) 0 40%, color-mix(in srgb, var(--ui-cmtc-accent) 35%, var(--ui-cmtc-card)) 50%, var(--ui-cmtc-accent) 60% 100%) 0 0 / 250% 100%;
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  animation: ui-cmtc-shine 1300ms linear infinite;
}

/* One open: the others step back */
.ui-cmtc__row > :not(.ui-cmtc__marker), .ui-cmtc__subrow > :not(.ui-cmtc__dot) { transition: opacity 260ms ease; }
.ui-cmtc[data-open] .ui-cmtc__item:not([data-open]) > .ui-cmtc__row > :not(.ui-cmtc__marker),
.ui-cmtc[data-open] .ui-cmtc__sub:not([data-open]) > .ui-cmtc__subrow > :not(.ui-cmtc__dot) { opacity: 0.4; }

/* Avatars: initials for a person, the pixel mark for an agent – cut out of the trail by a ring */



/* Names in an open commit: an agent's pixel mark (or your icon for a person) right before the name */
.ui-cmtc__name { display: inline-flex; align-items: center; gap: 5px; vertical-align: top; }
.ui-cmtc__name > .ui-cmtc__mark { grid-template-columns: repeat(3, 2.5px); grid-auto-rows: 2.5px; gap: 1px; width: 10px; height: 10px; }
.ui-cmtc__icon { display: grid; flex: none; place-items: center; width: 12px; height: 12px; color: var(--ui-cmtc-muted); }
.ui-cmtc__icon > :is(svg, img) { display: block; width: 12px; height: 12px; border-radius: 50%; object-fit: cover; }
.ui-cmtc__mark { display: grid; flex: none; grid-template-columns: repeat(3, 3px); grid-auto-rows: 3px; gap: 1.5px; place-content: center; width: 12px; height: 12px; }
.ui-cmtc__mark > i { border-radius: 0.75px; background: var(--ui-cmtc-mark); opacity: 0; transition: opacity 240ms ease; }
.ui-cmtc__mark > i[data-on] { opacity: 1; }


/* Commits arriving: the list makes room; on first show the rows rise in */
.ui-cmtc__item[data-enter] > .ui-cmtc__row { animation: ui-cmtc-enter 520ms var(--ui-cmtc-ease) both; }
.ui-cmtc__item:not([data-enter]) > .ui-cmtc__row { animation: ui-cmtc-rise 520ms var(--ui-cmtc-ease) both; animation-delay: calc(var(--ui-cmtc-i) * 35ms); }


/* ----- A merged branch: its commits bend off the trail on a line of their own ----- */
.ui-cmtc__subs { display: grid; grid-template-rows: 0fr; transition: grid-template-rows 420ms var(--ui-cmtc-ease); }
.ui-cmtc__subs[data-open] { grid-template-rows: 1fr; }
.ui-cmtc__sublist { min-height: 0; overflow: hidden; }
.ui-cmtc__sublist::before { content: ""; display: block; height: 2px; }
.ui-cmtc__sublist::after { content: ""; display: block; height: 14px; }
.ui-cmtc__sub { opacity: 0; translate: 0 -4px; transition: opacity 260ms ease, translate 360ms var(--ui-cmtc-ease); }
.ui-cmtc__subs[data-open] .ui-cmtc__sub { opacity: 1; translate: 0 0; }
.ui-cmtc__subrow { position: relative; z-index: 2; display: flex; align-items: center; width: 100%; gap: 12px; height: var(--ui-cmtc-sub); margin: 0; padding: 0; padding-inline: calc(8px + ${XS}px - 2.5px) 8px; border: 0; border-radius: calc(var(--aui-radius-sm, 5px) + 1px); background: none; font: inherit; font-size: 12px; line-height: 16px; color: var(--ui-cmtc-muted); text-align: inherit; cursor: pointer; -webkit-tap-highlight-color: transparent; transition: background-color 140ms ease; }
.ui-cmtc__subrow:hover, .ui-cmtc__sub[data-open] > .ui-cmtc__subrow { background: var(--ui-cmtc-hover); }
.ui-cmtc__subrow:focus-visible { outline: 2px solid var(--ui-cmtc-focus); outline-offset: -2px; }
.ui-cmtc__dot { position: relative; flex: none; width: 5px; height: 5px; margin-inline-end: 2.5px; border-radius: 50%; background: var(--ui-cmtc-accent); transition: background-color 300ms ease; }
.ui-cmtc__sub[data-open] .ui-cmtc__submsg { color: var(--ui-cmtc-ink); }
.ui-cmtc__sub .ui-cmtc__kind { height: 18px; padding: 0 6px; line-height: 18px; }
/* The branch rows' 12px gap stands in for the 10px before the time – so their tags line up with the ones above */
.ui-cmtc__kind + .ui-cmtc__detail { margin-inline-start: -2px; padding-inline-start: 0; }
.ui-cmtc__detail { flex: none; box-sizing: content-box; width: 30px; margin-inline-start: auto; text-align: end; overflow: hidden; font-size: 11px; line-height: 16px; color: var(--ui-cmtc-faint); white-space: nowrap; text-overflow: ellipsis; font-variant-numeric: tabular-nums; }
.ui-cmtc__submsg { flex: 0 1 auto; min-width: 0; margin-inline-end: 16px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; text-align: match-parent; }

/* The branch line: a bend out of the merge's avatar, down past its commits, a bend back onto the trail */
.ui-cmtc__wire { position: absolute; z-index: 1; top: calc(var(--ui-cmtc-row) / 2 + 8px); bottom: 0; inset-inline-start: 8px; width: 28px; pointer-events: none; opacity: 0; transition: opacity 420ms var(--ui-cmtc-ease); }
.ui-cmtc__item[data-expanded] > .ui-cmtc__wire { opacity: 1; }
.ui-cmtc__bend { position: absolute; top: 0; left: 0; }
.ui-cmtc__bend--in { top: auto; bottom: 0; }
.ui-cmtc__bend path { fill: none; stroke: var(--ui-cmtc-accent); stroke-width: 1.5; }
.ui-cmtc__spine { position: absolute; top: 14px; bottom: 14px; left: calc(${XS}px - 0.75px); width: 1.5px; background: var(--ui-cmtc-accent); }
.ui-cmtc:dir(rtl) .ui-cmtc__wire { scale: -1 1; }

/* ----- Details: a few quiet lines under the row, no box ----- */
.ui-cmtc__details { display: grid; grid-template-rows: 0fr; transition: grid-template-rows 360ms var(--ui-cmtc-ease); }
.ui-cmtc__details[data-open] { grid-template-rows: 1fr; }
.ui-cmtc__details-in { min-height: 0; overflow: hidden; }
.ui-cmtc__info { display: grid; gap: 2px; padding: 2px 10px 10px; padding-inline-start: 40px; font-size: 12px; line-height: 16px; color: var(--ui-cmtc-muted); opacity: 0; translate: 0 -3px; transition: opacity 220ms ease, translate 320ms var(--ui-cmtc-ease); }
.ui-cmtc__details[data-nested] .ui-cmtc__info { padding-inline-start: 46px; }
.ui-cmtc__details[data-open] .ui-cmtc__info { opacity: 1; translate: 0 0; }
.ui-cmtc__line { display: flex; align-items: center; gap: 6px; min-width: 0; height: 24px; white-space: nowrap; font-variant-numeric: tabular-nums; }
.ui-cmtc__by { flex: 0 0 auto; min-width: 6ch; max-width: 75%; overflow: hidden; color: var(--ui-cmtc-text); text-overflow: ellipsis; }
.ui-cmtc__with { color: var(--ui-cmtc-faint); }
.ui-cmtc__date { flex: 0 3 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.ui-cmtc__sep { flex: none; color: var(--ui-cmtc-faint); }
.ui-cmtc__hash { font-family: var(--aui-mono, ui-monospace, "SF Mono", Menlo, Consolas, monospace); font-size: 12px; color: var(--ui-cmtc-text); }
.ui-cmtc__copy { display: grid; flex: none; place-items: center; width: 24px; height: 24px; margin: 0 -2px 0 -4px; padding: 0; border: 0; border-radius: calc(var(--aui-radius-sm, 5px) + 1px); background: none; color: var(--ui-cmtc-faint); cursor: pointer; transition: background-color 140ms ease, color 140ms ease; }
.ui-cmtc__copy:hover { background: var(--ui-cmtc-hover); color: var(--ui-cmtc-ink); }
.ui-cmtc__copy[data-done] { color: var(--ui-cmtc-green); }
.ui-cmtc__copy[data-done] svg { animation: ui-cmtc-pop 320ms var(--ui-cmtc-ease) both; }
.ui-cmtc__copy:focus-visible { outline: 2px solid var(--ui-cmtc-focus); outline-offset: -2px; }
.ui-cmtc__diff { display: inline-flex; flex: none; gap: 6px; margin-inline-start: 2px; }
.ui-cmtc__add { color: var(--ui-cmtc-green); }
.ui-cmtc__del { color: var(--ui-cmtc-red); }
.ui-cmtc__body { margin-top: 4px; line-height: 18px; color: var(--ui-cmtc-text); white-space: pre-line; overflow-wrap: anywhere; }

@keyframes ui-cmtc-enter { from { height: 0; opacity: 0; } 40% { opacity: 0; } }
@keyframes ui-cmtc-rise { from { opacity: 0; translate: 0 4px; } }
@keyframes ui-cmtc-pop { 0% { scale: 0.4; opacity: 0; } 60% { scale: 1.12; opacity: 1; } 100% { scale: 1; } }
@keyframes ui-cmtc-draw { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
/* An even glide – most of the loop – then a short rest before the next one, as in Agent Trail */
@keyframes ui-cmtc-run {
  0% { stroke-dashoffset: calc(var(--k) * 1px); animation-timing-function: cubic-bezier(0.45, 0, 0.3, 1); }
  62%, 100% { stroke-dashoffset: calc((var(--k) - var(--len) - var(--tail)) * 1px); }
}
@keyframes ui-cmtc-ring {
  0%, 56% { opacity: 0; transform: scale(0.5); }
  62% { opacity: 0.6; }
  90%, 100% { opacity: 0; transform: scale(1.4); }
}
@keyframes ui-cmtc-spin { to { rotate: 360deg; } }
@keyframes ui-cmtc-shine { from { background-position: 100% 0; } to { background-position: 0 0; } }
@keyframes ui-cmtc-tip { from { opacity: 0; translate: 0 3px; } }
@keyframes ui-cmtc-tip-below { from { opacity: 0; translate: 0 -3px; } }
@keyframes ui-cmtc-menu { from { opacity: 0; scale: 0.96; translate: 0 -2px; } }

/* Narrow: the message keeps its room – the version chip steps aside, the kind tag stays */
@container (max-width: 340px) {
  .ui-cmtc__tag { display: none; }
}
/* Touch screens: taller rows, bigger targets */
@media (hover: none) and (pointer: coarse) {
  .ui-cmtc { --ui-cmtc-row: ${ROW_TOUCH}px; --ui-cmtc-sub: ${SUB_TOUCH}px; }
  .ui-cmtc__branch { height: 36px; }
  .ui-cmtc__option { height: 44px; }
  .ui-cmtc__fold { opacity: 1; }
  .ui-cmtc__copy { width: 36px; height: 36px; margin-block: -6px; }
}
@media (prefers-reduced-motion: reduce) {
  .ui-cmtc *, .ui-cmtc *::before, .ui-cmtc *::after { animation: none !important; transition: none !important; }
  .ui-cmtc__status { color: var(--ui-cmtc-accent); background: none; }
  .ui-cmtc__spark { display: none; }
}

/* Dark mode: follows a .dark class or data-theme="dark" on any ancestor, e.g. <html> */
:where(.dark, [data-theme="dark"]) .ui-cmtc {
  --ui-cmtc-card: var(--aui-surface, #1c1c1e);
  --ui-cmtc-strong: var(--aui-ink, #ffffff);
  --ui-cmtc-ink: var(--aui-ink, rgba(255, 255, 255, 0.9));
  --ui-cmtc-text: var(--aui-muted, rgba(255, 255, 255, 0.62));
  --ui-cmtc-muted: var(--aui-muted, rgba(255, 255, 255, 0.46));
  --ui-cmtc-faint: var(--aui-placeholder, rgba(255, 255, 255, 0.3));
  --ui-cmtc-line: var(--aui-border-strong, rgba(255, 255, 255, 0.12));
  --ui-cmtc-divider: var(--aui-border, rgba(255, 255, 255, 0.08));
  --ui-cmtc-hover: var(--aui-subtle, rgba(255, 255, 255, 0.05));
  --ui-cmtc-focus: var(--aui-focus, rgba(77, 141, 255, 0.8));
  --ui-cmtc-accent: var(--aui-blue, #4fb0fe);
  --ui-cmtc-wash: color-mix(in srgb, var(--aui-blue, #4fb0fe) 18%, transparent);
  --ui-cmtc-tip: #3a3a3e;
  --ui-cmtc-logo-edge: var(--aui-border, rgba(255, 255, 255, 0.12));
  --ui-cmtc-logo-shadow: rgba(0, 0, 0, 0.4);
  --ui-cmtc-mark: rgba(77, 141, 255, 0.85);
  --ui-cmtc-green: var(--aui-green, #3ccb7f);
  --ui-cmtc-red: var(--aui-red, #ff6b5f);
  --ui-cmtc-kind-feat: var(--aui-green, #3ccb7f);
  --ui-cmtc-kind-fix: var(--aui-orange, #ffa04d);
  --ui-cmtc-kind-refactor: var(--aui-violet, #a78bfa);
  --ui-cmtc-kind-perf: var(--aui-teal, #2dd4bf);
  --ui-cmtc-kind-docs: var(--aui-blue, #5aa9ff);
  --ui-cmtc-kind-test: #e3b341;
  --ui-cmtc-kind-chore: rgba(255, 255, 255, 0.55);
  --ui-cmtc-kind-release: var(--aui-pink, #f472b6);
  --ui-cmtc-kind-merge: var(--aui-indigo, #9b9bff);
  --ui-cmtc-shadow: 0 0 0 0.5px var(--aui-border, rgba(255, 255, 255, 0.1)), 0 1px 2px rgba(0, 0, 0, 0.4);
  --ui-cmtc-menu-shadow: 0 0 0 0.5px rgba(255, 255, 255, 0.1), 0 8px 24px rgba(0, 0, 0, 0.5);
}
`;
