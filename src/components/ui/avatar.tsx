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

function extractFirstNameParts(name: string): string[] {
  const trimmed = name.trim();
  if (!trimmed) return [];

  // Saved structure: "Lastname, Firstname Middle Initial" or "Lastname, Firstname, Middle Initial"
  const commaParts = trimmed
    .split(",")
    .map((segment) => segment.trim())
    .filter(Boolean);

  const firstNameSegment =
    commaParts.length >= 2 ? commaParts[1] : commaParts[0] ?? "";

  const words = firstNameSegment
    .split(/\s+/)
    .map((word) => word.replace(/^[^\p{L}\p{N}]+/u, ""))
    .filter(Boolean);

  // Strip a trailing middle initial (e.g. "B." or "P") when preceded by first name(s)
  if (words.length > 1 && /^\p{L}\.?$/u.test(words[words.length - 1])) {
    words.pop();
  }

  return words;
}

function getInitials(name: string): string {
  const parts = extractFirstNameParts(name);
  if (parts.length === 0) return "?";
  return parts
    .slice(0, 2)
    .map((part) => Array.from(part)[0] ?? "")
    .join("")
    .toUpperCase();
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
