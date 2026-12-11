import { handler, HttpError, rateLimit, requireUser } from "@/lib/server/auth";
import { storeUpload, type Purpose } from "@/lib/server/blob";
import { oneOf } from "@/lib/server/sanitize";

/** Upload a cover image, profile photo or note attachment to Vercel Blob. */
export const POST = handler(async (req: Request) => {
  const { user, db } = await requireUser(req);
  await rateLimit(`upload:${user._id}`, 60, 3600);
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > 4.5 * 1024 * 1024) throw new HttpError(413, "File too large (max 4 MB).");
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) throw new HttpError(400, "No file");
  const purpose = oneOf<Purpose>(form?.get("purpose"), ["cover", "avatar", "chat"], "cover");
  const saved = await storeUpload(db, user._id, file, purpose);
  // Note attachments are referenced by upload id and served through /api/notes/[id]/file,
  // so their storage URL never reaches the browser.
  if (purpose === "note" || purpose === "chat") {
    const { url: _hidden, ...rest } = saved;
    void _hidden;
    return Response.json(rest);
  }
  return Response.json(saved);
});
