"use client";

import {
  BotIcon,
  CaptionsIcon,
  CopyIcon,
  HandIcon,
  MessageSquareIcon,
  MicIcon,
  MicOffIcon,
  MonitorUpIcon,
  MousePointer2Icon,
  PhoneOffIcon,
  ScrollTextIcon,
  UsersIcon,
  VideoIcon,
  VideoOffIcon,
  XIcon,
} from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Thread } from "@/components/chat/Thread";
import { MeetingNotes } from "@/components/meet/MeetingNotes";
import { MeetingPlan } from "@/components/meet/MeetingPlan";
import { Avatar } from "@/components/social";
import { api } from "@/lib/api";
import { useCaptions, useMeeting, type MeetingInfo, type Participant, type Pointer } from "@/lib/meeting";
import { useMe } from "@/lib/me";
import { toast } from "@/lib/ui";

function Video({ stream, muted = false, mirror = false, contain = false }: { stream: MediaStream | null; muted?: boolean; mirror?: boolean; contain?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (ref.current && ref.current.srcObject !== stream) ref.current.srcObject = stream;
  }, [stream]);
  return (
    <video
      ref={ref}
      autoPlay
      playsInline
      muted={muted}
      className={`h-full w-full bg-black ${contain ? "object-contain" : "object-cover"}`}
      style={mirror ? { transform: "scaleX(-1)" } : undefined}
    />
  );
}

const fmtWhen = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "";

