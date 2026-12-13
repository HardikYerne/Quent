"use client";

import { CalendarDaysIcon, CalendarPlusIcon, CheckIcon, ClockIcon, HelpCircleIcon, MapIcon, SendIcon, SparklesIcon, WandSparklesIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Markdown } from "@/components/assistant/Markdown";
import { api } from "@/lib/api";
import { createRoadmap, uid } from "@/lib/store";
import { toast } from "@/lib/ui";

type Task = { title: string; detail: string; priority: "high" | "medium" | "low"; due: string; date: string; start: string; minutes: number; source: string };
type Plan = { overview: string; tasks: Task[]; questions: string[] };
type QA = { q: string; a: string; at: string };
type PlanView = { plan: Plan; qa: QA[]; updatedAt: string };
/** The agent's proposal to save the schedule; nothing is saved until you approve it. */
type Proposal = { id: string; title: string; summary: string; status: string; payload: { title?: string; description?: string; phases?: { title: string; items: string[] }[] } };
type AgentSettings = { readMeetings: boolean; autoPlan: boolean };

const tz = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

const PRIORITY: Record<Task["priority"], string> = {
  high: "bg-err/12 text-err",
  medium: "bg-warn/15 text-warn",
  low: "bg-hover text-muted",
};

const dayLabel = (d: string) => {
  const date = new Date(`${d}T00:00:00`);
  const today = new Date();
  const diff = Math.round((date.getTime() - new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()) / 864e5);
  const name = date.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" });
  return diff === 0 ? `Today · ${name}` : diff === 1 ? `Tomorrow · ${name}` : name;
};
const endOf = (start: string, minutes: number) => {
  const [h, m] = start.split(":").map(Number);
  const t = h * 60 + m + minutes;
  return `${String(Math.floor(t / 60) % 24).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
};
const hours = (min: number) => (min >= 60 ? `${+(min / 60).toFixed(1)} h` : `${min} min`);

/** An .ics calendar file with one event per scheduled block (times in the viewer's local zone). */
function toIcs(title: string, tasks: Task[]) {
  const esc = (s: string) => s.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\n/g, "\\n");
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const at = (date: string, time: string) => `${date.replace(/-/g, "")}T${time.replace(":", "")}00`;
  const events = tasks.map((t) =>
    [
      "BEGIN:VEVENT",
      `UID:${uid()}@quant`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${at(t.date, t.start)}`,
      `DTEND:${at(t.date, endOf(t.start, t.minutes))}`,
      `SUMMARY:${esc(t.title)}`,
      `DESCRIPTION:${esc(`${t.detail}${t.due ? `\nDue ${t.due}` : ""}\nFrom meeting: ${title}`)}`,
      "END:VEVENT",
    ].join("\r\n"),
  );
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Quant//Meeting plan//EN", "CALSCALE:GREGORIAN", ...events, "END:VCALENDAR"].join("\r\n");
}

/**
 * Your personal meeting agent: it listens to the meeting (the captions people share), works out which
 * tasks are yours and schedules them, then answers your questions. Private to you.
 */
