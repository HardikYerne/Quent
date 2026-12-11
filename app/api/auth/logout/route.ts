import { assertSameOrigin, destroySession, handler } from "@/lib/server/auth";

export const POST = handler(async (req: Request) => {
  assertSameOrigin(req);
  await destroySession();
  return Response.json({ ok: true });
});
