"use client";

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Compass,
  Lightbulb,
  Sparkles,
  Wrench,
  X,
} from "lucide-react";
import { ReleaseChangeKind, TourStep } from "@/lib/app-tour";
import { Button } from "@/components/ui/button";

export interface OnboardingTourProps {
  open: boolean;
  steps: TourStep[];
  /** Indicates whether this tour is showing a release update (enables optional "Full Guide" action). */
  mode?: "first_access" | "release_update" | "manual";
  onFinish: () => void;
  onSkip: () => void;
  onSwitchToFullTour?: () => void;
}

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const CHANGE_KIND_STYLES: Record<
  ReleaseChangeKind,
  { pill: string; defaultLabel: string }
> = {
  new: {
    pill: "bg-emerald-100 text-emerald-800 ring-1 ring-emerald-200/80",
    defaultLabel: "New",
  },
  updated: {
    pill: "bg-sky-100 text-sky-800 ring-1 ring-sky-200/80",
    defaultLabel: "Updated",
  },
  fixed: {
    pill: "bg-amber-100 text-amber-800 ring-1 ring-amber-200/80",
    defaultLabel: "Fixed",
  },
};

function isFixedOrSticky(el: Element): boolean {
  let curr: Element | null = el;
  while (curr && curr !== document.body) {
    const pos = window.getComputedStyle(curr).position;
    if (pos === "fixed" || pos === "sticky") return true;
    curr = curr.parentElement;
  }
  return false;
}

function findVisibleTarget(step: TourStep): Element | null {
  if (typeof window === "undefined") return null;
  const isMobile = window.innerWidth < 1024;
  const selectors = isMobile
    ? [step.mobileTarget, step.target]
    : [step.target, step.mobileTarget];

  for (const sel of selectors) {
    if (!sel) continue;
    const candidates = Array.from(document.querySelectorAll(sel));
    for (const el of candidates) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        return el;
      }
    }
  }
  return null;
}

