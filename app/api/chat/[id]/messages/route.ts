import { handler, HttpError, rateLimit, requireUser } from "@/lib/server/auth";
import { canReach, isAdmin, loadConversation, messageView, msgs, postMessage, previewOf } from "@/lib/server/chat";
import { findById } from "@/lib/server/people";
import { id as cleanId, readJson, str } from "@/lib/server/sanitize";
import { hiddenIds } from "@/lib/server/social";
import type { MessageDoc, MessageKind } from "@/lib/server/types";

type Ctx = { params: Promise<{ id: string }> };

/** Send a message: { kind: text|code|image|file, text, code?, uploadId?, replyTo? } */
export const POST = handler(async (req: Request, ctx: Ctx) => {
  const { user, db } = await requireUser(req);
  await rateLimit(`chat-msg:${user._id}`, 600, 3600);
  const { conv, me } = await loadConversation(db, user._id, (await ctx.params).id);
  const body = await readJson(req, 60_000);
  if (conv.readOnly && !isAdmin(me)) throw new HttpError(403, "Only moderators can post in this channel.");

  if (conv.type === "dm") {
    const otherId = conv.memberIds.find((m) => m !== user._id)!;
    const other = await findById(db, otherId);
    if (!other) throw new HttpError(403, "This account no longer exists.");
    const { rel, ok } = await canReach(db, user._id, other);
    if (rel.blocked || rel.blockedBy) throw new HttpError(403, "You can't message this person.");
    if (!ok && !(await msgs(db).findOne({ conv: conv._id, from: otherId, kind: { $ne: "system" } }, { projection: { _id: 1 } }))) {
      throw new HttpError(403, `${other.name} only accepts messages from people they're connected with.`);
    }
  }

  if (conv.e2ee) {
    // The server only ever sees ciphertext here: no previews, files or code blocks in clear text.
    const e = (body.enc ?? {}) as Record<string, unknown>;
    const B64 = /^[A-Za-z0-9+/]+={0,2}$/;
    const ok = (v: unknown, min: number, max: number) => typeof v === "string" && v.length >= min && v.length <= max && B64.test(v);
    if (!ok(e.ct, 4, 30_000) || !ok(e.iv, 16, 16) || !ok(e.spub, 88, 88) || !ok(e.rpub, 88, 88)) throw new HttpError(400, "Secret chats only accept encrypted messages.");
    const enc = { ct: e.ct as string, iv: e.iv as string, spub: e.spub as string, rpub: e.rpub as string };
    if (enc.spub !== user.e2eeKey?.pub) throw new HttpError(409, "Your encryption key changed. Reload the page.");
    const doc = await postMessage(db, conv, user._id, { kind: "text", text: "", enc });
    return Response.json({ message: messageView(doc, user._id) });
  }

  const kind = (["text", "code", "image", "file"] as MessageKind[]).includes(body.kind as MessageKind) ? (body.kind as MessageKind) : "text";
  const m: Omit<MessageDoc, "_id" | "conv" | "from" | "createdAt" | "updatedAt"> = { kind, text: str(body.text, 5000).trim() };

  if (kind === "text" && !m.text) throw new HttpError(400, "Write something first.");
  if (kind === "code") {
    const c = (body.code ?? {}) as Record<string, unknown>;
    const source = str(c.source, 20_000);
    if (!source.trim()) throw new HttpError(400, "Paste some code first.");
    m.code = { lang: str(c.lang, 20).replace(/[^\w+#-]/g, "") || "text", source };
  }
  if (kind === "image" || kind === "file") {
    const up = await db.collection("uploads").findOne({ _id: cleanId(body.uploadId) as never, owner: user._id, purpose: "chat" });
    if (!up) throw new HttpError(400, "Upload the file first.");
    m.kind = String(up.type).startsWith("image/") ? "image" : "file";
    m.file = { blobUrl: up.url, name: up.name, size: up.size, type: up.type };
  }

  const replyId = cleanId(body.replyTo);
  if (replyId) {
    const r = await msgs(db).findOne({ _id: replyId, conv: conv._id, deleted: { $ne: true } });
    const hidden = r ? new Set(await hiddenIds(db, user._id)) : new Set<string>();
    if (r && r.kind !== "system" && !hidden.has(r.from)) m.replyTo = { id: r._id, from: r.from, preview: previewOf(r).slice(0, 120) };
  }

  const doc = await postMessage(db, conv, user._id, m);
  return Response.json({ message: messageView(doc, user._id) });
});
