"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "./api";
import type { ChatPerson } from "./chat";

/**
 * In-browser meeting engine: a WebRTC mesh (each participant connects to each other one).
 *
 * Signalling goes through `/api/meetings/[id]/live`, polled every second. To keep it simple and
 * glare-free, for every pair the participant with the smaller id is the caller: it creates three
 * transceivers (audio, camera, screen) and sends the offer; the other side only answers. Mic,
 * camera and screen are then switched with `replaceTrack`, so no renegotiation is ever needed.
 *
 * A mesh works well up to ~6 people. For larger calls, swap this for an SFU (LiveKit, mediasoup).
 */

export type Participant = {
  id: string;
  user: ChatPerson | null;
  joinedAt: string;
  mic: boolean;
  cam: boolean;
  screen: string | null;
  hand: boolean;
  captions: boolean;
  /** Recording for their own AI agent (their mic is transcribed). */
  recording?: boolean;
};
export type MeetingInfo = {
  id: string;
  title: string;
  description: string;
  host: ChatPerson | null;
  isHost: boolean;
  conv: { id: string; type: string; name: string; community: string | null; communitySlug: string | null } | null;
  scheduledFor: string | null;
  status: "scheduled" | "live" | "ended";
  startedAt: string | null;
  endedAt: string | null;
  participants: Participant[];
  assist: { sharer: string | null; granted: string[]; requests: string[] };
  notetaker: boolean;
  transcriptCount: number;
  notes: { summary: string; decisions: string[]; actions: { owner: string; task: string }[]; at: string; by: string } | null;
};
export type Remote = { cam: MediaStream; screen: MediaStream; state: RTCPeerConnectionState };
export type Pointer = { from: string; x: number; y: number; at: number; click?: boolean };
type Signal = { to: string; kind: "description" | "candidate" | "bye"; data: string };

function iceServers(): RTCIceServer[] {
  try {
    const custom = process.env.NEXT_PUBLIC_ICE_SERVERS;
    if (custom) return JSON.parse(custom);
  } catch {}
  return [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] }];
}

type Peer = {
  pc: RTCPeerConnection;
  dc: RTCDataChannel;
  joinedAt: string;
  pending: RTCIceCandidateInit[];
  remote: Remote;
};

const AV_KEY = "quant:meet-av";
/** Video constraints: the picked camera if any (ideal, so a camera that was unplugged falls back to the default). */
const videoFor = (deviceId: string): MediaTrackConstraints => ({ width: 1280, height: 720, ...(deviceId ? { deviceId: { ideal: deviceId } } : {}) });

