"use client";

import {
  BotIcon,
  CaptionsIcon,
  CircleDotIcon,
  CopyIcon,
  HandIcon,
  Maximize2Icon,
  MessageSquareIcon,
  Minimize2Icon,
  MicIcon,
  MicOffIcon,
  MonitorUpIcon,
  MousePointer2Icon,
  PhoneOffIcon,
  ScrollTextIcon,
  ExpandIcon,
  ShrinkIcon,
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
  const camBlank = useBlankCamera(m.cam ? m.local : null);
  const [loadErr, setLoadErr] = useState("");
  const [panel, setPanel] = useState<"people" | "chat" | "notes" | null>(null);
  const [assistMode, setAssistMode] = useState(false);
  /** Set when recording stops: the AI agent panel then builds the schedule from the recording. */
  const [autoPlan, setAutoPlan] = useState(false);
  /** Full screen (browser Fullscreen API): the whole call, or just the shared screen. */
  const callRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const fullscreen = useFullscreen();
  /** Shared screen size inside the call: large (default) or reduced so the video tiles get more room. */
  const [stageSmall, setStageSmall] = useState(false);
  const lastPtr = useRef(0);
  const { info, setInfo } = m;

  useEffect(() => {
    api<{ meeting: MeetingInfo }>(`/api/meetings/${id}`).then(
      (r) => setInfo(r.meeting),
      (e: Error) => setLoadErr(e.message),
    );
  }, [id, setInfo]);

  // Your mic is transcribed while captions are on, or while you record for your agent and aren't muted.
  const captionsSupported = useCaptions(m.joined && (m.captionsOn || (m.recordingOn && m.mic)), (text) => {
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
          {m.local && m.cam && m.local.getVideoTracks().length > 0 ? (
            <Video stream={m.local} muted mirror />
          ) : (
            <div className="flex h-full items-center justify-center">
              <Avatar user={me} size={96} />
            </div>
          )}
          {camBlank && <CameraBlockedHint />}
          {!m.local && (m.mic || m.cam) && (
            <button className="btn absolute left-1/2 top-4 h-8 -translate-x-1/2 text-[12.5px]" onClick={() => void m.startMedia()}>
              <VideoIcon size={14} /> Preview camera &amp; mic
            </button>
          )}
          <div className="absolute inset-x-0 bottom-3 flex justify-center gap-2">
            <RoundBtn on={m.mic} onClick={() => m.setMic(!m.mic)} icon={m.mic ? MicIcon : MicOffIcon} label={m.mic ? "Join with mic off" : "Join with mic on"} />
            <RoundBtn on={m.cam} onClick={() => m.setCam(!m.cam)} icon={m.cam ? VideoIcon : VideoOffIcon} label={m.cam ? "Join with camera off" : "Join with camera on"} />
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
          <p className="mt-4 flex flex-wrap items-center gap-2 text-[12.5px] text-muted">
            You&apos;ll join with
            <AvChip on={m.mic} onIcon={MicIcon} offIcon={MicOffIcon} label="Mic" onClick={() => m.setMic(!m.mic)} />
            <AvChip on={m.cam} onIcon={VideoIcon} offIcon={VideoOffIcon} label="Camera" onClick={() => m.setCam(!m.cam)} />
          </p>
          {m.cameras.length > 0 && (
            <div className="mt-2 flex items-center gap-2 text-[12.5px] text-muted">
              Camera <CameraPicker cameras={m.cameras} value={m.camId} onChange={m.setCamDevice} />
            </div>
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
            <MeetingPlan id={id} title={info.title} transcriptCount={info.transcriptCount} autoBuild={autoPlan} onAutoStarted={() => setAutoPlan(false)} />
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

  const recorders = info.participants.filter((p) => p.recording);

  /** Start recording your voice for your AI agent. Everyone in the call sees it. */
  function startRecording() {
    if (!captionsSupported) return toast("Recording needs Chrome or Edge (it uses the browser's speech recognition).");
    m.setRecordingOn(true);
    toast(m.mic ? "Recording for your AI agent — everyone in the call can see this. Stop it any time." : "Recording is on, but you're muted — unmute to be recorded.");
  }

  /** Stop recording; your agent then builds your schedule from it and asks you to approve it. */
  function stopRecording() {
    m.setRecordingOn(false);
    setAutoPlan(true);
    setPanel("notes");
    toast("Recording stopped — your agent is building your schedule");
  }

  /** Leaving while recording still hands the recording to your agent. */
  function leaveCall() {
    if (m.recordingOn) {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
      void api<{ skipped?: string }>(`/api/agent/meetings/${id}/plan`, { body: { tz, auto: true } }).then(
        (r) => toast(r.skipped ?? "Your agent built your schedule from the meeting — approve it in the meeting's AI agent panel", r.skipped ? undefined : `/meet/${id}`),
        (e: Error) => toast(e.message),
      );
    }
    m.leave();
  }

  /** Mic / camera on or off. If you joined with both off, the devices are started the first time you turn one on. */
  async function toggleDevice(kind: "mic" | "cam") {
    const turnOn = kind === "mic" ? !m.mic : !m.cam;
    if (turnOn && !m.local) {
      // the other device keeps its current on/off state: it's applied to the new tracks
      if (!(await m.startMedia())) return;
    }
    if (kind === "mic") m.setMic(turnOn);
    else m.setCam(turnOn);
  }

  /** Host only: the meeting notetaker writes notes for everyone (everyone is told). */
  async function setNotetaker(next: boolean) {
    try {
      await api(`/api/meetings/${id}`, { method: "PATCH", body: { notetaker: next } });
    } catch (e) {
      return toast((e as Error).message);
    }
    setInfo({ ...info!, notetaker: next });
    // the agent can only hear people who share their voice — start with the host
    if (next && !m.captionsOn && captionsSupported) {
      m.setCaptionsOn(true);
      toast("Notetaker on — your captions are on too. Everyone is asked to share theirs.");
    }
  }

  async function assist(action: string, userId?: string) {
    try {
      await api(`/api/meetings/${id}/assist`, { body: { action, userId } });
      if (action === "request") toast("Asked to point on the shared screen");
    } catch (e) {
      toast((e as Error).message);
    }
  }

  return (
    <div ref={callRef} className={`flex flex-col bg-bg px-3 pb-3 pt-3 lg:px-6 ${fullscreen === callRef.current && fullscreen ? "h-[100dvh]" : "h-[calc(100dvh-80px)]"}`}>
      {(recorders.length > 0 || m.recordingOn) && (
        <div className="mb-2 flex flex-wrap items-center justify-center gap-2 rounded-xl bg-ok/10 px-3 py-1.5 text-[12.5px]">
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-ok" aria-hidden />
          {m.recordingOn ? (
            <>
              <span>
                <b>You&apos;re recording for your AI agent.</b> {m.mic ? "Your voice is saved to the transcript" : "Paused while you're muted"}. When you stop, your agent builds your schedule
                and asks you to approve it.
              </span>
              <button className="btn h-7 px-2.5 text-[12px]" onClick={stopRecording}>
                Stop recording
              </button>
            </>
          ) : (
            <>
              <span>
                <b>{recorders.map((p) => p.user?.name.split(" ")[0] ?? "Someone").join(", ")}</b> {recorders.length === 1 ? "is" : "are"} recording for their AI agent. Your
                voice is recorded only if you turn recording on too.
              </span>
              <button className="btn h-7 px-2.5 text-[12px]" onClick={startRecording}>
                <CircleDotIcon size={13} /> Record my voice too
              </button>
            </>
          )}
        </div>
      )}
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
              ref={stageRef}
              className={`group/stage relative min-h-0 overflow-hidden rounded-2xl border border-line bg-black ${stageSmall ? "flex-1" : "flex-[3]"} ${assistMode && canPoint ? "cursor-crosshair" : ""}`}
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
              <div className={`absolute bottom-3 right-3 flex gap-1.5 transition-opacity ${fullscreen === stageRef.current && fullscreen ? "" : "opacity-0 focus-within:opacity-100 group-hover/stage:opacity-100"}`}>
                {fullscreen !== stageRef.current && (
                  <StageBtn
                    onClick={() => setStageSmall((v) => !v)}
                    icon={stageSmall ? ExpandIcon : ShrinkIcon}
                    label={stageSmall ? "Enlarge shared screen" : "Reduce shared screen"}
                  />
                )}
                <StageBtn
                  onClick={() => toggleFullscreen(stageRef.current)}
                  icon={fullscreen === stageRef.current && fullscreen ? Minimize2Icon : Maximize2Icon}
                  label={fullscreen === stageRef.current && fullscreen ? "Exit full screen (Esc)" : "Full screen"}
                />
              </div>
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
            <Tile name={`${me.name} (you)`} user={me} stream={m.local} mirror muted on={m.cam && Boolean(m.local?.getVideoTracks().length)} mic={m.mic} hand={m.hand} blocked={camBlank} />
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
              <h2 className="flex items-center gap-2 text-[14px] font-semibold capitalize">
                {panel === "notes" && <BotIcon size={15} className="text-accent" />}
                {panel === "notes" ? "AI agent" : panel}
              </h2>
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
                    {p.recording && <CircleDotIcon size={14} className="text-ok" aria-label="Recording" />}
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
              <div className="flex min-h-0 min-w-0 flex-1">
                <Thread id={info.conv.id} onBack={() => setPanel(null)} onChanged={() => {}} embedded />
              </div>
            )}
            {panel === "notes" && (
              <div className="min-h-0 flex-1 overflow-y-auto">
                <div className="space-y-2 border-b border-line p-3">
                  <AgentSwitch
                    icon={CircleDotIcon}
                    title="My recorder"
                    hint={m.recordingOn ? (m.mic ? "Recording your voice. Stop to build your schedule." : "Paused while you're muted.") : "Record your voice so your agent can plan your work."}
                    on={m.recordingOn}
                    onLabel={m.mic ? "Active" : "Paused"}
                    onToggle={() => (m.recordingOn ? stopRecording() : startRecording())}
                  />
                  <AgentSwitch
                    icon={ScrollTextIcon}
                    title="Meeting notetaker"
                    hint={
                      info.isHost
                        ? "Writes notes for everyone and asks people to share their voice. Everyone is told."
                        : `Turned on by the host${info.host ? ` (${info.host.name.split(" ")[0]})` : ""}. Notes are shared with everyone.`
                    }
                    on={info.notetaker}
                    onLabel="On"
                    onToggle={info.isHost ? () => void setNotetaker(!info.notetaker) : undefined}
                  />
                </div>
                <MeetingPlan id={id} title={info.title} transcriptCount={info.transcriptCount} compact autoBuild={autoPlan} onAutoStarted={() => setAutoPlan(false)} />
                <MeetingNotes id={id} info={info} onChanged={(n) => setInfo({ ...info, notes: n })} compact />
              </div>
            )}
          </aside>
        )}
      </div>

      {/* controls */}
      <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
        <RoundBtn on={m.mic} onClick={() => void toggleDevice("mic")} icon={m.mic ? MicIcon : MicOffIcon} label={m.mic ? "Mute" : "Unmute"} />
        <RoundBtn
          on={m.cam}
          onClick={() => void toggleDevice("cam")}
          icon={m.cam ? VideoIcon : VideoOffIcon}
          label={m.cam ? "Turn camera off" : "Turn camera on"}
        />
        {m.cameras.length > 1 && <CameraPicker cameras={m.cameras} value={m.camId} onChange={m.setCamDevice} compact />}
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
        <RecordBtn active={m.recordingOn} muted={!m.mic} onClick={() => (m.recordingOn ? stopRecording() : startRecording())} />
        <span className="mx-1 h-8 w-px bg-line" />
        <RoundBtn on onClick={() => setPanel(panel === "people" ? null : "people")} icon={UsersIcon} label="People" highlight={panel === "people"} badge={info.participants.length} />
        {info.conv && <RoundBtn on onClick={() => setPanel(panel === "chat" ? null : "chat")} icon={MessageSquareIcon} label="Chat" highlight={panel === "chat"} />}
        <RoundBtn
          on
          onClick={() => setPanel(panel === "notes" ? null : "notes")}
          icon={BotIcon}
          label="AI agent: recorder, notetaker, work plan and notes"
          highlight={panel === "notes"}
          dot={info.notetaker || m.recordingOn}
        />
        <RoundBtn
          on
          onClick={() => toggleFullscreen(callRef.current)}
          icon={fullscreen === callRef.current && fullscreen ? Minimize2Icon : Maximize2Icon}
          label={fullscreen === callRef.current && fullscreen ? "Exit full screen (Esc)" : "Full screen"}
          highlight={Boolean(fullscreen) && fullscreen === callRef.current}
        />
        <span className="mx-1 h-8 w-px bg-line" />
        <button className="flex h-11 items-center gap-2 rounded-full bg-err px-5 text-[13.5px] font-semibold text-white hover:opacity-90" onClick={() => (leaveCall(), router.push(info.conv ? chatHref(info.conv) : "/chat"))}>
          <PhoneOffIcon size={16} /> Leave
        </button>
        {info.isHost && (
          <button
            className="btn h-11 rounded-full"
            onClick={async () => {
              if (!confirm("End the meeting for everyone?")) return;
              await api(`/api/meetings/${id}`, { method: "PATCH", body: { end: true } }).catch(() => {});
              if (m.recordingOn) setAutoPlan(true);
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

/** Which camera to use (when the computer has several, e.g. a built-in, an infrared or a virtual camera). */
function CameraPicker({ cameras, value, onChange, compact }: { cameras: { id: string; label: string }[]; value: string; onChange: (id: string) => void; compact?: boolean }) {
  return (
    <select
      aria-label="Camera"
      title="Choose camera"
      value={cameras.some((c) => c.id === value) ? value : ""}
      onChange={(e) => onChange(e.target.value)}
      className={`input cursor-pointer truncate py-0 text-[12.5px] ${compact ? "h-11 w-36 rounded-full" : "h-8 max-w-64 rounded-lg"}`}
    >
      <option value="">Default camera</option>
      {cameras.map((c) => (
        <option key={c.id} value={c.id}>
          {c.label}
        </option>
      ))}
    </select>
  );
}

/** Lobby choice: join with this device on or off (remembered for next time). */
function AvChip({
  on,
  onIcon: OnIcon,
  offIcon: OffIcon,
  label,
  onClick,
}: {
  on: boolean;
  onIcon: React.ComponentType<{ size?: number }>;
  offIcon: React.ComponentType<{ size?: number }>;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={on}
      title={`Click to join with the ${label.toLowerCase()} ${on ? "off" : "on"}`}
      className={`flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[12px] font-semibold transition-colors ${
        on ? "border-ok/40 bg-ok/10 text-ok" : "border-err/40 bg-err/10 text-err"
      }`}
    >
      {on ? <OnIcon size={13} /> : <OffIcon size={13} />} {label} {on ? "on" : "off"}
    </button>
  );
}

/** One AI agent feature with its state and an on/off switch (no switch when `onToggle` is missing). */
function AgentSwitch({
  icon: Icon,
  title,
  hint,
  on,
  onLabel,
  onToggle,
}: {
  icon: React.ComponentType<{ size?: number; className?: string }>;
  title: string;
  hint: string;
  on: boolean;
  onLabel: string;
  onToggle?: () => void;
}) {
  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-line bg-panel-2 p-2.5">
      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${on ? "bg-ok/12 text-ok" : "bg-hover text-muted"}`}>
        <Icon size={15} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2 text-[13px] font-semibold">
          {title}
          <span className={`rounded-full px-1.5 py-px text-[10.5px] font-semibold ${on ? "bg-ok/12 text-ok" : "bg-hover text-muted"}`}>{on ? onLabel : "Off"}</span>
        </span>
        <span className="mt-0.5 block text-[11.5px] leading-snug text-muted">{hint}</span>
      </span>
      {onToggle && (
        <button
          role="switch"
          aria-checked={on}
          aria-label={`${title}: ${on ? "turn off" : "turn on"}`}
          onClick={onToggle}
          className={`relative mt-1 h-5 w-9 shrink-0 rounded-full transition-colors ${on ? "bg-ok" : "bg-line-strong"}`}
        >
          <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${on ? "left-[18px]" : "left-0.5"}`} />
        </button>
      )}
    </div>
  );
}

/** The element that is full screen right now (or null), kept in sync with Esc and the browser's own controls. */
function useFullscreen() {
  const [el, setEl] = useState<Element | null>(null);
  useEffect(() => {
    const sync = () => setEl(document.fullscreenElement);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);
  return el;
}

/** Make `el` full screen; if it already is, go back to the normal size. */
function toggleFullscreen(el: HTMLElement | null) {
  if (!el) return;
  if (document.fullscreenElement === el) void document.exitFullscreen().catch(() => {});
  else if (!document.fullscreenEnabled) toast("Full screen isn't available in this browser.");
  else void el.requestFullscreen().catch(() => toast("Couldn't switch to full screen."));
}

function StageBtn({ onClick, icon: Icon, label }: { onClick: () => void; icon: React.ComponentType<{ size?: number }>; label: string }) {
  return (
    <button
      onClick={(e) => (e.stopPropagation(), onClick())}
      title={label}
      aria-label={label}
      className="flex h-8 w-8 items-center justify-center rounded-lg bg-black/60 text-white transition-colors hover:bg-black/80"
    >
      <Icon size={15} />
    </button>
  );
}

/** The AI agent's recorder: a fixed-size pill that always says whether it is active. */
function RecordBtn({ active, muted, onClick }: { active: boolean; muted: boolean; onClick: () => void }) {
  const state = !active ? "Off" : muted ? "Paused" : "Active";
  const label = active ? "Stop recording (your agent then builds your schedule)" : "Record for my AI agent (everyone is told)";
  return (
    <button
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-pressed={active}
      className={`flex h-11 w-[168px] shrink-0 items-center gap-2 rounded-full border px-3 transition-colors ${
        active ? "border-ok bg-ok/12 text-ok" : "border-line bg-panel hover:bg-hover"
      }`}
    >
      <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${active ? "bg-ok text-white" : "bg-hover text-muted"}`}>
        {active && !muted ? <MicIcon size={15} /> : <MicOffIcon size={15} />}
      </span>
      <span className="min-w-0 flex-1 text-left leading-tight">
        <span className="block truncate text-[12px] font-semibold text-fg">Agent recorder</span>
        <span className="flex items-center gap-1 text-[11px] font-medium">
          <span className={`h-1.5 w-1.5 rounded-full ${state === "Active" ? "animate-pulse bg-ok" : state === "Paused" ? "bg-warn" : "bg-faint"}`} />
          <span className={state === "Active" ? "text-ok" : state === "Paused" ? "text-warn" : "text-muted"}>{state}</span>
        </span>
      </span>
    </button>
  );
}

function RoundBtn({
  on,
  onClick,
  icon: Icon,
  label,
  highlight,
  disabled,
  badge,
  dot,
}: {
  on: boolean;
  onClick: () => void;
  icon: React.ComponentType<{ size?: number }>;
  label: string;
  highlight?: boolean;
  disabled?: boolean;
  badge?: number;
  /** Small green dot: something in this feature is running. */
  dot?: boolean;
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
      {dot ? <span className="absolute right-0.5 top-0.5 h-2.5 w-2.5 rounded-full border-2 border-panel bg-ok" /> : null}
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
  blocked,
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
  /** Your own camera is sending a blank (blocked) picture. */
  blocked?: boolean;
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
      {on && blocked && <CameraBlockedHint />}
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

/**
 * True while the camera sends a blank picture: one flat colour, like the grey "lock" image laptops send when their
 * camera switch or privacy shutter is closed: mostly one colour and not changing at all (a real camera always has some
 * noise, even facing a plain wall). Samples a tiny copy every 1.5 s.
 */
function useBlankCamera(stream: MediaStream | null) {
  const [blank, setBlank] = useState(false);
  const track = stream?.getVideoTracks()[0];
  useEffect(() => {
    setBlank(false);
    if (!track || track.readyState !== "live") return;
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.srcObject = new MediaStream([track]);
    void video.play().catch(() => {});
    const canvas = document.createElement("canvas");
    canvas.width = 48;
    canvas.height = 27;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    let flat = 0;
    let prev: number[] | null = null;
    const timer = window.setInterval(() => {
      if (!ctx || video.readyState < 2) return;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const px = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      const lum: number[] = [];
      for (let i = 0; i < px.length; i += 4) lum.push((px[i] * 3 + px[i + 1] * 6 + px[i + 2]) / 10);
      const mid = [...lum].sort((a, b) => a - b)[lum.length >> 1];
      const same = lum.filter((v) => Math.abs(v - mid) < 10).length / lum.length;
      // a real camera always has some sensor noise between frames; a placeholder image is frozen
      const still = prev ? lum.reduce((d, v, i) => d + Math.abs(v - prev![i]), 0) / lum.length < 0.6 : false;
      prev = lum;
      // mostly one colour and frozen, two samples in a row = blocked
      flat = same > 0.8 && still ? flat + 1 : 0;
      setBlank(flat >= 2);
    }, 1500);
    return () => {
      window.clearInterval(timer);
      video.srcObject = null;
    };
  }, [track]);
  return blank;
}

function CameraBlockedHint() {
  return (
    <div className="absolute inset-x-3 top-3 rounded-xl bg-black/75 px-3 py-2 text-[12px] leading-snug text-white">
      <b>Your camera is sending a blank picture.</b> It&apos;s blocked on your computer: turn on the camera switch on the side of your laptop or open its privacy
      shutter (some laptops use a camera key such as F8/F10), then turn the camera off and on here. Also check that no other app is using the camera.
    </div>
  );
}
