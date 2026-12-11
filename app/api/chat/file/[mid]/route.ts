import { handler, HttpError, requireUser } from "@/lib/server/auth";
import { convs, msgs } from "@/lib/server/chat";
import { id as cleanId } from "@/lib/server/sanitize";

/** Streams a chat attachment, only to members of its conversation. The Blob URL stays on the server. */
export const GET = handler(async (req: Request, ctx: { params: Promise<{ mid: string }> }) => {
  const { user, db } = await requireUser();
  const msg = await msgs(db).findOne({ _id: cleanId((await ctx.params).mid) });
  if (!msg?.file || msg.deleted || !(await convs(db).findOne({ _id: msg.conv, memberIds: user._id }, { projection: { _id: 1 } }))) {
    throw new HttpError(404, "Not found");
  }
  const upstream = await fetch(msg.file.blobUrl);
  if (!upstream.ok || !upstream.body) throw new HttpError(502, "File unavailable");
  const t = msg.file.type;
  const inline = t.startsWith("image/") || t.startsWith("video/") || t.startsWith("audio/") || t === "application/pdf";
  const download = new URL(req.url).searchParams.get("download") === "1";
  return new Response(upstream.body, {
    headers: {
      "Content-Type": t,
      "Content-Disposition": `${inline && !download ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(msg.file.name)}`,
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; img-src 'self'; media-src 'self'; sandbox",
      "Cache-Control": "private, max-age=3600",
    },
  });
});
