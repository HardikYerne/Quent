import { redirect } from "next/navigation";

/** Notes were replaced by Chat. Old links (/notes?with=username) open the chat with that person. */
export default async function NotesMoved({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const w = (await searchParams).with;
  redirect(typeof w === "string" && w ? `/chat?with=${encodeURIComponent(w)}` : "/chat");
}