export function OnboardingTour({
  open,
  steps,
  mode = "first_access",
  onFinish,
  onSkip,
  onSwitchToFullTour,
}: OnboardingTourProps) {
  const [mounted, setMounted] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<TargetRect | null>(null);
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [cardHeight, setCardHeight] = useState(260);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Reset step index whenever the tour opens or its steps array changes
  useEffect(() => {
    if (open) {
      setStepIndex(0);
    }
  }, [open, steps]);

  const currentStep = steps[stepIndex] ?? null;
  const isFirst = stepIndex === 0;
  const isLast = stepIndex >= steps.length - 1;

  const measureTarget = useCallback(
    (shouldScroll: boolean) => {
      if (!open || !currentStep || typeof window === "undefined") {
        setTargetRect(null);
        return;
      }

      setViewport({ width: window.innerWidth, height: window.innerHeight });

      const el = findVisibleTarget(currentStep);
      if (!el) {
        setTargetRect(null);
        return;
      }

      if (shouldScroll && !isFixedOrSticky(el)) {
        const initialRect = el.getBoundingClientRect();
        const outOfView =
          initialRect.top < 72 || initialRect.bottom > window.innerHeight - 96;
        if (outOfView) {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      }

      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) {
        setTargetRect(null);
        return;
      }

      // Clamp spotlight inside viewport so tall sections still highlight cleanly
      const pad = 6;
      const top = Math.max(4, r.top - pad);
      const left = Math.max(4, r.left - pad);
      const right = Math.min(window.innerWidth - 4, r.right + pad);
      const bottom = Math.min(window.innerHeight - 4, r.bottom + pad);
      const width = Math.max(0, right - left);
      const height = Math.max(0, bottom - top);

      if (width < 8 || height < 8) {
        setTargetRect(null);
        return;
      }

      setTargetRect({ top, left, width, height });
    },
    [open, currentStep]
  );

  // Measure on step change + smoothly re-measure while scroll settles
  useEffect(() => {
    if (!open || !currentStep) return;
    measureTarget(true);

    const t1 = window.setTimeout(() => measureTarget(false), 180);
    const t2 = window.setTimeout(() => measureTarget(false), 420);

    let rafId = 0;
    const handleReposition = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => measureTarget(false));
    };

    window.addEventListener("resize", handleReposition);
    window.addEventListener("scroll", handleReposition, true);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleReposition);
      window.removeEventListener("scroll", handleReposition, true);
    };
  }, [open, currentStep, measureTarget]);

  // Measure card height so we can place it cleanly above or below the spotlight
  useLayoutEffect(() => {
    if (!open || !cardRef.current) return;
    const h = cardRef.current.getBoundingClientRect().height;
    if (h > 0) setCardHeight(h);
  }, [open, stepIndex, targetRect, viewport.width]);

  // Keyboard navigation
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onSkip();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        if (isLast) onFinish();
        else setStepIndex((i) => Math.min(steps.length - 1, i + 1));
      } else if (e.key === "ArrowLeft" && !isFirst) {
        e.preventDefault();
        setStepIndex((i) => Math.max(0, i - 1));
      }
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [open, isFirst, isLast, steps.length, onFinish, onSkip]);

  if (!open || !mounted || !currentStep || steps.length === 0) {
    return null;
  }

  const vw =
    viewport.width ||
    (typeof window !== "undefined" ? window.innerWidth : 390);
  const vh =
    viewport.height ||
    (typeof window !== "undefined" ? window.innerHeight : 844);
  const margin = 12;
  const cardWidth = Math.max(240, Math.min(380, vw - margin * 2));

  // Compute popover card position when spotlighting a target element
  let targetedCardStyle: React.CSSProperties | undefined;
  if (targetRect) {
    const gap = 14;
    const maxCardH = Math.max(180, vh - margin * 2);
    const effectiveCardH = Math.min(cardHeight, maxCardH);
    const spaceBelow = vh - (targetRect.top + targetRect.height) - margin;
    const spaceAbove = targetRect.top - margin;

    let top: number;
    if (spaceBelow >= effectiveCardH + gap) {
      top = targetRect.top + targetRect.height + gap;
    } else if (spaceAbove >= effectiveCardH + gap) {
      top = targetRect.top - effectiveCardH - gap;
    } else if (spaceAbove > spaceBelow && spaceAbove >= 160) {
      top = Math.max(margin, targetRect.top - effectiveCardH - gap);
    } else if (spaceBelow >= 160) {
      top = Math.min(
        vh - effectiveCardH - margin,
        targetRect.top + targetRect.height + gap
      );
    } else {
      // Very tall element filling most of viewport: float neatly near bottom
      top = Math.max(margin, vh - effectiveCardH - margin);
    }

    // Clamp top and left strictly within viewport bounds
    top = Math.max(margin, Math.min(top, vh - effectiveCardH - margin));
    const idealLeft = targetRect.left + targetRect.width / 2 - cardWidth / 2;
    const left = Math.max(margin, Math.min(idealLeft, vw - cardWidth - margin));

    targetedCardStyle = {
      width: cardWidth,
      top,
      left,
    };
  }

  const progressPct = ((stepIndex + 1) / steps.length) * 100;

  const cardInner = (
    <>
      {/* Top Progress Bar */}
      <div className="h-1 w-full bg-muted overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-teal-600 to-emerald-500 transition-all duration-300 ease-out"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      <div className="p-4 sm:p-5 space-y-3.5">
        {/* Header Row: Step Counter / Release Badge + Close */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary tabular-nums">
              <Compass className="h-3 w-3 shrink-0" />
              Step {stepIndex + 1} of {steps.length}
            </span>
            {currentStep.badge && (
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                  CHANGE_KIND_STYLES[currentStep.badge.kind].pill
                }`}
              >
                {currentStep.badge.kind === "fixed" ? (
                  <Wrench className="h-2.5 w-2.5" />
                ) : (
                  <Sparkles className="h-2.5 w-2.5" />
                )}
                {currentStep.badge.label}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onSkip}
            className="shrink-0 rounded-lg p-1 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors cursor-pointer"
            aria-label="Skip tutorial"
            title="Skip tutorial"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Title & Description */}
        <div className="space-y-1.5">
          <h3 className="font-display text-base sm:text-lg font-bold leading-snug tracking-tight text-foreground">
            {currentStep.title}
          </h3>
          <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground">
            {currentStep.description}
          </p>
        </div>

        {/* Optional Feature Highlights List (Welcome / What's New) */}
        {currentStep.highlights && currentStep.highlights.length > 0 && (
          <div className="space-y-2 pt-0.5">
            {currentStep.highlights.map((item, idx) => {
              const style = CHANGE_KIND_STYLES[item.kind];
              return (
                <div
                  key={idx}
                  className="flex items-start gap-2.5 rounded-xl border border-border/75 bg-muted/35 p-2.5"
                >
                  <span
                    className={`mt-0.5 shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${style.pill}`}
                  >
                    {style.defaultLabel}
                  </span>
                  <div className="min-w-0 text-xs">
                    <div className="font-semibold text-foreground leading-snug">
                      {item.title}
                    </div>
                    <p className="text-muted-foreground leading-snug mt-0.5">
                      {item.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Optional Tip Callout */}
        {currentStep.tip && (
          <div className="flex items-start gap-2 rounded-xl border border-teal-200/80 bg-teal-50/70 px-3 py-2 text-xs text-teal-900">
            <Lightbulb className="h-3.5 w-3.5 shrink-0 mt-0.5 text-teal-700" />
            <span className="leading-snug">{currentStep.tip}</span>
          </div>
        )}

        {/* Step Indicator Dots */}
        {steps.length > 1 && (
          <div className="flex items-center justify-center gap-1.5 pt-0.5">
            {steps.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setStepIndex(idx)}
                aria-label={`Go to step ${idx + 1}: ${s.title}`}
                className={`h-1.5 rounded-full transition-all duration-200 cursor-pointer ${
                  idx === stepIndex
                    ? "w-5 bg-primary"
                    : idx < stepIndex
                    ? "w-1.5 bg-primary/45"
                    : "w-1.5 bg-slate-300"
                }`}
              />
            ))}
          </div>
        )}

        {/* Footer Controls: Skip / Back / Next */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/70">
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onSkip}
              className="h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground"
            >
              Skip
            </Button>
            {mode === "release_update" && onSwitchToFullTour && isFirst && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onSwitchToFullTour}
                className="h-8 px-2 text-xs text-primary hover:bg-primary/10"
              >
                Full Tour
              </Button>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {!isFirst && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                className="h-8 px-2.5 text-xs"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              onClick={() => {
                if (isLast) onFinish();
                else setStepIndex((i) => Math.min(steps.length - 1, i + 1));
              }}
              className="h-8 px-3.5 text-xs"
            >
              {isLast ? (
                <>
                  Got it <Check className="h-3.5 w-3.5" />
                </>
              ) : (
                <>
                  Next <ArrowRight className="h-3.5 w-3.5" />
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </>
  );

  return createPortal(
    <div
      className="fixed inset-0 z-[70]"
      role="dialog"
      aria-modal="true"
      aria-label={currentStep.title}
    >
      {/* Dimmed Backdrop with optional SVG Spotlight Cutout */}
      {targetRect ? (
        <>
          <svg
            className="fixed inset-0 h-full w-full pointer-events-auto animate-overlay-in"
            aria-hidden="true"
          >
            <defs>
              <mask id="psl-tour-spotlight-mask">
                <rect x="0" y="0" width="100%" height="100%" fill="white" />
                <rect
                  x={targetRect.left}
                  y={targetRect.top}
                  width={targetRect.width}
                  height={targetRect.height}
                  rx={14}
                  ry={14}
                  fill="black"
                />
              </mask>
            </defs>
            <rect
              x="0"
              y="0"
              width="100%"
              height="100%"
              fill="rgba(15, 23, 42, 0.62)"
              mask="url(#psl-tour-spotlight-mask)"
            />
          </svg>

          {/* Animated Highlight Ring around Target */}
          <div
            className="pointer-events-none fixed rounded-[14px] border-2 border-teal-400 shadow-[0_0_0_4px_rgba(20,184,166,0.22),0_10px_28px_rgba(15,23,42,0.25)] transition-all duration-300 ease-out"
            style={{
              top: targetRect.top,
              left: targetRect.left,
              width: targetRect.width,
              height: targetRect.height,
            }}
            aria-hidden="true"
          />
        </>
      ) : (
        <div
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-[3px] animate-overlay-in"
          aria-hidden="true"
        />
      )}

      {/* Tutorial Coachmark Card */}
      {targetRect ? (
        <div
          ref={cardRef}
          key={currentStep.id}
          style={targetedCardStyle}
          className="fixed z-10 max-w-[calc(100vw-24px)] max-h-[82vh] overflow-y-auto overscroll-contain rounded-2xl border border-border/90 bg-card shadow-2xl transition-[top,left] duration-250 ease-out animate-card-enter"
        >
          {cardInner}
        </div>
      ) : (
        <div className="fixed inset-0 z-10 flex items-center justify-center p-3 sm:p-4 pointer-events-none">
          <div
            ref={cardRef}
            key={currentStep.id}
            className="pointer-events-auto w-full max-w-md max-h-[86vh] overflow-y-auto overscroll-contain rounded-2xl border border-border/90 bg-card shadow-2xl animate-card-enter"
          >
            {cardInner}
          </div>
        </div>
      )}
    </div>,
    document.body
  );
}
