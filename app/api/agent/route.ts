import { handler, HttpError, randomToken, rateLimit, requireUser } from "@/lib/server/auth";
import { chat, settingsOf, threads, threadView } from "@/lib/server/agent";
import { id as cleanId, readJson, str } from "@/lib/server/sanitize";
import type { AgentThreadDoc } from "@/lib/server/types";

// a turn can take several model calls and lookups
export const maxDuration = 300;

/** Your assistant conversations and privacy settings. */
export const GET = handler(async () => {
  const { user, db } = await requireUser();
  const rows = await threads(db).find({ owner: user._id }, { projection: { history: 0 } }).sort({ updatedAt: -1 }).limit(50).toArray();
  return Response.json(
    {
      threads: rows.map((t) => ({ id: t._id, title: t.title, updatedAt: t.updatedAt })),
      settings: settingsOf(user),
      configured: Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
});

/** Ask the assistant: { thread?, message, tz }. Starts a new conversation when thread is omitted. */
export const POST = handler(async (req: Request) => {
  const { user, db } = await requireUser(req);
  const body = await readJson(req, 20_000);
  const message = str(body.message, 8000).trim();
  if (!message) throw new HttpError(400, "Ask something first.");
  await rateLimit(`agent:${user._id}`, 40, 3600);
  const tz = str(body.tz, 60);
  const zone = tz && Intl.supportedValuesOf("timeZone").includes(tz) ? tz : "UTC";

  let thread: AgentThreadDoc | null;
  const now = new Date();
  if (body.thread) {
    // claim the thread so a second tab can't run a turn at the same time
    thread = await threads(db).findOneAndUpdate(
      { _id: cleanId(body.thread), owner: user._id, $or: [{ busyUntil: { $exists: false } }, { busyUntil: { $lt: now } }] },
      { $set: { busyUntil: new Date(Date.now() + 300_000) } },
      { returnDocument: "after" },
    );
    if (!thread) {
      const exists = await threads(db).findOne({ _id: cleanId(body.thread), owner: user._id }, { projection: { _id: 1 } });
      throw new HttpError(exists ? 409 : 404, exists ? "The assistant is still answering in another tab." : "Conversation not found");
    }
  } else {
    thread = { _id: randomToken(12), owner: user._id, title: message.slice(0, 80), history: [], turns: 0, createdAt: now, updatedAt: now, busyUntil: new Date(Date.now() + 300_000) };
    await threads(db).insertOne(thread);
  }

  try {
    const notice = await chat(db, user, thread, message, zone);
    const fresh = await threads(db).findOne({ _id: thread._id });
    return Response.json({ thread: await threadView(db, fresh!), notice });
  } finally {
    await threads(db).updateOne({ _id: thread._id }, { $unset: { busyUntil: "" } });
  }
});
