import { GeistMono } from "geist/font/mono";
import "@fontsource-variable/plus-jakarta-sans";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { AppShell } from "@/components/AppShell";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Quant", template: "%s · Quant" },
  description: "Learn, visualize and build engineering projects — with workflows, roadmaps and a daily streak.",
};

/** The theme is kept in a cookie so the server renders the right colours from the first frame. */
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const theme = (await cookies()).get("quant-theme")?.value === "dev" ? "dev" : "light";
  return (
    <html lang="en" data-theme={theme} className={GeistMono.variable} suppressHydrationWarning>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
