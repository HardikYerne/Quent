"use client";

import { StarIcon } from "lucide-react";
import { useState } from "react";
import { toggleFavorite, useFavorites } from "@/lib/me";
import { techName } from "@/lib/technologies";
import { toast } from "@/lib/ui";

export const STAR = "#f5b301";

/**
 * Star a technology as a favorite. `icon` is a small square button (for tiles);
 * `button` is a labelled button (for technology pages).
 */
export function FavoriteButton({
  slug,
  variant = "icon",
  className = "",
  style,
}: {
  slug: string;
  variant?: "icon" | "button";
  className?: string;
  style?: React.CSSProperties;
}) {
  const on = useFavorites().includes(slug);
  const [pop, setPop] = useState(0);
  const name = techName(slug);

  async function click(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    setPop((n) => n + 1);
    try {
      const now = await toggleFavorite(slug);
      if (now !== null) toast(now ? `Added ${name} to favorites` : `Removed ${name} from favorites`);
    } catch (err) {
      toast((err as Error).message || "Couldn't save. Try again.");
    }
  }

  const star = (
    <StarIcon
      key={pop}
      size={variant === "icon" ? 14 : 15}
      className={pop ? "star-pop" : undefined}
      style={on ? { color: STAR, fill: STAR } : undefined}
    />
  );

  if (variant === "button") {
    return (
      <button
        type="button"
        onClick={click}
        aria-pressed={on}
        className={`btn h-9 ${className}`}
        style={{ ...style, ...(on ? { borderColor: `color-mix(in srgb, ${STAR} 55%, transparent)` } : {}) }}
      >
        {star} {on ? "Favorite" : "Add to favorites"}
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={click}
      aria-pressed={on}
      aria-label={on ? `Remove ${name} from favorites` : `Add ${name} to favorites`}
      title={on ? "Remove from favorites" : "Add to favorites"}
      className={`flex h-7 w-7 items-center justify-center rounded-lg text-faint transition-colors hover:bg-hover hover:text-fg ${className}`}
      style={style}
    >
      {star}
    </button>
  );
}
