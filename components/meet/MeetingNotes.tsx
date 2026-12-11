"use client";

import { BotIcon, CheckSquareIcon, MapIcon, SendIcon, SparklesIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { MeetingInfo } from "@/lib/meeting";
import { createRoadmap, uid } from "@/lib/store";
import { toast } from "@/lib/ui";

type Notes = NonNullable<MeetingInfo["notes"]>;
type Line = { name: string; from: string; text: string; at: string };

/**
 * Transcript (from people who turned captions on) and AI notes. Only the host's agent writes notes;
 * saving tasks or posting the notes to the chat always needs a click from a person.
 */
export function MeetingNotes({ id, info, onChanged, compact }: { id: string; info: MeetingInfo; onChanged: (n: Notes) => void; compact?: boolean }) {
  const [lines, setLines] = useState<Line[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState<number[]>([]);
  const notes = info.notes;

  useEffect(() => {
    const load = () => api<{ lines: Line[] }>(`/api/meetings/${id}/transcript`).then((r) => setLines(r.lines), () => setLines([]));
    void load();
    const t = setInterval(load, 10_000);
    return () => clearInterval(t);
  }, [id]);

  useEffect(() => setPicked(notes ? notes.actions.map((_, i) => i) : []), [notes]);

  async function generate() {
    setBusy(true);
    try {
      const r = await api<{ notes: Notes }>(`/api/agent/meetings/${id}/notes`, { body: {} });
      onChanged(r.notes);
      toast("Notes ready");
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function saveTasks() {
    if (!notes) return;
    const phase = { id: uid(), title: "Action items" };
    const rm = createRoadmap({
      title: `Meeting: ${info.title}`,
      description: notes.summary.slice(0, 1000),
      entryId: undefined,
      phases: [phase],
      items: notes.actions.filter((_, i) => picked.includes(i)).map((a) => ({ id: uid(), phaseId: phase.id, title: a.owner ? `${a.task} (${a.owner})` : a.task, done: false })),
    });
    toast("Saved as a roadmap", `/roadmaps/${rm.id}`);
  }

  async function share() {
    if (!notes || !info.conv) return;
    const text = [
      `📝 Notes from “${info.title}”`,
      "",
      notes.summary,
      notes.decisions.length ? `\nDecisions:\n${notes.decisions.map((d) => `• ${d}`).join("\n")}` : "",
      notes.actions.length ? `\nAction items:\n${notes.actions.map((a) => `☐ ${a.task}${a.owner ? ` — ${a.owner}` : ""}`).join("\n")}` : "",
    ].join("\n");
    try {
      await api(`/api/chat/${info.conv.id}/messages`, { body: { kind: "text", text: text.slice(0, 5000) } });
      toast("Notes posted to the chat");
    } catch (e) {
      toast((e as Error).message);
    }
  }

  return (
    <div className={compact ? "p-3" : "panel p-5"}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-[14px] font-semibold">
          <BotIcon size={16} className="text-accent" /> AI meeting notes
        </h3>
        {info.isHost && (
          <button className="btn-primary h-8 px-3 text-[12.5px]" disabled={busy || !lines?.length} onClick={generate} title={lines?.length ? "" : "Needs a transcript — turn on captions during the call"}>
            <SparklesIcon size={13} /> {busy ? "Writing…" : notes ? "Regenerate" : "Generate"}
          </button>
        )}
      </div>
      {!notes ? (
        <p className="mt-2 text-[12.5px] text-muted">
          {info.isHost
            ? "Your AI agent turns the captions people chose to share into a summary, decisions and action items."
            : "The host can generate notes from the shared captions."}
        </p>
      ) : (
        <div className="mt-3 space-y-3 text-[13.5px]">
          <p className="whitespace-pre-wrap">{notes.summary}</p>
          {notes.decisions.length > 0 && (
            <div>
              <p className="text-[12px] font-semibold uppercase tracking-wide text-muted">Decisions</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5">
                {notes.decisions.map((d, i) => (
                  <li key={i}>{d}</li>
                ))}
              </ul>
            </div>
          )}
          {notes.actions.length > 0 && (
            <div>
              <p className="text-[12px] font-semibold uppercase tracking-wide text-muted">Action items</p>
              {notes.actions.map((a, i) => (
                <label key={i} className="mt-1 flex items-start gap-2">
                  <input type="checkbox" className="mt-1" checked={picked.includes(i)} onChange={(e) => setPicked((p) => (e.target.checked ? [...p, i] : p.filter((x) => x !== i)))} />
                  <span>
                    {a.task}
                    {a.owner && <span className="text-muted"> — {a.owner}</span>}
                  </span>
                </label>
              ))}
            </div>
          )}
          <div className="flex flex-wrap gap-2 pt-1">
            {notes.actions.length > 0 && (
              <button className="btn h-8 text-[12.5px]" disabled={!picked.length} onClick={saveTasks}>
                <MapIcon size={13} /> Save {picked.length} as roadmap
              </button>
            )}
            {info.conv && (
              <button className="btn h-8 text-[12.5px]" onClick={share}>
                <SendIcon size={13} /> Post to chat
              </button>
            )}
          </div>
        </div>
      )}

      <div className="mt-5 border-t border-line pt-4">
        <p className="flex items-center gap-2 text-[13px] font-semibold">
          <CheckSquareIcon size={14} className="text-muted" /> Transcript {lines && lines.length > 0 && <span className="font-normal text-muted">· {lines.length} line{lines.length === 1 ? "" : "s"}</span>}
        </p>
        <div className={`mt-2 space-y-1.5 overflow-y-auto text-[12.5px] ${compact ? "max-h-[40vh]" : "max-h-80"}`}>
          {lines === null ? (
            <p className="text-muted">Loading…</p>
          ) : lines.length === 0 ? (
            <p className="text-muted">
              No transcript yet. People who turn on <b>Captions</b> in the call share their speech as text here.
            </p>
          ) : (
            lines.map((l, i) => (
              <p key={i}>
                <span className="text-faint">{new Date(l.at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}</span> <b>{l.name}:</b> {l.text}
              </p>
            ))
          )}
        </div>
        <Link href="/assistant" className="mt-3 inline-block text-[12px] font-medium text-accent hover:underline">
          Ask your AI agent about this meeting →
        </Link>
      </div>
    </div>
  );
}
