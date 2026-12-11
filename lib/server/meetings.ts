import "server-only";
import type { Db } from "mongodb";
import { HttpError } from "./auth";
import { convs, memberCards } from "./chat";
import { id as cleanId } from "./sanitize";
import type { MeetingDoc, UserDoc } from "./types";

/**
 * Meetings: browser-to-browser WebRTC calls (audio, video, screen share). The server only relays
 * connection setup messages ("signals") and tracks who is in the call — media never touches it.
 *
 * Who may join: the host, members of the chat/group/channel the meeting belongs to, and invitees.
 */

export const meetings = (db: Db) => db.collection<MeetingDoc>("meetings");
/** Participants who haven't checked in for this long have left (closed tab, lost network). */
export const GONE_MS = 15_000;
export const MAX_PARTICIPANTS = 12;

export async function canAccess(db: Db, m: MeetingDoc, userId: string) {
  if (m.host === userId || m.invitees.includes(userId)) return true;
  if (m.conv) return Boolean(await convs(db).findOne({ _id: m.conv, memberIds: userId }, { projection: { _id: 1 } }));
  return false;
}

export async function loadMeeting(db: Db, userId: string, rawId: unknown) {
  const id = cleanId(rawId);
  const m = id ? await meetings(db).findOne({ _id: id }) : null;
  if (!m || !(await canAccess(db, m, userId))) throw new HttpError(404, "Meeting not found");
  return m;
}

export const activeParticipants = (m: MeetingDoc) => m.participants.filter((p) => Date.now() - new Date(p.seen).getTime() < GONE_MS);

export async function meetingView(db: Db, m: MeetingDoc, viewer: string) {
  const active = activeParticipants(m);
  const people = await memberCards(db, [...new Set([m.host, ...active.map((p) => p.id), ...m.transcript.slice(-1).map((t) => t.from), ...m.assist.requests])]);
  const conv = m.conv ? await convs(db).findOne({ _id: m.conv }, { projection: { type: 1, name: 1, memberIds: 1, community: 1 } }) : null;
  let convName = conv?.name ?? "";
  if (conv?.type === "dm") {
    const other = conv.memberIds.find((x) => x !== viewer);
    convName = other ? ((await db.collection<UserDoc>("users").findOne({ _id: other }, { projection: { name: 1 } }))?.name ?? "") : "";
  }
  return {
    id: m._id,
    title: m.title,
    description: m.description,
    host: people.get(m.host) ?? null,
    isHost: m.host === viewer,
    conv: conv ? { id: conv._id, type: conv.type, name: convName, community: conv.community ?? null, communitySlug: conv.community ? ((await db.collection("communities").findOne({ _id: conv.community as never }, { projection: { slug: 1 } }))?.slug ?? null) : null } : null,
    scheduledFor: m.scheduledFor,
    status: m.status,
    startedAt: m.startedAt ?? null,
    endedAt: m.endedAt ?? null,
    participants: active.map((p) => ({ ...p, user: people.get(p.id) ?? null })),
    assist: m.assist,
    notetaker: m.notetaker,
    transcriptCount: m.transcript.length,
    notes: m.notes ?? null,
  };
}

export function listView(m: MeetingDoc) {
  return {
    id: m._id,
    title: m.title,
    scheduledFor: m.scheduledFor,
    status: m.status,
    live: activeParticipants(m).length,
    conv: m.conv ?? null,
    community: m.community ?? null,
    createdAt: m.createdAt,
  };
}
