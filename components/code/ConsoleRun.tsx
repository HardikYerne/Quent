"use client";

import { DownloadIcon, EraserIcon, KeyboardIcon, PlayIcon, SquareIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import type { Lang, RunResult } from "./run";
import { runtimeAssets } from "./runtimeAssets";

type Line = { kind: "out" | "err" | "status" | "info"; text: string };

/**
 * Output panel for programs that print text: Python, SQL and TypeScript run in the sandboxed browser runner
 * (/runner.html); Java, C, C++, Go, Rust and the rest run on the server's code runner. Press Run in the room's
 * toolbar or here; Stop ends a run that takes too long. Program input (stdin) goes in the Input box.
 */
export function ConsoleRun({
  roomId,
  entry,
  lang,
  getFiles,
  runSignal,
  serverAvailable,
  onDownload,
  onVscode,
}: {
  roomId: string;
  entry: string;
  lang: Lang;
  getFiles: () => Record<string, string>;
  /** Incremented by the toolbar's Run button. */
  runSignal: number;
  /** Whether the server has a code runner (null while checking). */
  serverAvailable: boolean | null;
  onDownload: () => void;
  onVscode: () => void;
}) {
  const [lines, setLines] = useState<Line[]>([]);
  const [running, setRunning] = useState(false);
  const [stdin, setStdin] = useState("");
  const [showInput, setShowInput] = useState(false);
  const [runnerKey, setRunnerKey] = useState(0);
  /** Browser languages: is the runtime loaded yet (it starts loading as soon as the file is open)? */
  const [runtime, setRuntime] = useState<Record<string, { state: "loading" | "ready" | "error"; ms?: number }>>({});
  const frame = useRef<HTMLIFrameElement>(null);
  const ready = useRef(false);
  const queued = useRef<Record<string, unknown> | null>(null);
  const runId = useRef(0);
  /** Languages whose runtime files were handed to the current runner frame. */
  const prepared = useRef<Record<string, Promise<void>>>({});
  const abort = useRef<AbortController | null>(null);
  const outRef = useRef<HTMLDivElement>(null);
  const blocked = lang.mode === "server" && serverAvailable === false;

  const add = useCallback((l: Line) => setLines((x) => [...x.slice(-999), { ...l, text: l.text.slice(0, 20_000) }]), []);
  const finish = useCallback(
    (ms: number, exitCode: number | null = null) => {
      setRunning(false);
      add({ kind: "info", text: `${exitCode === null || exitCode === 0 ? "Finished" : `Exited with code ${exitCode}`} in ${ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`}` });
    },
    [add],
  );

  // messages from the browser runner
  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (!frame.current || e.source !== frame.current.contentWindow) return;
      const d = e.data as { __quantRunner?: number; id?: number; type?: string; text?: string };
      if (!d || d.__quantRunner !== 1) return;
      if (d.type === "ready") {
        ready.current = true;
        prepared.current = {};
        warmUp();
        const q = queued.current;
        queued.current = null;
        if (q) void send(q);
        return;
      }
      if (d.type === "warm") {
        const w = d as unknown as { lang: string; state: "ready" | "error"; ms?: number };
        setRuntime((r) => ({ ...r, [w.lang]: { state: w.state, ms: w.ms } }));
        return;
      }
      if (d.id !== runId.current) return;
      if (d.type === "out" || d.type === "err" || d.type === "status") add({ kind: d.type, text: d.text ?? "" });
      else if (d.type === "done") finish(Number(d.text) || 0);
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [add, finish]);

  /** Ask the runner to load this file's language now, so pressing Run doesn't wait for the download. */
  const langRef = useRef(lang);
  langRef.current = lang;
  function warmUp() {
    const l = langRef.current;
    if (l.mode !== "browser" || !ready.current) return;
    setRuntime((r) => (r[l.name]?.state === "ready" ? r : { ...r, [l.name]: { state: "loading" } }));
    void send({ __quantRunner: 1, type: "warm", lang: l.name });
  }
  /**
   * Hand the runner this language's runtime files first (downloaded here, into the browser's long-lived cache:
   * the sandboxed runner's own cache doesn't survive a reload), then the message. Messages keep their order.
   */
  async function send(msg: Record<string, unknown>) {
    const name = String(msg.lang);
    if (!prepared.current[name]) {
      prepared.current[name] = runtimeAssets(name).then((files) => {
        if (files) frame.current?.contentWindow?.postMessage({ __quantRunner: 1, type: "assets", files }, "*");
      });
    }
    const mine = prepared.current;
    await prepared.current[name];
    if (mine === prepared.current && ready.current) frame.current?.contentWindow?.postMessage(msg, "*");
  }
  // a different file: fresh output, and warm up its language (the runner itself stays loaded)
  useEffect(() => {
    setLines([]);
    warmUp();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entry, lang.name]);

  useEffect(() => {
    outRef.current?.scrollTo({ top: outRef.current.scrollHeight });
  }, [lines]);

  const run = useCallback(async () => {
    if (blocked) return;
    const files = getFiles();
    const id = ++runId.current;
    setLines([{ kind: "status", text: `Running ${entry}…` }]);
    setRunning(true);
    if (lang.mode === "browser") {
      const msg = { __quantRunner: 1, type: "run", id, lang: lang.name, entry, files, stdin };
      if (ready.current) void send(msg);
      else queued.current = msg;
      return;
    }
    abort.current = new AbortController();
    try {
      const r = await api<RunResult>(`/api/rooms/${roomId}/run`, { body: { entry, files, stdin }, signal: abort.current.signal });
      if (id !== runId.current) return;
      setLines([]);
      if (r.stdout) add({ kind: "out", text: r.stdout });
      if (r.stderr) add({ kind: "err", text: r.stderr });
      finish(r.ms, r.exitCode);
    } catch (e) {
      if (id !== runId.current) return;
      setRunning(false);
      if ((e as Error).name !== "AbortError") add({ kind: "err", text: (e as Error).message });
    }
  }, [blocked, getFiles, entry, lang, stdin, roomId, add, finish]);

  /** Stop: reload the browser runner (ends an endless loop), or cancel the server request. */
  const stop = () => {
    runId.current++;
    if (lang.mode === "browser") {
      ready.current = false;
      setRuntime({});
      setRunnerKey((k) => k + 1);
    } else abort.current?.abort();
    setRunning(false);
    add({ kind: "info", text: "Stopped." });
  };

  // the toolbar's Run button
  const lastSignal = useRef(runSignal);
  useEffect(() => {
    if (runSignal === lastSignal.current) return;
    lastSignal.current = runSignal;
    void run();
  }, [runSignal, run]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {lang.mode === "browser" && (
        // the runner page: sandboxed (opaque origin, no cookies), loaded once and kept for fast re-runs
        <iframe key={runnerKey} ref={frame} src="/runner.html" title="Code runner" sandbox="allow-scripts" className="hidden" />
      )}
      <div className="flex h-9 shrink-0 items-center gap-2 border-b border-line px-3 text-[12px]">
        <span className="font-semibold">Output</span>
        <span className="rounded-full bg-hover px-2 py-0.5 text-[11px] text-muted">
          {lang.name} · {lang.mode === "browser" ? "runs in your browser" : "runs on the code runner"}
        </span>
        {lang.mode === "browser" && runtime[lang.name] && (
          <span
            className={`flex items-center gap-1 text-[11px] ${runtime[lang.name].state === "ready" ? "text-ok" : runtime[lang.name].state === "error" ? "text-err" : "text-muted"}`}
            title={runtime[lang.name].ms ? `Loaded in ${(runtime[lang.name].ms! / 1000).toFixed(1)} s` : undefined}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${runtime[lang.name].state === "ready" ? "bg-ok" : runtime[lang.name].state === "error" ? "bg-err" : "animate-pulse bg-faint"}`} />
            {runtime[lang.name].state === "ready" ? "Ready" : runtime[lang.name].state === "error" ? "Couldn't load" : `Loading ${lang.name}…`}
          </span>
        )}
        <span className="ml-auto flex items-center gap-1">
          <button className={`icon-btn h-7 w-7 ${showInput ? "bg-hover text-fg" : ""}`} onClick={() => setShowInput((v) => !v)} title="Program input (stdin)" aria-label="Program input">
            <KeyboardIcon size={13} />
          </button>
          <button className="icon-btn h-7 w-7" onClick={() => setLines([])} title="Clear output" aria-label="Clear output">
            <EraserIcon size={12} />
          </button>
          {running ? (
            <button className="btn h-7 px-2 text-[12px] text-err" onClick={stop}>
              <SquareIcon size={11} /> Stop
            </button>
          ) : (
            <button className="btn-primary h-7 px-2 text-[12px]" disabled={blocked} onClick={() => void run()}>
              <PlayIcon size={12} /> Run
            </button>
          )}
        </span>
      </div>

      {showInput && (
        <div className="shrink-0 border-b border-line p-2">
          <textarea
            className="input h-20 w-full resize-y py-1.5 font-mono text-[12px]"
            placeholder={"Input for the program (stdin), one value per line.\nRead it with input() in Python, Scanner in Java, cin in C++…"}
            value={stdin}
            maxLength={20_000}
            onChange={(e) => setStdin(e.target.value)}
          />
        </div>
      )}

      {blocked ? (
        <div className="grid flex-1 place-items-center p-6 text-center">
          <div className="max-w-xs">
            <p className="text-[13.5px] font-semibold">{lang.name} needs the code runner</p>
            <p className="mt-1 text-[12.5px] text-muted">
              This server doesn&apos;t have a code runner set up yet, so {lang.name} can&apos;t run here. Download the project or open it in VS Code to run it on your computer.
            </p>
            <div className="mt-3 flex justify-center gap-2">
              <button className="btn h-8 text-[12.5px]" onClick={onDownload}>
                <DownloadIcon size={14} /> Download
              </button>
              <button className="btn h-8 text-[12.5px]" onClick={onVscode}>
                VS Code
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div ref={outRef} className="min-h-0 flex-1 overflow-auto bg-panel-2 px-3 py-2 font-mono text-[12.5px] leading-relaxed">
          {lines.length === 0 ? (
            <p className="text-faint">Press Run to execute {entry}. Its output appears here.</p>
          ) : (
            lines.map((l, i) => (
              <pre
                key={i}
                className={`whitespace-pre-wrap break-words ${l.kind === "err" ? "text-err" : l.kind === "status" ? "italic text-muted" : l.kind === "info" ? "mt-1 border-t border-line pt-1 text-[11.5px] text-faint" : ""}`}
              >
                {l.text}
              </pre>
            ))
          )}
        </div>
      )}
    </div>
  );
}
