import { handler, HttpError, requireUser } from "@/lib/server/auth";
import { convs, isAdmin, loadConversation, messageView, msgs, previewOf } from "@/lib/server/chat";
import { id as cleanId, readJson, str } from "@/lib/server/sanitize";

type Ctx = { params: Promise<{ id: string; mid: string }> };

async function load(req: Request, ctx: Ctx) {
  const { user, db } = await requireUser(req);
  const p = await ctx.params;
  const { conv, me } = await loadConversation(db, user._id, p.id);
  const msg = await msgs(db).findOne({ _id: cleanId(p.mid), conv: conv._id });
  if (!msg || msg.deleted || msg.kind === "system") throw new HttpError(404, "Message not found");
  return { user, db, conv, me, msg };
}

/** Edit your own text message. */
export const PATCH = handler(async (req: Request, ctx: Ctx) => {
  const { user, db, conv, msg } = await load(req, ctx);
  if (msg.from !== user._id) throw new HttpError(403, "You can only edit your own messages.");
  if (msg.kind !== "text") throw new HttpError(400, "Only text messages can be edited.");
  if (conv.e2ee || msg.enc) throw new HttpError(400, "Encrypted messages can't be edited. Delete it and send a new one.");
  const text = str((await readJson(req, 20_000)).text, 5000).trim();
  if (!text) throw new HttpError(400, "A message can't be empty — delete it instead.");
  const now = new Date();
  await msgs(db).updateOne({ _id: msg._id }, { $set: { text, editedAt: now, updatedAt: now } });
  if (conv.last?.id === msg._id) await convs(db).updateOne({ _id: conv._id }, { $set: { "last.preview": previewOf({ ...msg, text }) } });
  return Response.json({ message: messageView({ ...msg, text, editedAt: now, updatedAt: now }, user._id) });
});

/** Delete a message for everyone: your own, or anyone's if you're a group admin. */
export const DELETE = handler(async (req: Request, ctx: Ctx) => {
  const { user, db, conv, me, msg } = await load(req, ctx);
  if (msg.from !== user._id && !(conv.type !== "dm" && isAdmin(me))) throw new HttpError(403, "You can't delete this message.");
  const now = new Date();
  // The upload record stays with its owner (removed with their account); the message just stops pointing at it.
  await msgs(db).updateOne({ _id: msg._id }, { $set: { deleted: true, text: "", updatedAt: now }, $unset: { code: "", file: "", replyTo: "" } });
  if (conv.last?.id === msg._id) await convs(db).updateOne({ _id: conv._id }, { $set: { "last.preview": "Message deleted" } });
  return Response.json({ ok: true });
});
