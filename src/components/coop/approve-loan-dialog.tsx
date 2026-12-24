"use client";

import React, { useEffect, useState } from "react";
import { Calendar, Check } from "lucide-react";
import { LoanTransaction } from "@/types/coop";
import { addDaysISO, formatCurrency, formatDate, todayISO } from "@/lib/utils";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MemberAvatar } from "@/components/ui/avatar";

export interface ApprovingLoanTarget {
  loan: LoanTransaction;
  memberName: string;
  memberCode?: string;
}

interface ApproveLoanDialogProps {
  target: ApprovingLoanTarget | null;
  currencySymbol: string;
  fiscalYear: number;
  onClose: () => void;
  onConfirm: (loanId: string, dueDate: string) => void;
}

export function ApproveLoanDialog({
  target,
  currencySymbol,
  fiscalYear,
  onClose,
  onConfirm,
}: ApproveLoanDialogProps) {
  const [dueDate, setDueDate] = useState(todayISO());

  useEffect(() => {
    if (!target) return;
    const today = todayISO();
    const initial =
      target.loan.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(target.loan.dueDate)
        ? target.loan.dueDate
        : today;
    setDueDate(initial);
  }, [target]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!target || !dueDate) return;
    onConfirm(target.loan.id, dueDate);
    onClose();
  };

  const today = todayISO();
  const quickOptions = [
    { label: "Today (Approval Date)", value: today },
    { label: "+30 Days", value: addDaysISO(today, 30) },
    { label: "+60 Days", value: addDaysISO(today, 60) },
    { label: `Year-End (${fiscalYear})`, value: `${fiscalYear}-12-31` },
  ];

  return (
    <Dialog
      open={Boolean(target)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title="Approve Loan & Set Due Date"
      description="This due date will be saved to this approved loan and updated on the member's profile."
      className="sm:max-w-md"
    >
      {target && (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="rounded-xl border border-border/80 bg-muted/40 p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <MemberAvatar name={target.memberName} size="sm" />
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold">
                    {target.memberName}
                  </div>
                  {target.memberCode && (
                    <div className="text-xs font-mono text-muted-foreground">
                      {target.memberCode}
                    </div>
                  )}
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-base font-bold tabular-nums text-foreground">
                  {formatCurrency(target.loan.amount, currencySymbol)}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  Filed {formatDate(target.loan.date)}
                </div>
              </div>
            </div>
            {target.loan.purpose && (
              <p className="text-xs text-muted-foreground border-t border-border/60 pt-2">
                {target.loan.purpose}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="approve-loan-due">Loan Due Date</Label>
            <div className="relative">
              <Calendar className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                id="approve-loan-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="pl-9"
                required
              />
            </div>
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {quickOptions.map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => setDueDate(opt.value)}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                    dueDate === opt.value
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="success">
              <Check className="h-4 w-4" /> Approve Loan
            </Button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
