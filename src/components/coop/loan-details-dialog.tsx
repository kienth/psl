"use client";

import React, { useMemo } from "react";
import {
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Coins,
  HandCoins,
  Paperclip,
  Percent,
  Receipt,
  Wallet,
  X,
  XCircle,
} from "lucide-react";
import {
  CoopSettings,
  LoanTransaction,
  MemberSummary,
  ShareTransaction,
} from "@/types/coop";
import { buildMemberLedger, LoanLedgerRow } from "@/lib/member-ledger";
import { formatCurrency, formatDate } from "@/lib/utils";
import { Dialog } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { MemberAvatar } from "@/components/ui/avatar";
import { ReceiptAttachment } from "@/components/coop/receipt-dialog";

interface LoanDetailsDialogProps {
  loan: LoanTransaction | null;
  summary: MemberSummary | null;
  memberShares: ShareTransaction[];
  memberLoans: LoanTransaction[];
  settings: CoopSettings;
  onClose: () => void;
  onViewReceipt?: (attachment: ReceiptAttachment) => void;
  onApproveLoan?: (loan: LoanTransaction) => void;
  onRejectLoan?: (loanId: string) => void;
}

function fmtMoney(n: number, sym: string): string {
  return formatCurrency(n, sym);
}

function fmtCell(n: number, sym: string): string {
  if (!n || Math.abs(n) < 0.005) return "—";
  return formatCurrency(n, sym);
}

function statusPill(status: LoanTransaction["status"]) {
  switch (status) {
    case "pending":
      return (
        <Badge variant="warning" className="gap-1">
          <Clock className="h-3 w-3" /> Pending Approval
        </Badge>
      );
    case "approved":
      return (
        <Badge variant="success" className="gap-1">
          <CheckCircle2 className="h-3 w-3" /> Approved
        </Badge>
      );
    case "paid":
      return (
        <Badge variant="secondary" className="gap-1">
          <CheckCircle2 className="h-3 w-3" /> Paid
        </Badge>
      );
    case "rejected":
      return (
        <Badge variant="destructive" className="gap-1">
          <XCircle className="h-3 w-3" /> Rejected
        </Badge>
      );
  }
}