export default function MeetPage() {
  const { id } = useParams<{ id: string }>();
  const me = useMe();
  const router = useRouter();
  const m = useMeeting(id, me?.id);
  const [loadErr, setLoadErr] = useState("");
  const [panel, setPanel] = useState<"people" | "chat" | "notes" | null>(null);
  const [assistMode, setAssistMode] = useState(false);
  const lastPtr = useRef(0);
  const { info, setInfo } = m;

  useEffect(() => {
    api<{ meeting: MeetingInfo }>(`/api/meetings/${id}`).then(
      (r) => setInfo(r.meeting),
      (e: Error) => setLoadErr(e.message),
    );
  }, [id, setInfo]);

  const captionsSupported = useCaptions(m.joined && m.captionsOn, (text) => {
    void api(`/api/meetings/${id}/transcript`, { body: { text } }).catch(() => {});
  });

  if (loadErr)
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <p className="text-[15px] font-semibold">{loadErr}</p>
        <Link href="/chat" className="btn mt-4 h-9">
          Back to chats
        </Link>
      </div>
    );
  if (!info || !me) return <div className="mx-auto mt-6 h-[70vh] max-w-6xl animate-pulse rounded-2xl bg-hover" />;

  /* ---------------- lobby ---------------- */
  if (!m.joined) {
    const ended = m.ended || (info.status === "ended" && !info.isHost && info.participants.length === 0 && Boolean(info.endedAt));
    return (
      <div className="mx-auto grid max-w-5xl gap-6 px-4 py-8 lg:grid-cols-[1.3fr_1fr]">
        <div className="relative aspect-video overflow-hidden rounded-2xl border border-line bg-black">
          {m.local && m.cam ? (
            <Video stream={m.local} muted mirror />
          ) : (
            <div className="flex h-full items-center justify-center">
              <Avatar user={me} size={96} />
            </div>
          )}
          <div className="absolute inset-x-0 bottom-3 flex justify-center gap-2">
            {!m.local ? (
              <button className="btn-primary h-10" onClick={() => void m.startMedia()}>
                <VideoIcon size={16} /> Turn on camera &amp; mic
              </button>
            ) : (
              <>
                <RoundBtn on={m.mic} onClick={() => m.setMic(!m.mic)} icon={m.mic ? MicIcon : MicOffIcon} label={m.mic ? "Mute" : "Unmute"} />
                <RoundBtn on={m.cam} onClick={() => m.setCam(!m.cam)} icon={m.cam ? VideoIcon : VideoOffIcon} label={m.cam ? "Camera off" : "Camera on"} />
              </>
            )}
          </div>
        </div>
        <div className="flex flex-col justify-center">
          <p className="text-[12px] font-semibold uppercase tracking-wide text-accent">{info.status === "live" ? "Live now" : info.scheduledFor ? "Scheduled" : "Meeting"}</p>
          <h1 className="mt-1 text-[24px] font-bold">{info.title}</h1>
          {info.scheduledFor && <p className="mt-1 text-[13.5px] text-muted">{fmtWhen(info.scheduledFor)}</p>}
          {info.description && <p className="mt-3 whitespace-pre-wrap text-[13.5px] text-muted">{info.description}</p>}
          <p className="mt-3 text-[13px] text-muted">
            Host: <b className="text-fg">{info.host?.name}</b>
            {info.conv && <> · in {info.conv.type === "channel" ? `#${info.conv.name}` : info.conv.name}</>}
          </p>
          {info.participants.length > 0 && (
            <div className="mt-4 flex items-center gap-2">
              <div className="flex -space-x-2">
                {info.participants.slice(0, 5).map((p) => p.user && <Avatar key={p.id} user={p.user} size={28} className="ring-2 ring-panel" />)}
              </div>
              <span className="text-[12.5px] text-muted">{info.participants.length} in the call</span>
            </div>
          )}
          {info.notetaker && (
            <p className="mt-4 flex items-center gap-2 rounded-xl bg-accent-soft px-3 py-2 text-[12.5px]">
              <BotIcon size={15} className="text-accent" /> The host&apos;s AI notetaker is on in this meeting.
            </p>
          )}
          {m.error && <p className="mt-3 text-[12.5px] text-warn">{m.error}</p>}
          <div className="mt-6 flex flex-wrap gap-2">
            {ended && !info.isHost ? (
              <p className="text-[13.5px] text-muted">This meeting has ended.</p>
            ) : (
              <button className="btn-primary h-11 px-6 text-[14px]" onClick={m.join}>
                {info.status === "ended" && info.isHost ? "Start again" : "Join now"}
              </button>
            )}
            <button
              className="btn h-11"
              onClick={() => navigator.clipboard.writeText(location.href).then(() => toast("Meeting link copied — only people in this chat can join"))}
            >
              <CopyIcon size={15} /> Copy link
            </button>
          </div>
          {(info.notes || info.transcriptCount > 0) && (
            <button className="mt-6 self-start text-[13px] font-semibold text-accent hover:underline" onClick={() => setPanel("notes")}>
              Your work plan, notes &amp; transcript →
            </button>
          )}
        </div>
        {panel === "notes" && (
          <div className="grid gap-6 lg:col-span-2 lg:grid-cols-2">
            <MeetingPlan id={id} title={info.title} transcriptCount={info.transcriptCount} />
            <MeetingNotes id={id} info={info} onChanged={(n) => setInfo({ ...info, notes: n })} />
          </div>
        )}
      </div>
    );
  }

  /* ---------------- in the call ---------------- */
  const others = info.participants.filter((p) => p.id !== me.id);
  const sharer = info.participants.find((p) => p.screen);
  const iShare = Boolean(m.screen);
  const granted = info.assist.granted;
  const canPoint = Boolean(sharer) && (sharer!.id === me.id || granted.includes(me.id));
  const screenStream = iShare ? m.screen : sharer ? m.remotes[sharer.id]?.screen : null;
  const nameOf = (uid: string) => info.participants.find((p) => p.id === uid)?.user?.name.split(" ")[0] ?? "Someone";
  const myRequestPending = info.assist.requests.includes(me.id);

  async function assist(action: string, userId?: string) {
    try {
      await api(`/api/meetings/${id}/assist`, { body: { action, userId } });
      if (action === "request") toast("Asked to point on the shared screen");
    } catch (e) {
      toast((e as Error).message);
    }
  }

  return (
    <div className="flex h-[calc(100dvh-80px)] flex-col px-3 pb-3 pt-3 lg:px-6">
      {info.notetaker && (
        <div className="mb-2 flex flex-wrap items-center justify-center gap-2 rounded-xl bg-accent-soft px-3 py-1.5 text-[12.5px]">
          <BotIcon size={14} className="text-accent" />
          {m.captionsOn ? (
            <span>AI agent is listening — your captions go into the transcript that notes and everyone&apos;s work plans are built from.</span>
          ) : (
            <>
              <span>AI agent is listening to this meeting. Share your voice so your tasks make it into the plan?</span>
              <button
                className="btn-primary h-7 px-2.5 text-[12px]"
                onClick={() => {
                  if (!captionsSupported) return toast("Live captions need Chrome or Edge.");
                  m.setCaptionsOn(true);
                  toast("Captions on — your speech is transcribed and shared with this meeting");
                }}
              >
                <CaptionsIcon size={13} /> Share my captions
              </button>
            </>
          )}
        </div>
      )}
      {sharer?.id === me.id && info.assist.requests.length > 0 && (
        <div className="mb-2 flex flex-wrap items-center justify-center gap-2 rounded-xl border border-line bg-panel px-3 py-2 text-[13px]">
          <MousePointer2Icon size={14} className="text-accent" />
          {info.assist.requests.map((u) => (
            <span key={u} className="flex items-center gap-2">
              <b>{nameOf(u)}</b> wants to point on your screen
              <button className="btn-primary h-7 px-2.5 text-[12px]" onClick={() => assist("grant", u)}>
                Allow
              </button>
              <button className="btn h-7 px-2.5 text-[12px]" onClick={() => assist("deny", u)}>
                Deny
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="flex min-h-0 flex-1 gap-3">
        <div className="relative flex min-h-0 min-w-0 flex-1 flex-col gap-3">
          {sharer && (
            <div
              className={`relative min-h-0 flex-[3] overflow-hidden rounded-2xl border border-line bg-black ${assistMode && canPoint ? "cursor-crosshair" : ""}`}
              onMouseMove={(e) => {
                if (!assistMode || !canPoint || Date.now() - lastPtr.current < 40) return;
                lastPtr.current = Date.now();
                const r = e.currentTarget.getBoundingClientRect();
                m.sendPointer((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
              }}
              onClick={(e) => {
                if (!assistMode || !canPoint) return;
                const r = e.currentTarget.getBoundingClientRect();
                m.sendPointer((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, true);
              }}
            >
              <Video stream={screenStream ?? null} muted contain />
              <span className="absolute left-3 top-3 rounded-lg bg-black/60 px-2 py-1 text-[12px] text-white">
                {iShare ? "You are sharing your screen" : `${nameOf(sharer.id)}'s screen`}
              </span>
              <Pointers pointers={m.pointers} allowed={[sharer.id, ...granted]} nameOf={nameOf} />
              {!iShare && (
                <div className="absolute right-3 top-3 flex gap-1.5">
                  {granted.includes(me.id) ? (
                    <button className={`h-8 rounded-lg px-3 text-[12px] font-semibold ${assistMode ? "bg-white text-black" : "bg-black/60 text-white"}`} onClick={() => setAssistMode((v) => !v)}>
                      <MousePointer2Icon size={13} className="mr-1 inline" /> {assistMode ? "Pointing" : "Point"}
                    </button>
                  ) : (
                    <button className="h-8 rounded-lg bg-black/60 px-3 text-[12px] font-semibold text-white disabled:opacity-60" disabled={myRequestPending} onClick={() => assist("request")}>
                      {myRequestPending ? "Request sent…" : "Request to assist"}
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          <div className={`grid min-h-0 flex-1 gap-3 ${sharer ? "auto-cols-[minmax(180px,1fr)] grid-flow-col" : others.length === 0 ? "grid-cols-1" : others.length < 2 ? "md:grid-cols-2" : others.length < 4 ? "grid-cols-2" : "grid-cols-2 lg:grid-cols-3"}`}>
            <Tile name={`${me.name} (you)`} user={me} stream={m.local} mirror muted on={m.cam && Boolean(m.local)} mic={m.mic} hand={m.hand} />
            {others.map((p) => (
              <RemoteTile key={p.id} p={p} stream={m.remotes[p.id]?.cam ?? null} state={m.remotes[p.id]?.state} />
            ))}
          </div>

          {m.captionsOn && m.captions.length > 0 && (
            <div className="pointer-events-none absolute inset-x-0 bottom-4 flex flex-col items-center gap-1">
              {m.captions.slice(-2).map((c, i) => (
                <span key={i} className="max-w-[80%] rounded-lg bg-black/75 px-3 py-1.5 text-[14px] text-white">
                  <b>{nameOf(c.from)}:</b> {c.text}
                </span>
              ))}
            </div>
          )}
        </div>

        {panel && (
          <aside className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-panel lg:static lg:z-auto lg:w-[340px] lg:shrink-0 lg:rounded-2xl lg:border lg:border-line">
            <div className="flex h-12 shrink-0 items-center justify-between border-b border-line px-4">
              <h2 className="text-[14px] font-semibold capitalize">{panel === "notes" ? "AI agent & notes" : panel}</h2>
              <button className="icon-btn" onClick={() => setPanel(null)} aria-label="Close">
                <XIcon size={15} />
              </button>
            </div>
            {panel === "people" && (
              <div className="min-h-0 flex-1 overflow-y-auto p-2">
                {info.participants.map((p) => (
                  <div key={p.id} className="flex items-center gap-2.5 rounded-lg px-2 py-1.5">
                    {p.user && <Avatar user={p.user} size={32} />}
                    <span className="min-w-0 flex-1 truncate text-[13px] font-medium">
                      {p.user?.name}
                      {p.id === me.id && " (you)"}
                      {p.id === info.host?.id && <span className="ml-1 text-[11px] text-muted">host</span>}
                    </span>
                    {p.hand && <HandIcon size={14} className="text-warn" />}
                    {p.captions && <CaptionsIcon size={14} className="text-muted" />}
                    {p.mic ? <MicIcon size={14} className="text-muted" /> : <MicOffIcon size={14} className="text-err" />}
                    {sharer?.id === me.id && p.id !== me.id && granted.includes(p.id) && (
                      <button className="text-[11.5px] font-medium text-err hover:underline" onClick={() => assist("revoke", p.id)}>
                        Stop assist
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
            {panel === "chat" && info.conv && (
              <div className="flex min-h-0 flex-1">
                <Thread id={info.conv.id} onBack={() => setPanel(null)} onChanged={() => {}} />
              </div>
            )}
            {panel === "notes" && (
              <div className="min-h-0 flex-1 overflow-y-auto">
                <MeetingPlan id={id} title={info.title} transcriptCount={info.transcriptCount} compact />
                <MeetingNotes id={id} info={info} onChanged={(n) => setInfo({ ...info, notes: n })} compact />
              </div>
            )}
          </aside>
        )}
      </div>

      {/* controls */}
      <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
        <RoundBtn on={m.mic} onClick={() => m.setMic(!m.mic)} icon={m.mic ? MicIcon : MicOffIcon} label={m.mic ? "Mute" : "Unmute"} disabled={!m.local} />
        <RoundBtn on={m.cam} onClick={() => m.setCam(!m.cam)} icon={m.cam ? VideoIcon : VideoOffIcon} label={m.cam ? "Stop video" : "Start video"} disabled={!m.local?.getVideoTracks().length} />
        <RoundBtn on={!iShare} onClick={() => void m.shareScreen()} icon={MonitorUpIcon} label={iShare ? "Stop sharing" : "Share screen"} highlight={iShare} disabled={Boolean(sharer && !iShare)} />
        <RoundBtn on={!m.hand} onClick={() => m.setHand(!m.hand)} icon={HandIcon} label={m.hand ? "Lower hand" : "Raise hand"} highlight={m.hand} />
        <RoundBtn
          on={!m.captionsOn}
          onClick={() => {
            if (!captionsSupported) return toast("Live captions need Chrome or Edge.");
            m.setCaptionsOn(!m.captionsOn);
            if (!m.captionsOn) toast("Captions on — your speech is transcribed and shared with this meeting");
          }}
          icon={CaptionsIcon}
          label={m.captionsOn ? "Captions off" : "Captions on (shares your speech as text)"}
          highlight={m.captionsOn}
        />
        <span className="mx-1 h-8 w-px bg-line" />
        <RoundBtn on onClick={() => setPanel(panel === "people" ? null : "people")} icon={UsersIcon} label="People" highlight={panel === "people"} badge={info.participants.length} />
        {info.conv && <RoundBtn on onClick={() => setPanel(panel === "chat" ? null : "chat")} icon={MessageSquareIcon} label="Chat" highlight={panel === "chat"} />}
        <RoundBtn on onClick={() => setPanel(panel === "notes" ? null : "notes")} icon={ScrollTextIcon} label="AI agent & notes" highlight={panel === "notes"} />
        {info.isHost && (
          <RoundBtn
            on={!info.notetaker}
            onClick={async () => {
              const next = !info.notetaker;
              await api(`/api/meetings/${id}`, { method: "PATCH", body: { notetaker: next } }).catch((e) => toast(e.message));
              setInfo({ ...info, notetaker: next });
              // the agent can only hear people who share captions — start with the host
              if (next && !m.captionsOn && captionsSupported) {
                m.setCaptionsOn(true);
                toast("AI agent on — your captions are on too. Everyone is asked to share theirs.");
              }
            }}
            icon={BotIcon}
            label={info.notetaker ? "Turn off AI notetaker" : "Turn on AI notetaker (everyone is told)"}
            highlight={info.notetaker}
          />
        )}
        <span className="mx-1 h-8 w-px bg-line" />
        <button className="flex h-11 items-center gap-2 rounded-full bg-err px-5 text-[13.5px] font-semibold text-white hover:opacity-90" onClick={() => (m.leave(), router.push(info.conv ? chatHref(info.conv) : "/chat"))}>
          <PhoneOffIcon size={16} /> Leave
        </button>
        {info.isHost && (
          <button
            className="btn h-11 rounded-full"
            onClick={async () => {
              if (!confirm("End the meeting for everyone?")) return;
              await api(`/api/meetings/${id}`, { method: "PATCH", body: { end: true } }).catch(() => {});
              m.leave();
              setPanel("notes");
            }}
          >
            End for all
          </button>
        )}
      </div>
    </div>
  );
}

const chatHref = (c: { id: string; type: string; communitySlug: string | null }) => (c.type === "channel" && c.communitySlug ? `/communities/${c.communitySlug}?ch=${c.id}` : `/chat?c=${c.id}`);

function RoundBtn({
  on,
  onClick,
  icon: Icon,
  label,
  highlight,
  disabled,
  badge,
}: {
  on: boolean;
  onClick: () => void;
  icon: React.ComponentType<{ size?: number }>;
  label: string;
  highlight?: boolean;
  disabled?: boolean;
  badge?: number;
}) {
  return (
    <button
      className={`relative flex h-11 w-11 items-center justify-center rounded-full border transition-colors disabled:opacity-40 ${
        highlight ? "border-accent bg-accent text-accent-fg" : on ? "border-line bg-panel hover:bg-hover" : "border-err bg-err/15 text-err"
      }`}
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
    >
      <Icon size={18} />
      {badge ? <span className="absolute -right-1 -top-1 rounded-full bg-fg px-1.5 text-[10px] font-bold text-bg">{badge}</span> : null}
    </button>
  );
}

function Tile({
  name,
  user,
  stream,
  on,
  mic,
  hand,
  mirror,
  muted,
  status,
}: {
  name: string;
  user: { name: string; image?: string; username?: string };
  stream: MediaStream | null;
  on: boolean;
  mic: boolean;
  hand: boolean;
  mirror?: boolean;
  muted?: boolean;
  status?: string;
}) {
  return (
    <div className="relative min-h-[140px] overflow-hidden rounded-2xl border border-line bg-[#111114]">
      {/* keep the element mounted so remote audio plays even with the camera off */}
      <div className={on ? "h-full" : "h-0 overflow-hidden"}>
        <Video stream={stream} muted={muted} mirror={mirror} />
      </div>
      {!on && (
        <div className="absolute inset-0 flex items-center justify-center">
          <Avatar user={user} size={72} />
        </div>
      )}
      <span className="absolute bottom-2 left-2 flex items-center gap-1.5 rounded-lg bg-black/60 px-2 py-1 text-[12px] text-white">
        {!mic && <MicOffIcon size={12} className="text-red-400" />}
        {name}
      </span>
      {hand && (
        <span className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-warn text-black" title="Hand raised">
          <HandIcon size={16} />
        </span>
      )}
      {status && <span className="absolute left-2 top-2 rounded-md bg-black/60 px-1.5 py-0.5 text-[11px] text-white">{status}</span>}
    </div>
  );
}

function RemoteTile({ p, stream, state }: { p: Participant; stream: MediaStream | null; state?: RTCPeerConnectionState }) {
  const status = !state || state === "new" || state === "connecting" ? "Connecting…" : state === "failed" || state === "disconnected" ? "Reconnecting…" : undefined;
  return <Tile name={p.user?.name ?? "Guest"} user={p.user ?? { name: "?" }} stream={stream} on={p.cam} mic={p.mic} hand={p.hand} status={status} />;
}

const PTR_COLORS = ["#f43f5e", "#22c55e", "#3b82f6", "#eab308", "#a855f7", "#06b6d4"];
function Pointers({ pointers, allowed, nameOf }: { pointers: Record<string, Pointer>; allowed: string[]; nameOf: (id: string) => string }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((x) => x + 1), 500);
    return () => clearInterval(t);
  }, []);
  return (
    <>
      {Object.values(pointers)
        .filter((p) => allowed.includes(p.from) && Date.now() - p.at < 4000)
        .map((p) => {
          const color = PTR_COLORS[[...p.from].reduce((a, c) => a + c.charCodeAt(0), 0) % PTR_COLORS.length];
          return (
            <span key={p.from} className="pointer-events-none absolute transition-all duration-75" style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }}>
              {p.click && Date.now() - p.at < 900 && <span className="absolute -left-4 -top-4 h-8 w-8 animate-ping rounded-full" style={{ background: color, opacity: 0.5 }} />}
              <MousePointer2Icon size={22} style={{ color, fill: color }} />
              <span className="ml-4 rounded px-1.5 py-0.5 text-[11px] font-semibold text-white" style={{ background: color }}>
                {nameOf(p.from)}
              </span>
            </span>
          );
        })}
    </>
  );
}
