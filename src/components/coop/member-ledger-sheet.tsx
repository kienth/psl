"use client";

import React, { useMemo, useState } from "react";
import {
  Printer,
  Download,
  Coins,
  HandCoins,
  Receipt,
  CheckCircle2,
  Calendar,
  ShieldAlert,
  LayoutGrid,
  Rows3,
} from "lucide-react";
import {
  CoopSettings,
  LoanTransaction,
  Member,
  ShareTransaction,
} from "@/types/coop";
import { buildMemberLedger } from "@/lib/member-ledger";
import { formatDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MemberAvatar } from "@/components/ui/avatar";

interface MemberLedgerSheetProps {
  member: Member;
  shares: ShareTransaction[];
  loans: LoanTransaction[];
  settings: CoopSettings;
  embedded?: boolean;
}

function fmtNum(n: number): string {
  if (!n || Math.abs(n) < 0.005) return "—";
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
}

function fmtMoney(n: number, sym: string): string {
  return `${sym}${new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n)}`;
}

export function MemberLedgerSheet({
  member,
  shares,
  loans,
  settings,
  embedded = false,
}: MemberLedgerSheetProps) {
  const sym = settings.currencySymbol || "₱";
  const [loanFilter, setLoanFilter] = useState<"all" | "loans" | "payments">(
    "all"
  );
  const [layoutMode, setLayoutMode] = useState<"stacked" | "split">("stacked");

  const ledger = useMemo(
    () => buildMemberLedger(shares, loans, settings, member.monthlyShares),
    [shares, loans, settings, member.monthlyShares]
  );

  const paidMonthsCount = useMemo(
    () => ledger.shareRows.filter((r) => r.total > 0).length,
    [ledger.shareRows]
  );

  const filteredLoanRows = useMemo(() => {
    if (loanFilter === "loans") {
      return ledger.loanRows.filter(
        (r) => r.highlightPrincipal || r.isConsolidated
      );
    }
    if (loanFilter === "payments") {
      return ledger.loanRows.filter((r) => r.payment > 0);
    }
    return ledger.loanRows;
  }, [ledger.loanRows, loanFilter]);

  const handleExportCsv = () => {
    const lines: string[] = [];
    lines.push(`"Member","${member.name}","FY","${settings.fiscalYear}"`);
    lines.push("");
    lines.push("SHARE STATUS");
    lines.push("Month,Date Received,Amount,Total,Balance");
    ledger.shareRows.forEach((r) => {
      lines.push(
        `"${r.monthLabel}","${r.dateReceived || ""}",${r.amount},${r.total},${r.balance}`
      );
    });
    lines.push(`"TOTAL SHARES","",${ledger.totalShareAmount},${ledger.totalShareAmount},0`);
    lines.push("");
    lines.push("LOAN STATUS & ADMIN FEE");
    lines.push(
      `Date,Principal Amount,Interest (${ledger.interestRatePct}%),Total,Payment,Balance,Remarks,Admin Fee (${ledger.adminFeeRatePct}%),Admin Remarks`
    );
    ledger.loanRows.forEach((r) => {
      lines.push(
        `"${r.date}",${r.principalAmount},${r.interest},${r.total},${r.payment},${r.balance},"${r.remarks.replace(/"/g, '""')}",${r.adminFeeAmount ?? 0},"${r.adminFeeRemarks ?? ""}"`
      );
    });
    lines.push("");
    lines.push("AUDITOR MONITORING SUMMARY");
    lines.push("Amount,Interest,Total,Payment,Balance,Total Admin Fee");
    lines.push(
      `${ledger.auditorAmount},${ledger.auditorInterest},${ledger.auditorTotal},${ledger.auditorPayment},${ledger.auditorBalance},${ledger.totalAdminFee}`
    );

    const blob = new Blob([lines.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const safeFilePrefix =
      member.name
        .trim()
        .replace(/[^a-zA-Z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "") || member.id;
    a.download = `${safeFilePrefix}-ledger-FY${settings.fiscalYear}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5 animate-card-enter">
      {/* Statement Header Card */}
      <div className="rounded-2xl border border-border/80 bg-card p-4 sm:p-5 shadow-xs">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {embedded ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <span className="font-semibold text-foreground">
                FY {settings.fiscalYear} Statement Summary
              </span>
              <span>•</span>
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" /> Due: {ledger.dueDateLabel}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-3.5 min-w-0">
              <MemberAvatar name={member.name} className="h-11 w-11 text-sm" />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="truncate text-lg sm:text-xl font-bold uppercase tracking-tight text-foreground">
                    {member.name}
                  </h2>
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  <span>FY {settings.fiscalYear} Member Statement</span>
                  <span>•</span>
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3 w-3" /> Due: {ledger.dueDateLabel}
                  </span>
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <div className="hidden xl:inline-flex rounded-lg border bg-muted/40 p-0.5">
              <button
                type="button"
                onClick={() => setLayoutMode("stacked")}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  layoutMode === "stacked"
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
                title="Full-width stacked layout"
              >
                <Rows3 className="h-3.5 w-3.5" /> Wide
              </button>
              <button
                type="button"
                onClick={() => setLayoutMode("split")}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  layoutMode === "split"
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
                title="Side-by-side spreadsheet layout"
              >
                <LayoutGrid className="h-3.5 w-3.5" /> Sheet
              </button>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleExportCsv}
            >
              <Download className="h-3.5 w-3.5" /> CSV
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => window.print()}
            >
              <Printer className="h-3.5 w-3.5" /> Print
            </Button>
          </div>
        </div>

        {/* Quick Statement KPI Strip */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:gap-3 border-t pt-4 lg:grid-cols-4">
          <div className="min-w-0 rounded-xl border border-emerald-200/70 bg-emerald-50/40 p-2.5 sm:p-3">
            <div className="flex items-center justify-between gap-1 text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-emerald-800">
              <span className="truncate">Total Shares</span>
              <Coins className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
            </div>
            <div className="mt-1 text-base sm:text-lg font-bold tabular-nums text-emerald-900 truncate">
              {fmtMoney(ledger.totalShareAmount, sym)}
            </div>
            <div className="text-[11px] text-emerald-700/80 truncate">
              {paidMonthsCount} of 12 months recorded
            </div>
          </div>

          <div className="min-w-0 rounded-xl border border-orange-200/70 bg-orange-50/40 p-2.5 sm:p-3">
            <div className="flex items-center justify-between gap-1 text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-orange-900">
              <span className="truncate">Total Loaned</span>
              <HandCoins className="h-3.5 w-3.5 shrink-0 text-orange-600" />
            </div>
            <div className="mt-1 text-base sm:text-lg font-bold tabular-nums text-slate-900 truncate">
              {fmtMoney(ledger.totalLoanPrincipal, sym)}
            </div>
            <div className="text-[11px] text-orange-800/80 truncate">
              +{fmtMoney(ledger.auditorInterest, sym)} ({ledger.interestRatePct}%
              int.)
            </div>
          </div>

          <div className="min-w-0 rounded-xl border border-rose-200/70 bg-rose-50/40 p-2.5 sm:p-3">
            <div className="flex items-center justify-between gap-1 text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-rose-900">
              <span className="truncate">Ending Balance</span>
              <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-rose-600" />
            </div>
            <div className="mt-1 text-base sm:text-lg font-bold tabular-nums text-rose-800 truncate">
              {fmtMoney(ledger.auditorBalance, sym)}
            </div>
            <div className="text-[11px] text-rose-700/80 truncate">
              {fmtMoney(ledger.auditorPayment, sym)} paid so far
            </div>
          </div>

          <div className="min-w-0 rounded-xl border border-sky-200/80 bg-sky-50/50 p-2.5 sm:p-3">
            <div className="flex items-center justify-between gap-1 text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-sky-900">
              <span className="truncate">Admin Fees ({ledger.adminFeeRatePct}%)</span>
              <Receipt className="h-3.5 w-3.5 shrink-0 text-sky-600" />
            </div>
            <div className="mt-1 text-base sm:text-lg font-bold tabular-nums text-sky-950 truncate">
              {fmtMoney(ledger.totalAdminFee, sym)}
            </div>
            <div className="text-[11px] text-sky-700/80 truncate">
              Deducted from loan proceeds
            </div>
          </div>
        </div>
      </div>

      {/* Main Ledger Panels */}
      <div
        className={`grid grid-cols-1 gap-5 items-start ${
          layoutMode === "split" ? "xl:grid-cols-12" : ""
        }`}
      >
        {/* PANEL 1: SHARE STATUS */}
        <div
          className={`overflow-hidden rounded-2xl border border-emerald-200/80 bg-card shadow-xs ${
            layoutMode === "split" ? "xl:col-span-4" : ""
          }`}
        >
          {/* Green Accent Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200/80 bg-gradient-to-r from-emerald-100/90 via-emerald-50 to-teal-50/70 px-4 py-3">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-600 text-white shadow-xs">
                <Coins className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-950">
                  Share Status
                </h3>
                <p className="text-[11px] text-emerald-800/80">
                  Target: {ledger.monthlyTargetShares} share(s) / mo (
                  {fmtMoney(ledger.monthlyTargetAmount, sym)})
                </p>
              </div>
            </div>
            <Badge variant="success" className="text-[11px]">
              {paidMonthsCount}/12 Months
            </Badge>
          </div>

          {/* Mobile Share Month List (no horizontal overflow on narrow screens) */}
          <div className="divide-y divide-slate-200/70 md:hidden">
            {ledger.shareRows.map((row, idx) => {
              const hasPayment = row.total > 0;
              const altBg =
                idx % 2 === 0 ? "bg-emerald-50/35" : "bg-amber-50/35";
              return (
                <div
                  key={row.monthLabel}
                  className={`${altBg} flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                      {hasPayment ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                      ) : (
                        <span className="h-2 w-2 rounded-full bg-slate-300 mx-0.5 shrink-0" />
                      )}
                      <span className="truncate">{row.monthLabel}</span>
                    </div>
                    <div className="mt-0.5 pl-5 text-[11px] text-slate-500">
                      {row.dateReceived
                        ? formatDate(row.dateReceived)
                        : "Not recorded"}
                    </div>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <div
                      className={`font-semibold ${
                        hasPayment ? "text-emerald-800" : "text-slate-400"
                      }`}
                    >
                      {hasPayment ? fmtMoney(row.total, sym) : "—"}
                    </div>
                    {row.balance > 0.005 && (
                      <div className="text-[10px] font-medium text-amber-700">
                        Bal: {fmtMoney(row.balance, sym)}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            <div className="flex items-center justify-between border-t-2 border-emerald-200 bg-emerald-50/60 px-3.5 py-2.5 font-bold text-emerald-950">
              <span className="text-xs uppercase">Total Shares</span>
              <span className="tabular-nums text-sm">
                {fmtMoney(ledger.totalShareAmount, sym)}
              </span>
            </div>
          </div>

          {/* Tablet / Desktop Share Status Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b bg-slate-50/90 text-[11px] uppercase tracking-wider text-slate-600">
                  <th className="px-3 py-2.5 text-left font-semibold">Month</th>
                  <th className="px-3 py-2.5 text-left font-semibold">
                    Date Received
                  </th>
                  <th className="px-3 py-2.5 text-right font-semibold">
                    Amount
                  </th>
                  <th className="px-3 py-2.5 text-right font-semibold">
                    Total
                  </th>
                  <th className="px-3 py-2.5 text-right font-semibold">
                    Balance
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70">
                {ledger.shareRows.map((row, idx) => {
                  const hasPayment = row.total > 0;
                  const altBg =
                    idx % 2 === 0 ? "bg-emerald-50/35" : "bg-amber-50/35";
                  return (
                    <tr
                      key={row.monthLabel}
                      className={`${altBg} transition-colors hover:bg-emerald-50/70`}
                    >
                      <td className="px-3 py-2 font-semibold text-slate-800 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5">
                          {hasPayment ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                          ) : (
                            <span className="h-2 w-2 rounded-full bg-slate-300 mx-0.5 shrink-0" />
                          )}
                          {row.monthLabel}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-slate-600 whitespace-nowrap">
                        {row.dateReceived ? formatDate(row.dateReceived) : "—"}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-slate-700">
                        {fmtNum(row.amount)}
                      </td>
                      <td
                        className={`px-3 py-2 text-right tabular-nums font-semibold ${
                          hasPayment ? "text-emerald-800" : "text-slate-400"
                        }`}
                      >
                        {fmtNum(row.total)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-slate-500">
                        {fmtNum(row.balance)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-emerald-200 bg-emerald-50/60 font-bold text-emerald-950">
                  <td colSpan={3} className="px-3 py-2.5 text-xs uppercase">
                    Total Shares
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-sm">
                    {fmtMoney(ledger.totalShareAmount, sym)}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-slate-500">
                    —
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        {/* PANEL 2 & 3: LOAN STATUS + ADMIN FEE */}
        <div
          className={`space-y-4 ${
            layoutMode === "split" ? "xl:col-span-8" : ""
          }`}
        >
          <div className="overflow-hidden rounded-2xl border border-orange-200/80 bg-card shadow-xs">
            {/* Warm Orange + Sky Blue Split Header */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-orange-200/80 bg-gradient-to-r from-orange-100/80 via-amber-50/70 to-sky-100/70 px-4 py-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-orange-500 text-white shadow-xs">
                  <HandCoins className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                    Loan Status &amp; Admin Fee Ledger
                  </h3>
                  <p className="text-[11px] text-slate-600">
                    Interest: {ledger.interestRatePct}% • Admin Fee:{" "}
                    {ledger.adminFeeRatePct}% (Deducted from loan) • Due:{" "}
                    {ledger.dueDateLabel}
                  </p>
                </div>
              </div>

              {/* Quick Filter Pills */}
              <div className="inline-flex rounded-lg border bg-white/80 p-0.5 text-[11px] print:hidden self-start sm:self-auto">
                {(
                  [
                    { id: "all", label: "All Rows" },
                    { id: "loans", label: "Loans" },
                    { id: "payments", label: "Payments" },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setLoanFilter(f.id)}
                    className={`rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                      loanFilter === f.id
                        ? "bg-orange-500 text-white shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Mobile & Compact Tablet Loan Ledger Cards (zero horizontal scroll) */}
            <div className="divide-y divide-slate-200/70 lg:hidden">
              {filteredLoanRows.length === 0 ? (
                <div className="py-10 px-4 text-center text-xs text-muted-foreground">
                  No matching loan or payment entries recorded yet.
                </div>
              ) : (
                filteredLoanRows.map((row) => (
                  <div
                    key={row.id}
                    className={`p-3.5 space-y-2.5 text-xs ${
                      row.isConsolidated
                        ? "bg-slate-50/80"
                        : row.highlightPrincipal
                        ? "bg-orange-50/35"
                        : "bg-card"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {row.isConsolidated ? (
                            <span className="inline-flex items-center rounded-md bg-slate-200/80 px-2 py-0.5 text-[11px] font-semibold text-slate-800">
                              Total Existing Loan
                            </span>
                          ) : row.highlightPrincipal ? (
                            <span className="inline-flex items-center rounded-md bg-orange-100/90 px-2 py-0.5 text-[11px] font-semibold text-orange-900">
                              {row.remarks}
                            </span>
                          ) : (
                            <span
                              className={`font-semibold ${
                                row.isFullPayment
                                  ? "text-amber-700"
                                  : row.payment > 0
                                  ? "text-emerald-700"
                                  : "text-slate-700"
                              }`}
                            >
                              {row.remarks ||
                                (row.payment > 0
                                  ? "Repayment"
                                  : "Monthly Interest")}
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 text-[11px] text-slate-500">
                          <span>{formatDate(row.date)}</span>
                          {row.dueDate && (
                            <span className="font-medium text-orange-700">
                              • Due {formatDate(row.dueDate)}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="text-right shrink-0 tabular-nums">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                          Balance
                        </div>
                        <div className="font-bold text-sm text-slate-900">
                          {fmtMoney(row.balance, sym)}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 rounded-lg bg-muted/45 p-2 text-[11px] tabular-nums">
                      <div>
                        <span className="text-slate-500 block">Principal</span>
                        <span className="font-semibold text-slate-800">
                          {fmtNum(row.principalAmount)}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">
                          Interest ({ledger.interestRatePct}%)
                        </span>
                        <span className="font-semibold text-slate-800">
                          {fmtNum(row.interest)}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Total</span>
                        <span className="font-semibold text-slate-900">
                          {fmtNum(row.total)}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Payment</span>
                        <span className="font-semibold text-emerald-700">
                          {fmtNum(row.payment)}
                        </span>
                      </div>
                    </div>

                    {row.adminFeeAmount ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-sky-200/70 bg-sky-50/50 px-2.5 py-1.5 text-[11px] text-sky-900 tabular-nums">
                        <span>
                          Admin Fee: <strong>{fmtMoney(row.adminFeeAmount, sym)}</strong>
                        </span>
                        <span className="text-sky-800/80 truncate">
                          {row.adminFeeRemarks || ""}
                        </span>
                      </div>
                    ) : null}
                  </div>
                ))
              )}
            </div>

            {/* Desktop Full 9-Column Loan Ledger Table */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-xs">
                <thead>
                  <tr className="border-b bg-slate-50/90 text-[11px] uppercase tracking-wider text-slate-600">
                    <th className="px-3 py-2.5 text-left font-semibold whitespace-nowrap">
                      Date
                    </th>
                    <th className="px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                      Principal
                    </th>
                    <th className="px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                      Interest ({ledger.interestRatePct}%)
                    </th>
                    <th className="px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                      Total
                    </th>
                    <th className="px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                      Payment
                    </th>
                    <th className="px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                      Balance
                    </th>
                    <th className="px-3 py-2.5 text-left font-semibold whitespace-nowrap border-r border-slate-200">
                      Remarks
                    </th>
                    <th className="bg-sky-50/70 px-3 py-2.5 text-right font-semibold text-sky-900 whitespace-nowrap">
                      Admin Fee
                    </th>
                    <th className="bg-sky-50/70 px-3 py-2.5 text-left font-semibold text-sky-900 whitespace-nowrap">
                      Fee Note
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-200/70">
                  {filteredLoanRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={9}
                        className="py-12 text-center text-xs text-muted-foreground"
                      >
                        No matching loan or payment entries recorded yet.
                      </td>
                    </tr>
                  ) : (
                    filteredLoanRows.map((row) => (
                      <tr
                        key={row.id}
                        className={`transition-colors hover:bg-slate-50/90 ${
                          row.isConsolidated ? "bg-slate-50/60" : ""
                        }`}
                      >
                        <td className="px-3 py-2.5 whitespace-nowrap text-slate-600">
                          <div>{formatDate(row.date)}</div>
                          {row.dueDate && (
                            <div className="text-[10px] font-medium text-orange-700">
                              Due {formatDate(row.dueDate)}
                            </div>
                          )}
                        </td>
                        <td
                          className={`px-3 py-2.5 text-right tabular-nums ${
                            row.highlightPrincipal
                              ? "bg-orange-50/90 font-semibold text-orange-950"
                              : "text-slate-700"
                          }`}
                        >
                          {fmtNum(row.principalAmount)}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-slate-600">
                          {fmtNum(row.interest)}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums font-medium text-slate-900">
                          {fmtNum(row.total)}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums font-semibold text-emerald-700">
                          {fmtNum(row.payment)}
                        </td>
                        <td
                          className={`px-3 py-2.5 text-right tabular-nums font-bold ${
                            row.highlightBalance
                              ? "bg-rose-50 text-rose-800"
                              : "text-slate-900"
                          }`}
                        >
                          {fmtNum(row.balance)}
                        </td>
                        <td className="px-3 py-2.5 border-r border-slate-200 max-w-[200px]">
                          {row.isConsolidated ? (
                            <span className="inline-flex items-center rounded-md bg-slate-200/80 px-2 py-0.5 text-[11px] font-semibold text-slate-800">
                              Total Existing Loan
                            </span>
                          ) : row.highlightPrincipal ? (
                            <span
                              className="inline-flex items-center rounded-md bg-orange-100/90 px-2 py-0.5 text-[11px] font-semibold text-orange-900 truncate max-w-full"
                              title={row.remarks}
                            >
                              {row.remarks}
                            </span>
                          ) : (
                            <span
                              className={`block truncate ${
                                row.isFullPayment
                                  ? "font-semibold text-amber-700"
                                  : "text-slate-600"
                              }`}
                              title={row.remarks}
                            >
                              {row.remarks}
                            </span>
                          )}
                        </td>
                        <td className="bg-sky-50/30 px-3 py-2.5 text-right tabular-nums font-medium text-sky-900">
                          {row.adminFeeAmount
                            ? fmtNum(row.adminFeeAmount)
                            : "—"}
                        </td>
                        <td className="bg-sky-50/30 px-3 py-2.5 whitespace-nowrap text-[11px] text-sky-800/80">
                          {row.adminFeeRemarks || ""}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Auditor's Monitoring Summary + Admin Fee Total */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="lg:col-span-9 overflow-hidden rounded-2xl border border-orange-200/90 bg-gradient-to-br from-orange-50/80 to-amber-50/50 shadow-xs">
              <div className="flex items-center justify-between border-b border-orange-200/70 px-4 py-2">
                <span className="text-[11px] font-bold italic tracking-wide text-orange-950">
                  For Auditor&apos;s Monitoring Purposes Only
                </span>
                <span className="text-[11px] text-orange-800/80">
                  Cumulative FY {settings.fiscalYear}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-5">
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Amount
                  </div>
                  <div className="mt-0.5 text-sm font-bold tabular-nums text-slate-900">
                    {fmtMoney(ledger.auditorAmount, sym)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Interest
                  </div>
                  <div className="mt-0.5 text-sm font-bold tabular-nums text-slate-800">
                    {fmtMoney(ledger.auditorInterest, sym)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-rose-700">
                    Total
                  </div>
                  <div className="mt-0.5 text-sm font-extrabold italic tabular-nums text-rose-700">
                    {fmtMoney(ledger.auditorTotal, sym)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700">
                    Payment
                  </div>
                  <div className="mt-0.5 text-sm font-bold tabular-nums text-emerald-700">
                    {fmtMoney(ledger.auditorPayment, sym)}
                  </div>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Balance
                  </div>
                  <div className="mt-0.5 text-sm font-extrabold tabular-nums text-slate-950">
                    {fmtMoney(ledger.auditorBalance, sym)}
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-3 flex flex-col justify-between rounded-2xl border border-sky-200/90 bg-gradient-to-br from-sky-100/80 to-sky-50/60 p-4 shadow-xs">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-sky-900">
                <span>Admin Fee Total</span>
                <Receipt className="h-4 w-4 text-sky-700" />
              </div>
              <div className="mt-2 text-2xl font-extrabold tabular-nums text-sky-950">
                {fmtMoney(ledger.totalAdminFee, sym)}
              </div>
              <div className="mt-1 text-[11px] text-sky-800/80">
                {ledger.adminFeeRatePct}% deducted per loan
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
