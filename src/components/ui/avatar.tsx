import * as React from "react";
import { cn } from "@/lib/utils";

const PALETTES = [
  "bg-teal-100 text-teal-800 border-teal-200",
  "bg-sky-100 text-sky-800 border-sky-200",
  "bg-indigo-100 text-indigo-800 border-indigo-200",
  "bg-emerald-100 text-emerald-800 border-emerald-200",
  "bg-amber-100 text-amber-800 border-amber-200",
  "bg-rose-100 text-rose-800 border-rose-200",
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function hashIndex(seed: string): number {
  let h = 0;
  for (let i = 0; i < seed.length; i++) {
    h = (h * 31 + seed.charCodeAt(i)) | 0;
  }
  return Math.abs(h) % PALETTES.length;
}

interface MemberAvatarProps {
  name: string;
  size?: "sm" | "md";
  className?: string;
}

export function MemberAvatar({
  name,
  size = "md",
  className,
}: MemberAvatarProps) {
  const palette = PALETTES[hashIndex(name || "member")];
  return (
    <div
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full border font-semibold select-none",
        size === "sm" ? "h-7 w-7 text-[11px]" : "h-9 w-9 text-xs",
        palette,
        className
      )}
      aria-hidden="true"
    >
      {getInitials(name)}
    </div>
  );
}
