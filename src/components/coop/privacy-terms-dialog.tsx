"use client";

import React from "react";
import {
  ShieldCheck,
  EyeOff,
  Database,
  FileCheck2,
  CheckCircle2,
  Lock,
} from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

interface PrivacyTermsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  coopName: string;
}

export function PrivacyTermsDialog({
  open,
  onOpenChange,
  coopName,
}: PrivacyTermsDialogProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Privacy Notice & Terms of Use"
      description={`How ${coopName} protects your privacy and handles your cooperative records.`}
      className="sm:max-w-xl"
    >
      <div className="space-y-4 text-xs sm:text-sm text-foreground/90">
        {/* Highlighted No-Spying Guarantee */}
        <div className="rounded-2xl border border-emerald-200/90 bg-gradient-to-br from-emerald-50/90 via-teal-50/60 to-card p-4 space-y-2.5">
          <div className="flex items-center gap-2 font-semibold text-emerald-950">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white shadow-xs">
              <EyeOff className="h-4 w-4" />
            </div>
            <span>No Spying &amp; No Access to Your Device</span>
          </div>
          <p className="text-xs leading-relaxed text-emerald-950/85">
            This portal is a standard web application running inside your
            browser. By design, it{" "}
            <strong>has no power to spy on you</strong>, monitor your screen, or
            pull private data from your phone or computer.
          </p>
          <ul className="space-y-1.5 text-xs text-emerald-950/90">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5 text-emerald-600" />
              <span>
                <strong>Never accesses</strong> your contacts, text messages
                (SMS), call logs, browsing history, camera, microphone, or GPS
                location.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5 text-emerald-600" />
              <span>
                <strong>Never scans your gallery or files</strong> — the app
                only receives a single receipt image when you manually pick and
                upload it.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5 text-emerald-600" />
              <span>
                <strong>No background tracking, no ads, and no data selling</strong>{" "}
                — your information is never shared with third parties.
              </span>
            </li>
          </ul>
        </div>

        {/* What Data Is Stored */}
        <div className="rounded-xl border border-border/80 bg-muted/30 p-3.5 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-foreground">
            <Database className="h-3.5 w-3.5 text-primary" />
            <span>What Information This App Uses</span>
          </div>
          <ul className="space-y-1.5 text-xs text-muted-foreground leading-relaxed list-disc pl-4">
            <li>
              <strong>Cooperative records only:</strong> your name, assigned
              email address (for 6-digit login PINs and status emails), optional
              phone number, share contributions, loan balances, and receipts you
              choose to attach.
            </li>
            <li>
              <strong>Where it is stored:</strong> strictly in your
              cooperative&apos;s private Google Sheet and Google Drive managed
              by your cooperative officers.
            </li>
            <li>
              <strong>Device storage:</strong> only saves a small login session
              in your browser if you check <em>&ldquo;Remember this device&rdquo;</em>,
              which is cleared immediately when you sign out.
            </li>
          </ul>
        </div>

        {/* Terms of Cooperative Use */}
        <div className="rounded-xl border border-border/80 bg-muted/30 p-3.5 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-foreground">
            <FileCheck2 className="h-3.5 w-3.5 text-primary" />
            <span>Terms of Use</span>
          </div>
          <ul className="space-y-1.5 text-xs text-muted-foreground leading-relaxed list-disc pl-4">
            <li>
              All share deposits, loan applications, and loan repayments
              submitted through the portal are marked <strong>Pending</strong>{" "}
              until verified and confirmed by a cooperative officer.
            </li>
            <li>
              Your one-time 6-digit login PIN is personal and expires in 10
              minutes — please do not share your PIN with anyone.
            </li>
            <li>
              If you notice any discrepancy in your shares or loan ledger,
              contact your cooperative officer or treasurer for review.
            </li>
          </ul>
        </div>

        <div className="flex items-center justify-between gap-3 pt-1 border-t border-border/70">
          <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <Lock className="h-3 w-3 text-primary shrink-0" />
            Read-only browser sandbox • Member data stays in {coopName}
          </span>
          <Button
            type="button"
            size="sm"
            onClick={() => onOpenChange(false)}
            className="shrink-0"
          >
            <ShieldCheck className="h-3.5 w-3.5" /> Got it
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
