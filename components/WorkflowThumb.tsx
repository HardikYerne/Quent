import type { Workflow } from "@/lib/store";

/** Scaled-down preview of a workflow graph. */
export function WorkflowThumb({ workflow }: { workflow: Workflow }) {
  const { nodes, edges } = workflow;
  if (nodes.length === 0) return <div className="canvas-grid h-full w-full" />;
  const W = 188;
  const H = 64;
  const minX = Math.min(...nodes.map((n) => n.x)) - 30;
  const minY = Math.min(...nodes.map((n) => n.y)) - 30;
  const maxX = Math.max(...nodes.map((n) => n.x + W)) + 30;
  const maxY = Math.max(...nodes.map((n) => n.y + H)) + 30;
  const byId = new Map(nodes.map((n) => [n.id, n]));
  return (
    <svg viewBox={`${minX} ${minY} ${maxX - minX} ${maxY - minY}`} className="canvas-grid h-full w-full" preserveAspectRatio="xMidYMid meet">
      {edges.map((e) => {
        const a = byId.get(e.from);
        const b = byId.get(e.to);
        if (!a || !b) return null;
        const x1 = a.x + W, y1 = a.y + H / 2, x2 = b.x, y2 = b.y + H / 2;
        const dx = Math.max(40, Math.abs(x2 - x1) / 2);
        return <path key={e.id} d={`M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}`} fill="none" stroke="var(--border-strong)" strokeWidth={4} />;
      })}
      {nodes.map((n) => (
        <rect key={n.id} x={n.x} y={n.y} width={W} height={H} rx={12} fill="var(--panel)" stroke={n.type === "trigger" ? "var(--accent-ink)" : "var(--border-strong)"} strokeWidth={4} />
      ))}
    </svg>
  );
}
