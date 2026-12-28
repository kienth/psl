"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X, ChevronLeft, ChevronRight, Link2 } from "lucide-react";
import {
  CoopSettings,
  LoanTransaction,
  Member,
  ShareTransaction,
} from "@/types/coop";
import { MemberAvatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MemberLedgerSheet } from "@/components/coop/member-ledger-sheet";

interface MemberLedgerModalProps {
  members: Member[];
  activeMember: Member | null;
  onSelectMember: (member: Member | null) => void;
  shares: ShareTransaction[];
  loans: LoanTransaction[];
  settings: CoopSettings;
  onCopyPortalLink?: (member: Member) => void;
}

export function MemberLedgerModal({
  members,
  activeMember,
  onSelectMember,
  shares,
  loans,
  settings,
  onCopyPortalLink,
}: MemberLedgerModalProps) {
  const [mounted, setMounted] = useState(false);
  const [rendered, setRendered] = useState(Boolean(activeMember));
  const [closing, setClosing] = useState(false);
  const snapshotMemberRef = useRef<Member | null>(activeMember);

  if (activeMember) {
    snapshotMemberRef.current = activeMember;
  }

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (activeMember) {
      setRendered(true);
      setClosing(false);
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
    }, 200);

    return () => window.clearTimeout(timer);
  }, [activeMember, rendered]);

  const displayMember = activeMember ?? snapshotMemberRef.current;

  const activeIndex = displayMember
    ? members.findIndex((m) => m.id === displayMember.id)
    : -1;
  const hasPrev = activeIndex > 0;
  const hasNext = activeIndex >= 0 && activeIndex < members.length - 1;

  useEffect(() => {
    if (!rendered) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && activeMember) onSelectMember(null);
      if (e.key === "ArrowLeft" && activeMember && hasPrev) {
        onSelectMember(members[activeIndex - 1]);
      }
      if (e.key === "ArrowRight" && activeMember && hasNext) {
        onSelectMember(members[activeIndex + 1]);
      }
    };
    document.addEventListener("keydown", handleKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = "";
    };
  }, [rendered, activeMember, activeIndex, hasPrev, hasNext, members, onSelectMember]);

  if (!rendered || !displayMember || !mounted) return null;

  const memberShares = shares.filter((s) => s.memberId === displayMember.id);
  const memberLoans = loans.filter((l) => l.memberId === displayMember.id);

  return createPortal(
    <div
      className={`fixed inset-0 z-50 flex items-end justify-center sm:items-center p-0 sm:p-4 lg:p-6 ${
        closing ? "pointer-events-none" : ""
      }`}
      role="dialog"
      aria-modal="true"
    >
      {/* Backdrop */}
      <div
        className={`fixed inset-0 bg-slate-950/55 backdrop-blur-[3px] ${
          closing ? "animate-overlay-out" : "animate-overlay-in"
        }`}
        onClick={() => {
          if (!closing) onSelectMember(null);
        }}
      />

      {/* Spacious Sheet Modal */}
      <div
        className={`relative z-10 flex h-[94vh] sm:h-[90vh] w-full max-w-[98vw] xl:max-w-7xl flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl border border-border/90 bg-slate-50 shadow-2xl will-change-transform ${
          closing ? "animate-dialog-out" : "animate-dialog-in"
        }`}
      >
        {/* Sticky Top Header Bar */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b bg-card px-4 py-3 sm:px-6 print:hidden">
          <div className="flex items-center gap-3 min-w-0">
            <MemberAvatar name={displayMember.name} className="h-10 w-10" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-base sm:text-lg font-bold tracking-tight text-foreground">
                  {displayMember.name}
                </h2>
                <Badge
                  variant={
                    displayMember.status === "active" ? "success" : "secondary"
                  }
                >
                  {displayMember.status}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                Member Ledger Sheet • FY {settings.fiscalYear}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Prev / Next Member Switcher */}
            {members.length > 1 && (
              <div className="inline-flex items-center rounded-lg border bg-muted/40 p-0.5">
                <button
                  type="button"
                  disabled={!hasPrev}
                  onClick={() =>
                    hasPrev && onSelectMember(members[activeIndex - 1])
                  }
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-card hover:text-foreground disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                  title="Previous member (Left arrow)"
                  aria-label="Previous member"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="px-2 text-xs font-medium tabular-nums text-muted-foreground">
                  {activeIndex + 1} / {members.length}
                </span>
                <button
                  type="button"
                  disabled={!hasNext}
                  onClick={() =>
                    hasNext && onSelectMember(members[activeIndex + 1])
                  }
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-card hover:text-foreground disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                  title="Next member (Right arrow)"
                  aria-label="Next member"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}

            {onCopyPortalLink && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => onCopyPortalLink(displayMember)}
                className="hidden sm:inline-flex h-8 text-xs"
                title="Copy member's standalone portal link"
              >
                <Link2 className="h-3.5 w-3.5" /> Portal Link
              </Button>
            )}

            <button
              type="button"
              onClick={() => onSelectMember(null)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-muted-foreground hover:border-border hover:bg-accent hover:text-foreground transition-colors cursor-pointer"
              aria-label="Close ledger sheet"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Ledger Canvas */}
        <div
          key={displayMember.id}
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 pb-[calc(1.75rem+env(safe-area-inset-bottom))] sm:p-6 animate-page-enter"
        >
          <MemberLedgerSheet
            member={displayMember}
            shares={memberShares}
            loans={memberLoans}
            settings={settings}
            embedded
          />
        </div>
      </div>
    </div>,
    document.body
  );
}
