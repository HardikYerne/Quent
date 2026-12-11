"use client";

import { useEffect, useRef, useState } from "react";

type StageState = "idle" | "queued" | "running" | "success" | "failed" | "skipped";

const STAGES: { name: string; logs: string[] }[] = [
  { name: "Checkout", logs: ["git fetch origin main", "HEAD is now at 3f2c1ab feat: add login"] },
  { name: "Install", logs: ["npm ci", "added 412 packages in 6.1s", "cache hit: ~/.npm"] },
  { name: "Lint", logs: ["npm run lint", "✔ 0 problems"] },
  { name: "Test", logs: ["npm test", "PASS src/auth.test.ts", "PASS src/api.test.ts", "Tests: 24 passed"] },
  { name: "Build", logs: ["docker build -t app:3f2c1ab .", "Successfully built image app:3f2c1ab"] },
  { name: "Deploy", logs: ["kubectl set image deploy/web web=app:3f2c1ab", "deployment \"web\" successfully rolled out"] },
];

const FAIL_LOGS = ["npm test", "PASS src/auth.test.ts", "FAIL src/api.test.ts", "  ✕ GET /users returns 200 (expected 200, got 500)", "Tests: 1 failed, 23 passed", "Error: Process completed with exit code 1."];

const STYLE: Record<StageState, string> = {
  idle: "border-line text-muted",
  queued: "border-line text-muted",
  running: "border-warn text-warn animate-pulse",
  success: "border-ok text-ok",
  failed: "border-err text-err",
  skipped: "border-line text-muted opacity-50",
};

const ICON: Record<StageState, string> = {
  idle: "○",
  queued: "○",
  running: "◐",
  success: "✓",
  failed: "✕",
  skipped: "–",
};

/** Interactive CI/CD pipeline: push → stages run in order; a failing test stops the pipeline. */
export function PipelineLab() {
  const [states, setStates] = useState<StageState[]>(STAGES.map(() => "idle"));
  const [logs, setLogs] = useState<string[]>(["# Click “git push” to trigger the pipeline"]);
  const [failTests, setFailTests] = useState(false);
  const [running, setRunning] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [logs]);

  function run() {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setRunning(true);
    setStates(STAGES.map(() => "queued"));
    setLogs(["$ git push origin main", "→ webhook received, workflow “CI” queued", "→ runner ubuntu-latest assigned"]);

    let t = 600;
    const at = (fn: () => void, delay: number) => {
      t += delay;
      timers.current.push(setTimeout(fn, t));
    };

    for (let i = 0; i < STAGES.length; i++) {
      const fails = failTests && STAGES[i].name === "Test";
      const lines = fails ? FAIL_LOGS : STAGES[i].logs;
      at(() => {
        setStates((s) => s.map((v, j) => (j === i ? "running" : v)));
        setLogs((l) => [...l, `\n▶ ${STAGES[i].name}`]);
      }, 200);
      lines.forEach((line) => at(() => setLogs((l) => [...l, "  " + line]), 350));
      if (fails) {
        at(() => {
          setStates((s) => s.map((v, j) => (j === i ? "failed" : j > i ? "skipped" : v)));
          setLogs((l) => [...l, "\n✕ Pipeline failed — deploy blocked. Fix the test and push again."]);
          setRunning(false);
        }, 400);
        return;
      }
      at(() => setStates((s) => s.map((v, j) => (j === i ? "success" : v))), 300);
    }
    at(() => {
      setLogs((l) => [...l, "\n✓ Pipeline succeeded — new version is live."]);
      setRunning(false);
    }, 200);
  }

  return (
    <div className="panel p-4">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <button className="btn-primary" onClick={run} disabled={running}>
          {running ? "Running…" : "git push"}
        </button>
        <label className="flex cursor-pointer items-center gap-2 text-sm text-muted">
          <input type="checkbox" checked={failTests} onChange={(e) => setFailTests(e.target.checked)} disabled={running} />
          Introduce a failing test
        </label>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        {STAGES.map((st, i) => (
          <div key={st.name} className="flex items-center gap-2">
            <div className={`rounded-md border bg-panel-2 px-3 py-2 font-mono text-sm transition ${STYLE[states[i]]}`}>
              {ICON[states[i]]} {st.name}
            </div>
            {i < STAGES.length - 1 && <span className="text-muted">→</span>}
          </div>
        ))}
      </div>

      <div ref={logRef} className="h-56 overflow-y-auto whitespace-pre-wrap rounded-md border border-line bg-bg p-3 font-mono text-xs leading-relaxed">
        {logs.join("\n")}
      </div>
    </div>
  );
}
