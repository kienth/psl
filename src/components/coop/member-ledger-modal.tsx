"use client";

import React, { useEffect, useState } from "react";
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
  useEffect(() => setMounted(true), []);

  const activeIndex = activeMember
    ? members.findIndex((m) => m.id === activeMember.id)
    : -1;
  const hasPrev = activeIndex > 0;
  const hasNext = activeIndex >= 0 && activeIndex < members.length - 1;

  useEffect(() => {
    if (!activeMember) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onSelectMember(null);
      if (e.key === "ArrowLeft" && hasPrev) {
        onSelectMember(members[activeIndex - 1]);
      }
      if (e.key === "ArrowRight" && hasNext) {
        onSelectMember(members[activeIndex + 1]);
      }
    };
    document.addEventListener("keydown", handleKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = "";
    };
  }, [activeMember, activeIndex, hasPrev, hasNext, members, onSelectMember]);

  if (!activeMember || !mounted) return null;

  const memberShares = shares.filter((s) => s.memberId === activeMember.id);
  const memberLoans = loans.filter((l) => l.memberId === activeMember.id);

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center p-0 sm:p-4 lg:p-6"
      role="dialog"
      aria-modal="true"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/55 backdrop-blur-[3px] animate-overlay-in"
        onClick={() => onSelectMember(null)}
      />

      {/* Spacious Sheet Modal */}
      <div className="relative z-10 flex h-[94vh] sm:h-[90vh] w-full max-w-[98vw] xl:max-w-7xl flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl border border-border/90 bg-slate-50 shadow-2xl animate-dialog-in">
        {/* Sticky Top Header Bar */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b bg-card px-4 py-3 sm:px-6 print:hidden">
          <div className="flex items-center gap-3 min-w-0">
            <MemberAvatar name={activeMember.name} className="h-10 w-10" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-base sm:text-lg font-bold tracking-tight text-foreground">
                  {activeMember.name}
                </h2>
                <Badge variant="secondary" className="font-mono text-[11px]">
                  {activeMember.memberCode}
                </Badge>
                <Badge
                  variant={
                    activeMember.status === "active" ? "success" : "secondary"
                  }
                >
                  {activeMember.status}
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
                onClick={() => onCopyPortalLink(activeMember)}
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
          key={activeMember.id}
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6 animate-page-enter"
        >
          <MemberLedgerSheet
            member={activeMember}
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