export function useMeeting(id: string, me: string | undefined) {
  const [info, setInfo] = useState<MeetingInfo | null>(null);
  const [joined, setJoined] = useState(false);
  const [ended, setEnded] = useState(false);
  const [error, setError] = useState("");
  const [local, setLocal] = useState<MediaStream | null>(null);
  const [screen, setScreen] = useState<MediaStream | null>(null);
  const [mic, setMic] = useState(true);
  const [cam, setCam] = useState(true);
  /** The camera you picked (deviceId), remembered in this browser; "" = the browser's default. */
  const [camId, setCamId] = useState("");
  const camIdRef = useRef(camId);
  camIdRef.current = camId;
  const [cameras, setCameras] = useState<{ id: string; label: string }[]>([]);
  const [hand, setHand] = useState(false);
  const [captionsOn, setCaptionsOn] = useState(false);
  const [recordingOn, setRecordingOn] = useState(false);
  const [captions, setCaptions] = useState<{ from: string; text: string; at: string }[]>([]);
  const [remotes, setRemotes] = useState<Record<string, Remote>>({});
  const [pointers, setPointers] = useState<Record<string, Pointer>>({});

  const peers = useRef(new Map<string, Peer>());
  const outbox = useRef<Signal[]>([]);
  const st = useRef({ mic, cam, hand, captions: captionsOn, recording: recordingOn, screen: null as string | null });
  st.current = { mic, cam, hand, captions: captionsOn, recording: recordingOn, screen: screen?.id ?? null };
  const localRef = useRef<MediaStream | null>(null);
  const screenRef = useRef<MediaStream | null>(null);
  localRef.current = local;
  screenRef.current = screen;

  const publish = useCallback(() => {
    const r: Record<string, Remote> = {};
    peers.current.forEach((p, k) => (r[k] = { ...p.remote, state: p.pc.connectionState }));
    setRemotes(r);
  }, []);

  /* ---------- local media ---------- */

  /**
   * Start the mic, and the camera only if it's on: a camera that's off is never captured
   * (it's started when you turn it on, and stopped — light off — when you turn it off).
   */
  const startMedia = useCallback(async () => {
    let s: MediaStream | null = null;
    try {
      s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: st.current.cam ? videoFor(camIdRef.current) : false });
    } catch {
      try {
        s = await navigator.mediaDevices.getUserMedia({ audio: true });
        setCam(false);
      } catch {
        setMic(false);
        setCam(false);
        setError("No camera or microphone available — you can still watch, listen and chat.");
      }
    }
    setLocal(s);
    return s;
  }, []);

  // Your choice of joining with the mic / camera on or off, remembered in this browser.
  useEffect(() => {
    try {
      const p = JSON.parse(localStorage.getItem(AV_KEY) ?? "null") as { mic?: unknown; cam?: unknown } | null;
      if (typeof p?.mic === "boolean") setMic(p.mic);
      if (typeof p?.cam === "boolean") setCam(p.cam);
      if (typeof (p as { camId?: unknown } | null)?.camId === "string") setCamId((p as { camId: string }).camId);
    } catch {}
  }, []);

  // Cameras on this device (names appear once the browser has camera permission).
  const refreshCameras = useCallback(async () => {
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      setCameras(all.filter((d) => d.kind === "videoinput" && d.deviceId).map((d, i) => ({ id: d.deviceId, label: d.label || `Camera ${i + 1}` })));
    } catch {}
  }, []);
  useEffect(() => {
    void refreshCameras();
    navigator.mediaDevices?.addEventListener?.("devicechange", refreshCameras);
    return () => navigator.mediaDevices?.removeEventListener?.("devicechange", refreshCameras);
  }, [refreshCameras, local]);
  const saveAv = (next: { mic?: boolean; cam?: boolean; camId?: string }) => {
    try {
      const prev = JSON.parse(localStorage.getItem(AV_KEY) ?? "{}") as Record<string, unknown>;
      localStorage.setItem(AV_KEY, JSON.stringify({ ...prev, ...next }));
    } catch {}
  };
  /** The user turning the mic / camera on or off: applied now, and remembered for the next meeting. */
  const setMicByUser = useCallback((v: boolean) => (setMic(v), saveAv({ mic: v })), []);
  const setCamByUser = useCallback((v: boolean) => (setCam(v), saveAv({ cam: v })), []);
  /** Pick which camera to use; if the camera is on, it switches right away. */
  const setCamDevice = useCallback((id: string) => (setCamId(id), saveAv({ camId: id })), []);

  useEffect(() => {
    local?.getAudioTracks().forEach((t) => (t.enabled = mic));
  }, [local, mic]);
  // Camera on → capture it now; camera off → stop it, so nothing is recorded and its light goes out.
  // A new stream object makes the peers pick up the change (see "keep senders in sync").
  useEffect(() => {
    if (!local) return;
    const live = local.getVideoTracks().filter((t) => t.readyState === "live");
    // switch only to a camera that's actually connected (else the browser's fallback would loop)
    const wrongCamera = Boolean(camId) && cameras.some((c) => c.id === camId) && live.length > 0 && live[0].getSettings().deviceId !== camId;
    if (cam && (live.length === 0 || wrongCamera)) {
      let cancelled = false;
      navigator.mediaDevices.getUserMedia({ video: videoFor(camId) }).then(
        (v) => {
          if (cancelled) return v.getTracks().forEach((t) => t.stop());
          live.forEach((t) => t.stop());
          setLocal(new MediaStream([...local.getAudioTracks(), ...v.getVideoTracks()]));
        },
        () => {
          if (cancelled) return;
          setCam(false);
          setError("Couldn't turn on the camera. Check that it's connected and allowed for this site.");
        },
      );
      return () => {
        cancelled = true;
      };
    }
    if (!cam && live.length) {
      live.forEach((t) => t.stop());
      setLocal(new MediaStream(local.getAudioTracks()));
    }
  }, [local, cam, camId, cameras]);

  /* ---------- peers ---------- */

  const send = (s: Signal) => outbox.current.push(s);

  const attachLocal = useCallback((pc: RTCPeerConnection) => {
    const [a, v, sc] = pc.getTransceivers();
    const l = localRef.current;
    void a?.sender.replaceTrack(l?.getAudioTracks()[0] ?? null);
    void v?.sender.replaceTrack(l?.getVideoTracks()[0] ?? null);
    void sc?.sender.replaceTrack(screenRef.current?.getVideoTracks()[0] ?? null);
  }, []);

  const createPeer = useCallback(
    (other: string, joinedAt: string, caller: boolean) => {
      const pc = new RTCPeerConnection({ iceServers: iceServers() });
      const dc = pc.createDataChannel("assist", { negotiated: true, id: 0 });
      const peer: Peer = { pc, dc, joinedAt, pending: [], remote: { cam: new MediaStream(), screen: new MediaStream(), state: "new" } };
      peers.current.set(other, peer);
      if (caller) {
        pc.addTransceiver("audio", { direction: "sendrecv" });
        pc.addTransceiver("video", { direction: "sendrecv" });
        pc.addTransceiver("video", { direction: "sendrecv" });
        attachLocal(pc);
      }
      pc.onicecandidate = (e) => e.candidate && send({ to: other, kind: "candidate", data: JSON.stringify(e.candidate.toJSON()) });
      pc.ontrack = () => {
        const [a, v, sc] = pc.getTransceivers();
        peer.remote = {
          cam: new MediaStream([a?.receiver.track, v?.receiver.track].filter(Boolean) as MediaStreamTrack[]),
          screen: new MediaStream([sc?.receiver.track].filter(Boolean) as MediaStreamTrack[]),
          state: pc.connectionState,
        };
        publish();
      };
      pc.onconnectionstatechange = () => {
        publish();
        if (pc.connectionState === "failed" && caller) {
          // try again from scratch
          pc.close();
          peers.current.delete(other);
          createPeer(other, joinedAt, true);
        }
      };
      dc.onmessage = (e) => {
        try {
          const m = JSON.parse(e.data) as { t: string; x: number; y: number; click?: boolean };
          if (m.t === "ptr") setPointers((p) => ({ ...p, [other]: { from: other, x: m.x, y: m.y, click: m.click, at: Date.now() } }));
        } catch {}
      };
      if (caller) {
        void (async () => {
          await pc.setLocalDescription(await pc.createOffer());
          send({ to: other, kind: "description", data: JSON.stringify(pc.localDescription) });
        })();
      }
      publish();
      return peer;
    },
    [attachLocal, publish],
  );

  const closePeer = useCallback(
    (other: string) => {
      const p = peers.current.get(other);
      if (!p) return;
      p.pc.close();
      peers.current.delete(other);
      setPointers((x) => {
        const y = { ...x };
        delete y[other];
        return y;
      });
      publish();
    },
    [publish],
  );

  const onSignal = useCallback(
    async (from: string, kind: string, data: string, joinedAt: string | undefined) => {
      if (kind === "bye") return closePeer(from);
      if (kind === "description") {
        const desc = JSON.parse(data) as RTCSessionDescriptionInit;
        let peer = peers.current.get(from);
        if (desc.type === "offer") {
          // a fresh offer means the caller (re)started the connection
          if (peer) closePeer(from);
          peer = createPeer(from, joinedAt ?? "", false);
          await peer.pc.setRemoteDescription(desc);
          peer.pc.getTransceivers().forEach((t) => (t.direction = "sendrecv"));
          attachLocal(peer.pc);
          await peer.pc.setLocalDescription(await peer.pc.createAnswer());
          send({ to: from, kind: "description", data: JSON.stringify(peer.pc.localDescription) });
        } else if (peer && peer.pc.signalingState === "have-local-offer") {
          await peer.pc.setRemoteDescription(desc);
        }
        if (peer) {
          for (const c of peer.pending.splice(0)) await peer.pc.addIceCandidate(c).catch(() => {});
        }
        return;
      }
      if (kind === "candidate") {
        const c = JSON.parse(data) as RTCIceCandidateInit;
        const peer = peers.current.get(from);
        if (!peer || !peer.pc.remoteDescription) {
          if (peer) peer.pending.push(c);
          return;
        }
        await peer.pc.addIceCandidate(c).catch(() => {});
      }
    },
    [attachLocal, closePeer, createPeer],
  );

  /* ---------- the heartbeat ---------- */

  useEffect(() => {
    if (!joined || !me) return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    let first = true;
    async function tick() {
      if (stop) return;
      const signals = outbox.current.splice(0);
      try {
        const r = await api<{ ended?: boolean; meeting: MeetingInfo; signals: { from: string; kind: string; data: string }[]; captions: { from: string; text: string; at: string }[] }>(
          `/api/meetings/${id}/live`,
          { body: { state: st.current, signals, rejoin: first } },
        );
        first = false;
        if (stop) return;
        if (r.ended) {
          setEnded(true);
          return;
        }
        setInfo(r.meeting);
        setCaptions(r.captions);
        const present = new Map(r.meeting.participants.map((p) => [p.id, p]));
        // people who left, or rejoined (new joinedAt) → drop the old connection
        for (const [other, p] of peers.current) {
          const now = present.get(other);
          if (!now || (p.joinedAt && now.joinedAt !== p.joinedAt)) closePeer(other);
        }
        for (const s of r.signals) await onSignal(s.from, s.kind, s.data, present.get(s.from)?.joinedAt).catch(() => {});
        for (const p of r.meeting.participants) {
          const peer = peers.current.get(p.id);
          if (p.id === me) continue;
          if (peer && !peer.joinedAt) peer.joinedAt = p.joinedAt;
          if (!peer && me! < p.id) createPeer(p.id, p.joinedAt, true);
        }
      } catch (e) {
        outbox.current.unshift(...signals);
        if (e instanceof ApiError && (e.status === 404 || e.status === 409)) {
          setError(e.message);
          setJoined(false);
          return;
        }
      }
      timer = setTimeout(tick, 1000);
    }
    void tick();
    const leave = () => {
      void api(`/api/meetings/${id}/live`, { body: { leave: true }, keepalive: true }).catch(() => {});
    };
    window.addEventListener("pagehide", leave);
    return () => {
      stop = true;
      clearTimeout(timer);
      window.removeEventListener("pagehide", leave);
      leave();
      for (const k of [...peers.current.keys()]) closePeer(k);
    };
  }, [joined, me, id, onSignal, createPeer, closePeer]);

  // keep senders in sync when local tracks change
  useEffect(() => {
    peers.current.forEach((p) => attachLocal(p.pc));
  }, [local, screen, attachLocal]);

  // stop media when leaving the page
  useEffect(
    () => () => {
      localRef.current?.getTracks().forEach((t) => t.stop());
      screenRef.current?.getTracks().forEach((t) => t.stop());
    },
    [],
  );

  /* ---------- actions ---------- */

  const shareScreen = useCallback(async () => {
    if (screenRef.current) {
      screenRef.current.getTracks().forEach((t) => t.stop());
      setScreen(null);
      return;
    }
    try {
      const s = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 15 }, audio: false });
      s.getVideoTracks()[0].addEventListener("ended", () => setScreen(null));
      setScreen(s);
    } catch {
      /* cancelled */
    }
  }, []);

  const sendPointer = useCallback((x: number, y: number, click = false) => {
    const msg = JSON.stringify({ t: "ptr", x, y, click });
    peers.current.forEach((p) => p.dc.readyState === "open" && p.dc.send(msg));
  }, []);

  const leave = useCallback(() => {
    setJoined(false);
    setRecordingOn(false);
    localRef.current?.getTracks().forEach((t) => t.stop());
    screenRef.current?.getTracks().forEach((t) => t.stop());
    setLocal(null);
    setScreen(null);
  }, []);

  return {
    info,
    setInfo,
    joined,
    join: () => {
      setError("");
      setEnded(false);
      // start the camera / mic on join if they're wanted and weren't previewed in the lobby
      if (!localRef.current && (st.current.mic || st.current.cam)) void startMedia();
      setJoined(true);
    },
    leave,
    ended,
    error,
    local,
    startMedia,
    screen,
    shareScreen,
    mic,
    setMic: setMicByUser,
    cam,
    setCam: setCamByUser,
    cameras,
    camId,
    setCamDevice,
    hand,
    setHand,
    captionsOn,
    setCaptionsOn,
    recordingOn,
    setRecordingOn,
    captions,
    remotes,
    pointers,
    sendPointer,
  };
}

/** Live captions from this browser's own microphone (Chrome / Edge Web Speech API). */
export function useCaptions(enabled: boolean, onLine: (text: string) => void) {
  const cb = useRef(onLine);
  cb.current = onLine;
  const [supported, setSupported] = useState(true);
  useEffect(() => {
    if (!enabled) return;
    const W = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
    const Ctor = W.SpeechRecognition ?? W.webkitSpeechRecognition;
    if (!Ctor) {
      setSupported(false);
      return;
    }
    let stopped = false;
    const rec = new Ctor();
    rec.continuous = true;
    rec.interimResults = false;
    rec.lang = navigator.language || "en-US";
    rec.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) cb.current(e.results[i][0].transcript.trim());
    };
    rec.onend = () => !stopped && setTimeout(() => !stopped && rec.start(), 300);
    try {
      rec.start();
    } catch {}
    return () => {
      stopped = true;
      rec.stop();
    };
  }, [enabled]);
  return supported;
}

type SpeechRec = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: (e: { resultIndex: number; results: { isFinal: boolean; 0: { transcript: string } }[] & { length: number } }) => void;
  onend: () => void;
  start: () => void;
  stop: () => void;
};