export function LoanDetailsDialog({
  loan,
  summary,
  memberShares,
  memberLoans,
  settings,
  onClose,
  onViewReceipt,
  onApproveLoan,
  onRejectLoan,
}: LoanDetailsDialogProps) {
  const sym = settings.currencySymbol || "₱";
  const interestRatePct = settings.monthlyInterestRate ?? 3;
  const adminFeeRatePct = settings.adminFeeRate ?? 1;

  const details = useMemo(() => {
    if (!loan) return null;

    const initialInterest = (loan.amount * interestRatePct) / 100;
    const adminFee = (loan.amount * adminFeeRatePct) / 100;
    const netProceeds = Math.max(0, loan.amount - adminFee);

    const isConfirmed = loan.status === "approved" || loan.status === "paid";

    if (!isConfirmed) {
      return {
        isConfirmed: false,
        principal: loan.amount,
        initialInterest,
        totalInterest: initialInterest,
        adminFee,
        adminFeeNote: loan.adminFeeNote || "Deducted from loan",
        netProceeds,
        totalPayable: loan.amount + initialInterest,
        totalPaid: 0,
        remainingBalance: loan.amount + initialInterest,
        repaymentPct: 0,
        isConsolidatedCycle: false,
        cyclePrincipal: loan.amount,
        historyRows: [] as LoanLedgerRow[],
        loanLabel: "Pending Loan",
      };
    }

    const ledger = buildMemberLedger(
      memberShares,
      memberLoans,
      settings,
      summary?.member.monthlyShares
    );

    const startIdx = ledger.loanRows.findIndex((r) => r.id === loan.id);
    if (startIdx === -1) {
      return {
        isConfirmed: true,
        principal: loan.amount,
        initialInterest,
        totalInterest: initialInterest,
        adminFee,
        adminFeeNote: loan.adminFeeNote || "Deducted from loan",
        netProceeds,
        totalPayable: loan.amount + initialInterest,
        totalPaid: 0,
        remainingBalance: loan.amount + initialInterest,
        repaymentPct: 0,
        isConsolidatedCycle: false,
        cyclePrincipal: loan.amount,
        historyRows: [] as LoanLedgerRow[],
        loanLabel: "Approved Loan",
      };
    }

    // Collect this loan's ledger cycle rows:
    // Start at this loan and walk forward until balance reaches 0 (full payment) or end of ledger.
    const cycleRows: LoanLedgerRow[] = [];
    for (let i = startIdx; i < ledger.loanRows.length; i++) {
      const row = ledger.loanRows[i];
      cycleRows.push(row);
      if (row.isFullPayment || (row.payment > 0 && row.balance <= 0.005)) {
        break;
      }
    }

    // Also include prior consolidated carryover if this loan was opened on top of an existing unpaid loan
    const hasFollowingConsolidated =
      cycleRows.length > 1 && Boolean(cycleRows[1]?.isConsolidated);
    const hasAnyConsolidated = cycleRows.some((r) => r.isConsolidated);

    // Calculate totals across this loan cycle
    let cyclePrincipal = 0;
    let totalInterest = 0;
    let totalPaid = 0;
    let cycleAdminFee = 0;

    cycleRows.forEach((r) => {
      if (r.highlightPrincipal) {
        cyclePrincipal += r.principalAmount;
        cycleAdminFee += r.adminFeeAmount ?? 0;
      }
      totalInterest += r.interest;
      totalPaid += r.payment;
    });

    // If this loan was opened on top of a prior unpaid balance, the consolidated row captures carryover
    const openingCarryover = hasFollowingConsolidated
      ? Math.max(
          0,
          cycleRows[1].principalAmount -
            (cycleRows[0].principalAmount + cycleRows[0].interest)
        )
      : 0;

    const totalPayable = openingCarryover + cyclePrincipal + totalInterest;
    const lastRow = cycleRows[cycleRows.length - 1];
    const remainingBalance = Math.max(0, lastRow?.balance ?? 0);
    const repaymentPct =
      totalPayable > 0
        ? Math.min(100, Math.round((totalPaid / totalPayable) * 100))
        : 0;

    return {
      isConfirmed: true,
      principal: loan.amount,
      initialInterest,
      totalInterest,
      adminFee: cycleRows[0]?.adminFeeAmount ?? adminFee,
      cycleAdminFee,
      adminFeeNote:
        cycleRows[0]?.adminFeeRemarks ||
        loan.adminFeeNote ||
        "Deducted from loan",
      netProceeds,
      totalPayable,
      totalPaid,
      remainingBalance,
      repaymentPct,
      isConsolidatedCycle: hasAnyConsolidated,
      cyclePrincipal,
      openingCarryover,
      historyRows: cycleRows,
      loanLabel: cycleRows[0]?.remarks || "Approved Loan",
    };
  }, [
    loan,
    memberShares,
    memberLoans,
    settings,
    interestRatePct,
    adminFeeRatePct,
  ]);

  const memberName = summary?.member.name ?? "Unknown Member";

  return (
    <Dialog
      open={Boolean(loan)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={details?.loanLabel ? `Loan Details — ${details.loanLabel}` : "Loan Details"}
      description="Complete breakdown of principal, interest, admin fee, repayments, and balance history."
      className="sm:max-w-3xl"
    >
      {loan && details && (
        <div className="space-y-5">
          {/* Member & Loan Identity Banner */}
          <div className="rounded-xl border border-border/80 bg-muted/35 p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3 min-w-0">
              <MemberAvatar name={memberName} className="h-10 w-10" />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display font-bold text-base text-foreground truncate">
                    {memberName}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" /> Filed:{" "}
                    {formatDate(loan.date)}
                  </span>
                  {loan.dueDate && (
                    <span className="inline-flex items-center gap-1 font-medium text-amber-800">
                      <Clock className="h-3.5 w-3.5 text-amber-600" /> Due:{" "}
                      {formatDate(loan.dueDate)}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {statusPill(loan.status)}
              {loan.attachmentUrl && onViewReceipt && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    onViewReceipt({
                      url: loan.attachmentUrl!,
                      name: loan.attachmentName || "Loan Receipt",
                    })
                  }
                  className="h-7 px-2.5 text-xs text-teal-700 border-teal-200 bg-teal-50/70 hover:bg-teal-100"
                >
                  <Paperclip className="h-3 w-3" /> Receipt
                </Button>
              )}
            </div>
          </div>

          {loan.purpose && (
            <div className="rounded-xl border border-border/70 bg-card px-3.5 py-2.5 text-xs">
              <span className="font-semibold text-muted-foreground uppercase tracking-wider text-[10px] block mb-0.5">
                Purpose / Notes
              </span>
              <span className="text-foreground">{loan.purpose}</span>
            </div>
          )}

          {/* Key Financial Metrics Grid */}
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 sm:grid-cols-4">
            <div className="min-w-0 rounded-xl border border-orange-200/80 bg-orange-50/45 p-2.5 sm:p-3">
              <div className="flex items-center justify-between gap-1 text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-orange-900">
                <span className="truncate">Principal</span>
                <HandCoins className="h-3.5 w-3.5 shrink-0 text-orange-600" />
              </div>
              <div className="mt-1 text-sm sm:text-lg font-bold tabular-nums text-foreground truncate">
                {fmtMoney(details.principal, sym)}
              </div>
              <div className="text-[11px] text-muted-foreground tabular-nums truncate">
                Net: {fmtMoney(details.netProceeds, sym)}
              </div>
            </div>

            <div className="min-w-0 rounded-xl border border-amber-200/80 bg-amber-50/45 p-2.5 sm:p-3">
              <div className="flex items-center justify-between gap-1 text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-amber-900">
                <span className="truncate">Total Interest</span>
                <Percent className="h-3.5 w-3.5 shrink-0 text-amber-600" />
              </div>
              <div className="mt-1 text-sm sm:text-lg font-bold tabular-nums text-amber-800 truncate">
                {fmtMoney(details.totalInterest, sym)}
              </div>
              <div className="text-[11px] text-muted-foreground tabular-nums truncate">
                {interestRatePct}% rate (Init:{" "}
                {fmtMoney(details.initialInterest, sym)})
              </div>
            </div>

            <div className="min-w-0 rounded-xl border border-emerald-200/80 bg-emerald-50/45 p-2.5 sm:p-3">
              <div className="flex items-center justify-between gap-1 text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-emerald-900">
                <span className="truncate">Total Paid</span>
                <Coins className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
              </div>
              <div className="mt-1 text-sm sm:text-lg font-bold tabular-nums text-emerald-700 truncate">
                {fmtMoney(details.totalPaid, sym)}
              </div>
              <div className="text-[11px] text-muted-foreground tabular-nums truncate">
                of {fmtMoney(details.totalPayable, sym)} payable
              </div>
            </div>

            <div className="min-w-0 rounded-xl border border-rose-200/80 bg-rose-50/45 p-2.5 sm:p-3">
              <div className="flex items-center justify-between gap-1 text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-rose-900">
                <span className="truncate">Balance</span>
                <Wallet className="h-3.5 w-3.5 shrink-0 text-rose-600" />
              </div>
              <div
                className={`mt-1 text-sm sm:text-lg font-bold tabular-nums truncate ${
                  details.remainingBalance <= 0.005
                    ? "text-emerald-700"
                    : "text-rose-700"
                }`}
              >
                {fmtMoney(details.remainingBalance, sym)}
              </div>
              <div className="text-[11px] text-muted-foreground tabular-nums truncate">
                {details.remainingBalance <= 0.005
                  ? "Fully settled"
                  : `${details.repaymentPct}% paid`}
              </div>
            </div>
          </div>

          {/* Repayment Progress & Admin Fee Strip */}
          <div className="rounded-xl border border-border/80 bg-card p-3.5 space-y-2.5">
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between text-xs">
              <span className="font-semibold text-foreground">
                {details.isConfirmed
                  ? "Repayment Progress"
                  : "Estimated Loan Summary (Pending Approval)"}
              </span>
              <span className="inline-flex flex-wrap items-center gap-1 rounded-lg sm:rounded-full border border-sky-200 bg-sky-50 px-2.5 py-1 sm:py-0.5 text-[11px] font-medium text-sky-900 tabular-nums max-w-full">
                <Receipt className="h-3 w-3 shrink-0 text-sky-600" />
                <span>
                  Admin Fee ({adminFeeRatePct}%):{" "}
                  <strong>{fmtMoney(details.adminFee, sym)}</strong> •{" "}
                  {details.adminFeeNote}
                </span>
              </span>
            </div>
            <div className="flex items-center gap-3">
              <Progress
                value={details.repaymentPct}
                indicatorClassName={
                  details.repaymentPct >= 100
                    ? "bg-emerald-500"
                    : "bg-primary"
                }
              />
              <span className="w-11 text-right text-xs font-semibold tabular-nums text-muted-foreground">
                {details.repaymentPct}%
              </span>
            </div>
            {details.isConsolidatedCycle && (
              <p className="text-[11px] text-amber-800 bg-amber-50/70 border border-amber-200/70 rounded-lg px-2.5 py-1.5">
                This loan was consolidated with another active loan in the same
                repayment cycle. Totals and history below reflect the full
                combined cycle until settlement.
              </p>
            )}
          </div>

          {/* Loan Repayment & Interest History */}
          {details.isConfirmed && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Loan History (Interest, Payments &amp; Running Balance)
                </h3>
                <span className="text-[11px] text-muted-foreground tabular-nums">
                  {details.historyRows.length} entr
                  {details.historyRows.length === 1 ? "y" : "ies"}
                </span>
              </div>

              <div className="overflow-hidden rounded-xl border border-border/80 bg-card">
                {/* Mobile Stacked History Rows (zero horizontal overflow) */}
                <div className="divide-y divide-border/60 sm:hidden">
                  {details.historyRows.map((row) => (
                    <div
                      key={row.id}
                      className={`p-3 space-y-2 text-xs ${
                        row.id === loan.id
                          ? "bg-orange-50/60"
                          : row.isConsolidated
                          ? "bg-slate-50/80"
                          : ""
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {row.isConsolidated ? (
                              <Badge variant="secondary" className="text-[10px]">
                                Total Existing Loan
                              </Badge>
                            ) : row.highlightPrincipal ? (
                              <Badge variant="warning" className="text-[10px]">
                                {row.remarks}
                              </Badge>
                            ) : row.payment > 0 ? (
                              <span className="font-semibold text-emerald-700">
                                {row.remarks || "Repayment"}
                              </span>
                            ) : (
                              <span className="font-medium text-amber-700">
                                {row.remarks || "Monthly Interest"}
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 text-[11px] text-muted-foreground">
                            {formatDate(row.date)}
                            {row.dueDate && (
                              <span className="ml-1.5 font-medium text-orange-700">
                                • Due {formatDate(row.dueDate)}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="text-right shrink-0 tabular-nums">
                          <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                            Balance
                          </div>
                          <div className="font-bold text-foreground">
                            {fmtMoney(row.balance, sym)}
                          </div>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-x-3 gap-y-1 rounded-lg bg-muted/40 px-2.5 py-1.5 text-[11px] tabular-nums">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-muted-foreground">Principal</span>
                          <span className="font-medium text-foreground/85">
                            {fmtCell(row.principalAmount, sym)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-muted-foreground">Interest</span>
                          <span className="font-medium text-amber-700">
                            {fmtCell(row.interest, sym)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-muted-foreground">Total</span>
                          <span className="font-medium text-foreground">
                            {fmtCell(row.total, sym)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-muted-foreground">Payment</span>
                          <span className="font-semibold text-emerald-700">
                            {fmtCell(row.payment, sym)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop Table */}
                <div className="hidden sm:block overflow-x-auto">
                  <table className="w-full min-w-[560px] border-collapse text-xs">
                    <thead>
                      <tr className="border-b bg-muted/50 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        <th className="px-3 py-2 text-left">Date</th>
                        <th className="px-3 py-2 text-left">Activity</th>
                        <th className="px-3 py-2 text-right">Principal</th>
                        <th className="px-3 py-2 text-right">Interest</th>
                        <th className="px-3 py-2 text-right">Total</th>
                        <th className="px-3 py-2 text-right">Payment</th>
                        <th className="px-3 py-2 text-right">Balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {details.historyRows.map((row) => (
                        <tr
                          key={row.id}
                          className={`transition-colors hover:bg-muted/30 ${
                            row.id === loan.id
                              ? "bg-orange-50/60"
                              : row.isConsolidated
                              ? "bg-slate-50/80 font-medium"
                              : ""
                          }`}
                        >
                          <td className="px-3 py-2 whitespace-nowrap text-muted-foreground">
                            <div>{formatDate(row.date)}</div>
                            {row.dueDate && (
                              <div className="text-[10px] font-medium text-orange-700">
                                Due {formatDate(row.dueDate)}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2">
                            {row.isConsolidated ? (
                              <Badge variant="secondary" className="text-[10px]">
                                Total Existing Loan
                              </Badge>
                            ) : row.highlightPrincipal ? (
                              <Badge variant="warning" className="text-[10px]">
                                {row.remarks}
                              </Badge>
                            ) : row.payment > 0 ? (
                              <span
                                className={
                                  row.isFullPayment
                                    ? "font-semibold text-emerald-700"
                                    : "text-emerald-700"
                                }
                              >
                                {row.remarks || "Repayment"}
                              </span>
                            ) : (
                              <span className="text-amber-700">
                                {row.remarks || "Monthly Interest"}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums text-foreground/85">
                            {fmtCell(row.principalAmount, sym)}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums text-amber-700">
                            {fmtCell(row.interest, sym)}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums font-medium">
                            {fmtCell(row.total, sym)}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums font-semibold text-emerald-700">
                            {fmtCell(row.payment, sym)}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums font-bold text-foreground">
                            {fmtMoney(row.balance, sym)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* Member Collateral Context */}
          {summary && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 rounded-xl border border-border/70 bg-muted/30 p-3 text-xs tabular-nums">
              <div className="flex items-center justify-between gap-2 sm:block min-w-0">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Member Share Cap
                </div>
                <div className="sm:mt-0.5 font-semibold text-emerald-700 truncate">
                  {fmtMoney(summary.maxLoanLimit, sym)}
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 sm:block min-w-0">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Total Active Loans
                </div>
                <div className="sm:mt-0.5 font-semibold text-foreground truncate">
                  {fmtMoney(summary.activeLoanBalance, sym)}
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 sm:block min-w-0">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Remaining Loanable
                </div>
                <div className="sm:mt-0.5 font-semibold text-primary truncate">
                  {fmtMoney(summary.remainingLoanable, sym)}
                </div>
              </div>
            </div>
          )}

          {/* Footer Actions */}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end pt-1">
            {loan.status === "pending" && onRejectLoan && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  onRejectLoan(loan.id);
                  onClose();
                }}
                className="w-full sm:w-auto text-rose-700 hover:bg-rose-50 hover:border-rose-200"
              >
                <X className="h-4 w-4" /> Reject
              </Button>
            )}
            {loan.status === "pending" && onApproveLoan && (
              <Button
                type="button"
                variant="success"
                onClick={() => {
                  onClose();
                  onApproveLoan(loan);
                }}
                className="w-full sm:w-auto"
              >
                <Check className="h-4 w-4" /> Approve &amp; Set Due Date
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="w-full sm:w-auto"
            >
              Close
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  );
}
