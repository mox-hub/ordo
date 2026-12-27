/* affectUI screens/agent-tasks.tsx @32459ff · 由 scripts/sync-affectui-screens.mjs 生成 */
type AgentTask = { done?: boolean; status?: string; steps?: { done?: boolean }[] };
const progressOf = (t: AgentTask) => {
  const steps = t.steps ?? [];
  return steps.length ? steps.filter((s) => s.done).length / steps.length : 0;
};

const progressColor = (value: number, done?: boolean) =>
  done || value >= 1 ? "var(--at-c-blue)" : value <= 0.25 ? "var(--at-c-orange)" : value <= 0.5 ? "var(--at-c-amber)" : "var(--at-c-teal)";

export function TaskMark({ task }: { task: AgentTask }) {
  const planning = !task.done && task.status === "planning" && !(task.steps?.length ?? 0);
  const value = task.done ? 1 : progressOf(task);
  const r = 2;
  const c = 2 * Math.PI * r;
  return (
    <svg className="ui-at-mark" data-done={task.done ? "" : undefined} viewBox="0 0 14 14" width="14" height="14" aria-hidden="true" style={{ color: planning ? "var(--muted)" : progressColor(value, !!task.done) }}>
      <circle cx="7" cy="7" r="6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray={planning ? "2 1.77" : undefined} opacity={planning ? 0.7 : undefined} />
      {!planning && value > 0 && <circle cx="7" cy="7" r={r} fill="none" stroke="currentColor" strokeWidth={r * 2} strokeDasharray={`${c * value} ${c}`} transform="rotate(-90 7 7)" />}
    </svg>
  );
}
