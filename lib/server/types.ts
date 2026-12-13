export type Audience = "everyone" | "followers" | "me";

export type Privacy = {
  /** public: anyone signed in can view the profile page. private: only accepted followers. */
  profile: "public" | "private";
  projects: Audience;
  activity: Audience;
  /** Who may send you notes. */
  notes: "everyone" | "followers" | "nobody";
  /** Appear in People search. */
  searchable: boolean;
};

export type UserDoc = {
  _id: string;
  email: string;
  username: string;
  name: string;
  bio: string;
  image: string;
  role: "user" | "admin";
  providers: ("email" | "google" | "github" | "password")[];
  /** True once a password is set (the hash itself lives in the `credentials` collection). */
  hasPassword?: boolean;
  privacy: Privacy;
  /** Starred technology slugs (learning spaces or catalog technologies), newest first. */
  favorites?: string[];
  banned: boolean;
  createdAt: Date;
  lastLoginAt: Date;
  /** Updated (at most every ~30s) while the user has the app open; drives "online" in chat. */
  lastSeenAt?: Date;
  /** What the personal assistant may read. Chats are off until the user turns them on. */
  agent?: AgentSettings;
  /** Public half of the user's end-to-end encryption key (ECDH P-256, raw, base64). */
  e2eeKey?: { pub: string; createdAt: Date };
};

export type FollowDoc = { from: string; to: string; status: "pending" | "accepted"; createdAt: Date };

export type NoteKind = "text" | "code" | "link" | "image" | "file" | "project" | "checklist";

export type NoteDoc = {
  _id: string;
  from: string;
  to: string;
  /** sorted "a|b" pair id, for loading a conversation */
  pair: string;
  kind: NoteKind;
  text: string;
  code?: { lang: string; source: string };
  link?: { url: string; title: string };
  file?: { blobUrl: string; name: string; size: number; type: string };
  project?: { title: string; description: string; kind: string; tech: string; cover: string; url: string };
  checklist?: { text: string; done: boolean }[];
  read: boolean;
  deletedFor: string[];
  createdAt: Date;
};

export type NotificationDoc = {
  _id: string;
  to: string;
  from: string;
  type: "follow_request" | "follow_accepted" | "new_follower" | "note";
  read: boolean;
  createdAt: Date;
};

/* ---------- Chat ---------- */

export type ChatRole = "owner" | "admin" | "member";

export type ChatMember = {
  id: string;
  role: ChatRole;
  joinedAt: Date;
  /** Everything up to this time has been seen by this member. */
  lastRead: Date;
  /** Everything up to this time has reached this member's app. */
  lastDelivered: Date;
  unread: number;
  muted?: boolean;
};

export type ConversationDoc = {
  _id: string;
  type: "dm" | "group" | "channel";
  /** Channels belong to a community; their members mirror the community's members. */
  community?: string;
  /** Announcement channels: only moderators and above can post. */
  readOnly?: boolean;
  /** Secret chats: messages are end-to-end encrypted in the browser; the server only sees ciphertext. */
  e2ee?: boolean;
  /** For direct chats: the sorted "a|b" pair id, unique. */
  key?: string;
  name: string;
  description: string;
  memberIds: string[];
  members: ChatMember[];
  createdBy: string;
  createdAt: Date;
  /** Last activity: messages, edits, member changes. */
  updatedAt: Date;
  last?: { id: string; from: string; preview: string; createdAt: Date; system?: boolean };
  /** userId → when they last pressed a key in the composer. */
  typing?: Record<string, Date>;
};

export type MessageKind = "text" | "code" | "image" | "file" | "system" | "meeting" | "room";

export type MessageDoc = {
  _id: string;
  conv: string;
  from: string;
  kind: MessageKind;
  text: string;
  code?: { lang: string; source: string };
  file?: { blobUrl: string; name: string; size: number; type: string };
  replyTo?: { id: string; from: string; preview: string };
  /** Meeting invitation card. */
  meeting?: { id: string; title: string; scheduledFor: Date | null };
  /** Code room card. */
  room?: { id: string; title: string; tech: string | null };
  /** Secret chats: AES-GCM ciphertext (base64) and IV; `text` is empty. */
  enc?: {
    /** AES-GCM ciphertext and 12-byte nonce, base64. */
    ct: string;
    iv: string;
    /** Sender's and recipient's public keys used (base64 raw P-256), so either side can derive the key. */
    spub: string;
    rpub: string;
  };
  editedAt?: Date;
  deleted?: boolean;
  createdAt: Date;
  /** Bumped on edit/delete so open chats pick up the change. */
  updatedAt: Date;
};

