import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { getUser } from "@/lib/server/auth";
import { AdminApp } from "./AdminApp";

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };

/** Server-checked: only the admin account gets this page; everyone else sees a 404. */
export default async function AdminPage() {
  let user;
  try {
    user = await getUser();
  } catch {
    return (
      <div className="flex min-h-dvh items-center justify-center p-8 text-center">
        <div>
          <h1 className="text-xl font-semibold">Database not connected</h1>
          <p className="mt-2 text-muted">Set MONGODB_URI in .env.local, then reload.</p>
        </div>
      </div>
    );
  }
  if (!user) redirect("/login?next=/admin");
  if (user.role !== "admin") notFound();
  return <AdminApp admin={{ name: user.name, email: user.email, image: user.image, username: user.username }} />;
}
