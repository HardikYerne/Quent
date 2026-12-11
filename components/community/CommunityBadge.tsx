"use client";

import { TechIcon } from "@/components/icons";

export type CommunityCard = {
  id: string;
  slug: string;
  name: string;
  description: string;
  visibility: "public" | "private";
  tech: string | null;
  memberCount: number;
  role?: string;
};

const HUES = [262, 200, 150, 25, 330, 280, 180, 45];
export function CommunityBadge({ c, size = 48 }: { c: Pick<CommunityCard, "id" | "name" | "tech">; size?: number }) {
  const hue = HUES[[...c.id].reduce((a, x) => a + x.charCodeAt(0), 0) % HUES.length];
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-2xl font-bold"
      style={{ width: size, height: size, fontSize: size * 0.34, background: `hsl(${hue} 70% 92%)`, color: `hsl(${hue} 55% 35%)` }}
    >
      {c.tech ? (
        <TechIcon slug={c.tech} size={size * 0.46} />
      ) : (
        c.name
          .split(/\s+/)
          .map((w) => w[0])
          .join("")
          .slice(0, 2)
          .toUpperCase()
      )}
    </span>
  );
}