/* ---------- Communities ---------- */

export type CommunityRole = "owner" | "admin" | "moderator" | "member";

export type CommunityDoc = {
  _id: string;
  slug: string;
  name: string;
  description: string;
  /** public: anyone can find and join. private: invite link only. */
  visibility: "public" | "private";
  /** Optional technology this community is about (catalog slug). */
  tech?: string;
  ownerId: string;
  memberCount: number;
  createdAt: Date;
  updatedAt: Date;
};

export type CommunityMemberDoc = { _id: string; community: string; user: string; role: CommunityRole; joinedAt: Date };

export type InviteDoc = { _id: string; community: string; createdBy: string; uses: number; maxUses: number; expiresAt: Date; createdAt: Date };

/* ---------- Meetings ---------- */

export type MeetingParticipant = {
  id: string;
  joinedAt: Date;
  /** Last heartbeat; participants silent for ~15s are dropped. */
  seen: Date;
  mic: boolean;
  cam: boolean;
  /** MediaStream id of their screen share, when sharing. */
  screen: string | null;
  hand: boolean;
  captions: boolean;
  /** Recording for their own AI agent: their mic is transcribed into the meeting transcript. Shown to everyone. */
  recording?: boolean;
};

export type MeetingDoc = {
  _id: string;
  title: string;
  description: string;
  host: string;
  /** Chat / group / channel the meeting belongs to: its members may join. */
  conv?: string;
  community?: string;
  /** Extra people invited directly. */
  invitees: string[];
  scheduledFor: Date | null;
  status: "scheduled" | "live" | "ended";
  startedAt?: Date;
  endedAt?: Date;
  endedByHost?: boolean;
  participants: MeetingParticipant[];
  /** Remote assistance: who is sharing, and who they allowed to point/annotate on their screen. */
  assist: { sharer: string | null; granted: string[]; requests: string[] };
  /** Personal AI notetaker turned on by the host — always shown to everyone in the call. */
  notetaker: boolean;
  transcript: { from: string; text: string; at: Date }[];
  notes?: { summary: string; decisions: string[]; actions: { owner: string; task: string }[]; at: Date; by: string };
  createdAt: Date;
};

export type SignalDoc = { _id: string; meeting: string; from: string; to: string; kind: "description" | "candidate" | "bye"; data: string; createdAt: Date };

/* ---------- Code rooms ---------- */

export type RoomDoc = {
  _id: string;
  title: string;
  tech?: string;
  owner: string;
  /** Members of this chat / group / channel can open the room. */
  conv?: string;
  community?: string;
  /** Yjs document state: merged snapshot (base64) up to snapshotSeq, newer updates live in room_updates. */
  snapshot: string;
  snapshotSeq: number;
  seq: number;
  createdAt: Date;
  updatedAt: Date;
};

export type RoomUpdateDoc = { _id: string; room: string; seq: number; from: string; data: string; createdAt: Date };
export type RoomPresenceDoc = { _id: string; room: string; user: string; data: string; at: Date };

/* ---------- Personal assistant ---------- */

export type AgentSettings = {
  readChats: boolean;
  readMeetings: boolean;
  readRooms: boolean;
  /** When the owner stops recording a meeting, build their schedule from it and propose saving it. */
  autoPlan: boolean;
};

export type AgentThreadDoc = {
  _id: string;
  owner: string;
  title: string;
  /** The exact API conversation (append-only, so thinking blocks stay valid when sent back). */
  history: unknown[];
  turns: number;
  /** Set while the assistant is answering, so two tabs can't interleave turns. */
  busyUntil?: Date;
  createdAt: Date;
  updatedAt: Date;
};

export type AgentActionKind = "create_roadmap" | "send_message" | "schedule_meeting";
export type AgentActionDoc = {
  _id: string;
  owner: string;
  thread: string;
  kind: AgentActionKind;
  title: string;
  summary: string;
  payload: Record<string, unknown>;
  /** The propose_action call that created it, to place the card in the conversation. */
  toolUse: string;
  status: "proposed" | "done" | "rejected" | "failed";
  result?: string;
  createdAt: Date;
  decidedAt?: Date;
};