export function MeetingPlan({
  id,
  title,
  transcriptCount,
  compact,
  autoBuild,
  onAutoStarted,
}: {
  id: string;
  title: string;
  transcriptCount: number;
  compact?: boolean;
  /** Recording just stopped: build the schedule now, if the owner allows automatic planning. */
  autoBuild?: boolean;
  onAutoStarted?: () => void;
}) {
  const [view, setView] = useState<PlanView | null | undefined>(undefined);
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [settings, setSettings] = useState<AgentSettings | null>(null);
  const [deciding, setDeciding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [extra, setExtra] = useState<QA[]>([]);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api<{ plan: PlanView | null; action: Proposal | null; settings: AgentSettings }>(`/api/agent/meetings/${id}/plan`).then(
      (r) => (setView(r.plan), setProposal(r.action), setSettings(r.settings)),
      () => setView(null),
    );
  }, [id]);

  const autoRef = useRef(onAutoStarted);
  autoRef.current = onAutoStarted;
  useEffect(() => {
    if (!autoBuild) return;
    autoRef.current?.();
    void build(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoBuild]);

  async function build(auto = false) {
    setBusy(true);
    try {
      const r = await api<{ plan?: PlanView; action?: Proposal | null; skipped?: string }>(`/api/agent/meetings/${id}/plan`, { body: { tz: tz(), auto } });
      if (r.skipped || !r.plan) {
        if (r.skipped) toast(r.skipped);
        return;
      }
      setView(r.plan);
      setProposal(r.action ?? null);
      setExtra([]);
      toast(r.plan.plan.tasks.length ? `Planned ${r.plan.plan.tasks.length} task${r.plan.plan.tasks.length === 1 ? "" : "s"} — approve to add them to your schedule` : "No tasks for you in this meeting");
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function ask(e?: React.FormEvent) {
    e?.preventDefault();
    const q = question.trim();
    if (!q || asking) return;
    setAsking(true);
    setQuestion("");
    try {
      const r = await api<{ entry: QA; saved: boolean }>(`/api/agent/meetings/${id}/ask`, { body: { question: q, tz: tz() } });
      if (r.saved && view) setView({ ...view, qa: [...view.qa, r.entry] });
      else setExtra((x) => [...x, r.entry]);
      setTimeout(() => endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 50);
    } catch (err) {
      setQuestion(q);
      toast((err as Error).message);
    } finally {
      setAsking(false);
    }
  }

  /** Record your decision on the agent's proposal. Approving saves the schedule as a roadmap, in this browser, as you. */
  async function decide(approve: boolean) {
    if (!proposal) return;
    setDeciding(true);
    try {
      let result = "";
      if (approve) {
        const p = proposal.payload;
        const phases = (p.phases ?? []).map((ph) => ({ id: uid(), title: ph.title, items: ph.items }));
        const rm = createRoadmap({
          title: p.title ?? `My schedule: ${title}`,
          description: p.description ?? "",
          entryId: undefined,
          phases: phases.map(({ id: pid, title: t }) => ({ id: pid, title: t })),
          items: phases.flatMap((ph) => ph.items.map((t) => ({ id: uid(), phaseId: ph.id, title: t, done: false }))),
        });
        result = `/roadmaps/${rm.id}`;
      }
      await api(`/api/agent/actions/${proposal.id}`, { method: "PATCH", body: { status: approve ? "done" : "rejected", result } });
      setProposal(null);
      toast(approve ? "Added to your schedule" : "Declined — nothing was saved", approve ? result : undefined);
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setDeciding(false);
    }
  }

  function saveRoadmap() {
    if (!view) return;
    const days = [...new Set(view.plan.tasks.map((t) => t.date))];
    const phases = days.map((d) => ({ id: uid(), title: dayLabel(d).replace(/^(Today|Tomorrow) · /, "") }));
    const rm = createRoadmap({
      title: `My plan: ${title}`,
      description: view.plan.overview.slice(0, 1000),
      entryId: undefined,
      phases,
      items: view.plan.tasks.map((t) => ({
        id: uid(),
        phaseId: phases[days.indexOf(t.date)].id,
        title: `${t.start} · ${t.title}${t.due ? ` (due ${t.due})` : ""}`,
        done: false,
      })),
    });
    toast("Saved as a roadmap", `/roadmaps/${rm.id}`);
  }

  function downloadIcs() {
    if (!view) return;
    const blob = new Blob([toIcs(title, view.plan.tasks)], { type: "text/calendar" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${title.replace(/[^\w\- ]+/g, "").trim() || "meeting"}-plan.ics`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  const plan = view?.plan;
  const days = plan ? [...new Set(plan.tasks.map((t) => t.date))] : [];
  const total = plan?.tasks.reduce((s, t) => s + t.minutes, 0) ?? 0;
  const qa = [...(view?.qa ?? []), ...extra];

  return (
    <div className={compact ? "border-b border-line p-3" : "panel overflow-hidden"}>
      <div className={`chat-hero-glow flex items-start justify-between gap-3 ${compact ? "-m-3 mb-0 p-3" : "border-b border-line p-5"}`}>
        <div className="min-w-0">
          <h3 className="flex items-center gap-2 text-[14.5px] font-semibold">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent text-accent-fg">
              <WandSparklesIcon size={14} />
            </span>
            My work plan
          </h3>
          <p className="mt-1 text-[12.5px] text-muted">
            Record the meeting for your agent: it picks out what&apos;s yours and plans your schedule, and saves it only when you approve. Only you see this.
          </p>
        </div>
        <button
          className="btn-primary h-8 shrink-0 px-3 text-[12.5px]"
          disabled={busy || transcriptCount === 0}
          onClick={() => void build()}
          title={transcriptCount ? "" : "Needs a transcript — turn on captions during the call"}
        >
          <SparklesIcon size={13} /> {busy ? "Listening…" : plan ? "Rebuild" : "Build my plan"}
        </button>
      </div>

      <div className={compact ? "pt-3" : "p-5"}>
        {settings && (!settings.readMeetings || !settings.autoPlan) && (
          <p className="mb-3 rounded-xl bg-panel-2 px-3 py-2 text-[12px] text-muted">
            {!settings.readMeetings
              ? "Your assistant isn't allowed to read meetings, so it can't plan from recordings. "
              : "Automatic planning is off: when you stop recording, use Build my plan yourself. "}
            <Link href="/assistant" className="font-medium text-accent hover:underline">
              Change in Assistant settings
            </Link>
          </p>
        )}
        {proposal && (
          <div className="mb-4 rounded-xl border border-accent/40 bg-accent-soft p-3">
            <p className="text-[13px] font-semibold">{proposal.title}</p>
            {proposal.summary && <p className="mt-0.5 text-[12px] text-muted">{proposal.summary}</p>}
            <div className="mt-2.5 flex justify-end gap-2">
              <button className="btn h-8 text-[12.5px]" disabled={deciding} onClick={() => void decide(false)}>
                Decline
              </button>
              <button className="btn-primary h-8 text-[12.5px]" disabled={deciding} onClick={() => void decide(true)}>
                <CheckIcon size={14} /> {deciding ? "Saving…" : "Approve"}
              </button>
            </div>
          </div>
        )}
        {view === undefined ? (
          <div className="h-16 animate-pulse rounded-xl bg-hover" />
        ) : busy && !plan ? (
          <div className="space-y-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded-xl bg-hover" style={{ animationDelay: `${i * 120}ms` }} />
            ))}
            <p className="text-center text-[12px] text-muted">Reading the transcript and planning your week…</p>
          </div>
        ) : !plan ? (
          <p className="rounded-xl border border-dashed border-line px-3 py-4 text-center text-[12.5px] text-muted">
            {transcriptCount === 0 ? (
              <>
                Nothing recorded yet. Press <b>Record for my AI agent</b> in the call (or turn on <b>Captions</b>) — what you say becomes the transcript your agent plans from.
              </>
            ) : (
              <>
                {transcriptCount} transcript line{transcriptCount === 1 ? "" : "s"} ready. Click <b>Build my plan</b> to get your schedule of work.
              </>
            )}
          </p>
        ) : (
          <div className="space-y-4">
            <p className="whitespace-pre-wrap text-[13.5px] leading-relaxed">{plan.overview}</p>

            {plan.tasks.length > 0 && (
              <>
                <div className="flex flex-wrap items-center gap-2 text-[12px] text-muted">
                  <span className="flex items-center gap-1 rounded-full bg-hover px-2.5 py-1">
                    <CheckCount n={plan.tasks.length} /> tasks
                  </span>
                  <span className="flex items-center gap-1 rounded-full bg-hover px-2.5 py-1">
                    <ClockIcon size={12} /> {hours(total)}
                  </span>
                  <span className="flex items-center gap-1 rounded-full bg-hover px-2.5 py-1">
                    <CalendarDaysIcon size={12} /> {days.length} day{days.length === 1 ? "" : "s"}
                  </span>
                </div>

                <div className="space-y-4">
                  {days.map((d) => (
                    <div key={d}>
                      <p className="mb-1.5 text-[11.5px] font-semibold uppercase tracking-wide text-accent">{dayLabel(d)}</p>
                      <ol className="relative space-y-2 border-l-2 border-accent/25 pl-4">
                        {plan.tasks
                          .filter((t) => t.date === d)
                          .map((t, i) => (
                            <li key={i} className="relative">
                              <span className="absolute -left-[21px] top-3 h-2.5 w-2.5 rounded-full border-2 border-panel bg-accent" />
                              <div className="rounded-xl border border-line bg-panel-2 p-3">
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                  <span className="font-mono text-[11.5px] text-muted">
                                    {t.start}–{endOf(t.start, t.minutes)}
                                  </span>
                                  <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold uppercase ${PRIORITY[t.priority]}`}>{t.priority}</span>
                                  {t.due && <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[10.5px] font-semibold text-accent">due {new Date(`${t.due}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</span>}
                                </div>
                                <p className="mt-1 text-[13.5px] font-semibold">{t.title}</p>
                                {t.detail && <p className="mt-0.5 text-[12.5px] text-muted">{t.detail}</p>}
                                {t.source && <p className="mt-1.5 border-l-2 border-line pl-2 text-[11.5px] italic text-faint">{t.source}</p>}
                              </div>
                            </li>
                          ))}
                      </ol>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap gap-2">
                  <button className="btn h-8 text-[12.5px]" onClick={downloadIcs}>
                    <CalendarPlusIcon size={13} /> Add to calendar
                  </button>
                  <button className="btn h-8 text-[12.5px]" onClick={saveRoadmap}>
                    <MapIcon size={13} /> Save as roadmap
                  </button>
                </div>
              </>
            )}

            {plan.questions.length > 0 && (
              <div className="rounded-xl bg-warn/10 p-3">
                <p className="flex items-center gap-1.5 text-[12px] font-semibold text-warn">
                  <HelpCircleIcon size={13} /> To clarify
                </p>
                <ul className="mt-1 list-disc space-y-0.5 pl-5 text-[12.5px]">
                  {plan.questions.map((q, i) => (
                    <li key={i}>
                      <button className="text-left hover:text-accent" onClick={() => setQuestion(q)} title="Ask your agent">
                        {q}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* Ask */}
        {(plan || transcriptCount > 0) && (
          <div className="mt-4 border-t border-line pt-4">
            <p className="text-[12.5px] font-semibold">Ask your agent about this meeting</p>
            {qa.length > 0 && (
              <div className={`mt-2 space-y-3 overflow-y-auto ${compact ? "max-h-[36vh]" : "max-h-96"}`}>
                {qa.map((x, i) => (
                  <div key={i} className="space-y-1.5">
                    <div className="flex justify-end">
                      <span className="bubble-mine max-w-[85%] rounded-2xl rounded-br-md px-3 py-1.5 text-[13px] text-accent-fg">{x.q}</span>
                    </div>
                    <div className="bubble-theirs max-w-[95%] rounded-2xl rounded-bl-md border border-line bg-panel px-3 py-2 text-[13px]">
                      <Markdown text={x.a} />
                    </div>
                  </div>
                ))}
                <div ref={endRef} />
              </div>
            )}
            {asking && <p className="mt-2 animate-pulse text-[12px] text-muted">Thinking…</p>}
            <form onSubmit={ask} className="mt-2 flex items-center gap-1 rounded-full border border-line bg-panel-2 p-1 focus-within:border-accent">
              <input
                className="min-w-0 flex-1 bg-transparent px-3 text-[13px] outline-none"
                placeholder={plan ? "What's my deadline for…? What did we decide on…?" : "What was decided? What do I need to do?"}
                value={question}
                maxLength={1000}
                onChange={(e) => setQuestion(e.target.value)}
              />
              <button className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-accent-fg disabled:opacity-40" disabled={!question.trim() || asking} aria-label="Ask">
                <SendIcon size={14} />
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}

const CheckCount = ({ n }: { n: number }) => <b className="text-fg">{n}</b>;
