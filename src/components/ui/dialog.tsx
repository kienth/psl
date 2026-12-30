"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}

const EXIT_DURATION_MS = 200;

export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  className,
}: DialogProps) {
  const [mounted, setMounted] = React.useState(false);
  const [rendered, setRendered] = React.useState(open);
  const [closing, setClosing] = React.useState(false);
  const [dragOffsetY, setDragOffsetY] = React.useState(0);
  const [isDragging, setIsDragging] = React.useState(false);

  const dragStartYRef = React.useRef<number | null>(null);
  const bodyRef = React.useRef<HTMLDivElement | null>(null);

  // Preserve last open content during the closing animation so nullable-target modals
  // (e.g. `{target && <form>...</form>}`) stay intact while sliding/fading out.
  const snapshotRef = React.useRef({ title, description, children });
  if (open) {
    snapshotRef.current = { title, description, children };
  }

  React.useEffect(() => setMounted(true), []);

  React.useEffect(() => {
    if (open) {
      setRendered(true);
      setClosing(false);
      setDragOffsetY(0);
      setIsDragging(false);
      return;
    }

    if (!rendered) return;

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reducedMotion) {
      setRendered(false);
      setClosing(false);
      return;
    }

    setClosing(true);
    const timer = window.setTimeout(() => {
      setRendered(false);
      setClosing(false);
      setDragOffsetY(0);
    }, EXIT_DURATION_MS);

    return () => window.clearTimeout(timer);
  }, [open, rendered]);

  React.useEffect(() => {
    if (!rendered) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && open) onOpenChange(false);
    };
    document.addEventListener("keydown", handleKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = "";
    };
  }, [rendered, open, onOpenChange]);

  // Mobile sheet swipe-down-to-dismiss on the drag handle / sticky header area
  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (typeof window !== "undefined" && window.innerWidth >= 640) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest("button, a, input, textarea, select")) return;
    if ((bodyRef.current?.scrollTop ?? 0) > 2) return;
    dragStartYRef.current = e.touches[0]?.clientY ?? null;
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (dragStartYRef.current === null) return;
    const deltaY = (e.touches[0]?.clientY ?? 0) - dragStartYRef.current;
    if (deltaY > 6) {
      setIsDragging(true);
      setDragOffsetY(Math.min(deltaY, 320));
    } else if (isDragging) {
      setDragOffsetY(0);
    }
  };

  const handleTouchEnd = () => {
    if (dragStartYRef.current === null) return;
    dragStartYRef.current = null;
    if (dragOffsetY > 85) {
      setIsDragging(false);
      setDragOffsetY(0);
      onOpenChange(false);
    } else {
      setIsDragging(false);
      setDragOffsetY(0);
    }
  };

  if (!rendered || !mounted) return null;

  const activeTitle = open ? title : snapshotRef.current.title;
  const activeDescription = open
    ? description
    : snapshotRef.current.description;
  const activeChildren = open ? children : snapshotRef.current.children;

  return createPortal(
    <div
      className={cn(
        "fixed inset-0 z-50 flex items-end justify-center sm:items-center p-0 sm:p-4 overflow-hidden",
        closing && "pointer-events-none"
      )}
      role="dialog"
      aria-modal="true"
    >
      <div
        className={cn(
          "fixed inset-0 bg-slate-950/50 backdrop-blur-[4px]",
          closing ? "animate-overlay-out" : "animate-overlay-in"
        )}
        onClick={() => {
          if (!closing) onOpenChange(false);
        }}
      />
      <div
        style={
          dragOffsetY > 0
            ? {
                transform: `translateY(${dragOffsetY}px)`,
                transition: isDragging
                  ? "none"
                  : "transform 200ms cubic-bezier(0.16, 1, 0.3, 1)",
              }
            : undefined
        }
        className={cn(
          "relative z-10 flex w-full max-w-full flex-col max-h-[92dvh] sm:max-h-[90dvh] overflow-hidden rounded-t-2xl sm:rounded-2xl border border-border/90 bg-card shadow-2xl sm:max-w-lg will-change-transform",
          closing ? "animate-dialog-out" : "animate-dialog-in",
          className
        )}
      >
        {/* Pinned Mobile Drag Handle & Dialog Header */}
        <div
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          className="shrink-0 touch-none sm:touch-auto border-b border-border/60 bg-card px-4 pt-3 pb-3 sm:px-6 sm:pt-5 sm:pb-4"
        >
          <div
            className="mx-auto mb-2.5 h-1.5 w-10 rounded-full bg-slate-300/80 sm:hidden"
            aria-hidden="true"
          />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <h2 className="text-base sm:text-lg font-bold leading-snug tracking-tight text-foreground break-words">
                {activeTitle}
              </h2>
              {activeDescription && (
                <p className="mt-1 text-xs sm:text-sm text-muted-foreground leading-relaxed break-words">
                  {activeDescription}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="shrink-0 rounded-lg p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors cursor-pointer active:scale-95"
              aria-label="Close dialog"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Independently Scrollable Body (strictly bounded horizontally) */}
        <div
          ref={bodyRef}
          className="flex-1 min-h-0 min-w-0 overflow-y-auto overflow-x-hidden overscroll-contain px-4 py-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:px-6 sm:py-5 sm:pb-6"
        >
          {activeChildren}
        </div>
      </div>
    </div>,
    document.body
  );
}
