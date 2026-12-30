"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  X,
  ArrowDownLeft,
  ArrowUpRight,
  Clock,
  HandCoins,
  CheckCircle2,
  Paperclip,
  Eye,
} from "lucide-react";
import { useCoop } from "@/context/coop-context";
import { LoanStatus, LoanTransaction, LoanTxType } from "@/types/coop";
import { formatCurrency, formatDate } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { MemberAvatar } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/empty-state";
import {
  ReceiptAttachment,
  ReceiptDialog,
} from "@/components/coop/receipt-dialog";
import {
  ApproveLoanDialog,
  ApprovingLoanTarget,
} from "@/components/coop/approve-loan-dialog";
import { LoanDetailsDialog } from "@/components/coop/loan-details-dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type SubTab = "pending" | "all" | "loans" | "repayments";

function statusBadge(status: LoanStatus, type: LoanTxType) {
  if (type === "interest") {
    return <Badge variant="info">Interest</Badge>;
  }
  if (type === "repayment") {
    if (status === "pending") {
      return <Badge variant="warning">Repayment (Pending)</Badge>;
    }
    if (status === "rejected") {
      return <Badge variant="destructive">Repayment (Rejected)</Badge>;
    }
    return <Badge variant="info">Repayment</Badge>;
  }
  switch (status) {
    case "pending":
      return <Badge variant="warning">Pending</Badge>;
    case "approved":
      return <Badge variant="success">Approved</Badge>;
    case "rejected":
      return <Badge variant="destructive">Rejected</Badge>;
    case "paid":
      return <Badge variant="secondary">Paid</Badge>;
  }
}

export function LoansView() {
  const { data, memberSummaries, stats, updateLoanStatus } = useCoop();
  const sym = data.settings.currencySymbol;

  const [subTab, setSubTab] = useState<SubTab>("pending");
  const [memberFilter, setMemberFilter] = useState("all");
  const [viewingReceipt, setViewingReceipt] =
    useState<ReceiptAttachment | null>(null);
  const [approvingLoan, setApprovingLoan] =
    useState<ApprovingLoanTarget | null>(null);
  const [selectedLoan, setSelectedLoan] = useState<LoanTransaction | null>(
    null
  );
  const handledDeepLinkLoanRef = useRef<string | null>(null);

  // Support deep links like ?tab=loans&subtab=pending&member=mem_01&loanId=ln_123
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const st = params.get("subtab");
    const m = params.get("member");
    if (
      st === "pending" ||
      st === "all" ||
      st === "loans" ||
      st === "repayments"
    ) {
      setSubTab(st);
    }
    if (m) setMemberFilter(m);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || data.loans.length === 0) return;
    const params = new URLSearchParams(window.location.search);
    const targetLoanId = params.get("loanId");
    if (!targetLoanId || handledDeepLinkLoanRef.current === targetLoanId) return;
    const found = data.loans.find(
      (l) => l.id === targetLoanId && l.type === "loan"
    );
    if (found) {
      handledDeepLinkLoanRef.current = targetLoanId;
      setSelectedLoan(found);
    }
  }, [data.loans]);

  const memberMap = useMemo(
    () => new Map(memberSummaries.map((s) => [s.member.id, s])),
    [memberSummaries]
  );

  const pendingCount = useMemo(
    () => data.loans.filter((l) => l.status === "pending").length,
    [data.loans]
  );

  const filtered = useMemo(() => {
    return [...data.loans]
      .sort((a, b) => b.date.localeCompare(a.date))
      .filter((tx) => {
        if (tx.type === "interest") return false; // shown in the member ledger only
        if (memberFilter !== "all" && tx.memberId !== memberFilter) return false;
        if (subTab === "pending") {
          return tx.status === "pending";
        }
        if (subTab === "loans") return tx.type === "loan";
        if (subTab === "repayments") return tx.type === "repayment";
        return true;
      });
  }, [data.loans, memberFilter, subTab]);

  return (
    <div className="flex flex-1 flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-2xl font-bold tracking-tight">
          Loans &amp; Approvals
        </h1>
        <p className="text-sm text-muted-foreground">
          Review loan requests and repayments • Max loan capped at{" "}
          <span className="font-semibold text-foreground">
            {Math.round(data.settings.maxLoanMultiplier * 100)}% of share
            capital
          </span>
          .
        </p>
      </div>

      {/* Summary Strip (2-up compact on mobile, 3-up on sm+, tap-to-filter) */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <button
          type="button"
          onClick={() => setSubTab("pending")}
          style={{ animationDelay: "40ms" }}
          className={`group relative overflow-hidden rounded-2xl border text-left shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:scale-[0.99] cursor-pointer animate-card-enter focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
            stats.pendingLoansCount > 0
              ? "border-amber-200 bg-gradient-to-br from-amber-50/70 to-card hover:border-amber-300"
              : "border-border/80 bg-card hover:border-amber-200"
          }`}
        >
          <div
            className={`h-1 w-full bg-gradient-to-r ${
              stats.pendingLoansCount > 0
                ? "from-amber-400 to-orange-500"
                : "from-slate-200 to-slate-300"
            }`}
          />
          <div className="p-3.5 sm:p-5 flex items-start justify-between gap-2.5">
            <div className="space-y-1 min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Pending
              </div>
              <div className="font-display text-lg sm:text-2xl font-bold tracking-tight text-amber-700 tabular-nums truncate">
                {formatCurrency(stats.pendingLoansAmount, sym)}
              </div>
              <div className="text-[11px] text-muted-foreground truncate">
                {pendingCount} awaiting review
              </div>
            </div>
            <div className="flex h-8 w-8 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100/80 text-amber-700 ring-1 ring-amber-200/70 transition-transform group-hover:scale-105">
              <Clock className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setSubTab("loans")}
          style={{ animationDelay: "90ms" }}
          className="group relative overflow-hidden rounded-2xl border border-border/80 bg-card text-left shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md active:scale-[0.99] cursor-pointer animate-card-enter focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <div className="h-1 w-full bg-gradient-to-r from-slate-500 to-slate-700" />
          <div className="p-3.5 sm:p-5 flex items-start justify-between gap-2.5">
            <div className="space-y-1 min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Active Loans
              </div>
              <div className="font-display text-lg sm:text-2xl font-bold tracking-tight text-foreground tabular-nums truncate">
                {formatCurrency(stats.activeLoansOutstanding, sym)}
              </div>
              <div className="text-[11px] text-muted-foreground tabular-nums truncate">
                of {formatCurrency(stats.totalLoansDisbursed, sym)}
              </div>
            </div>
            <div className="flex h-8 w-8 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 ring-1 ring-slate-200/80 transition-transform group-hover:scale-105">
              <HandCoins className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setSubTab("repayments")}
          style={{ animationDelay: "140ms" }}
          className="group col-span-2 sm:col-span-1 relative overflow-hidden rounded-2xl border border-border/80 bg-card text-left shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-200 hover:shadow-md active:scale-[0.99] cursor-pointer animate-card-enter focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <div className="h-1 w-full bg-gradient-to-r from-emerald-500 to-teal-600" />
          <div className="p-3.5 sm:p-5 flex items-start justify-between gap-2.5">
            <div className="space-y-1 min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Repayments Collected
              </div>
              <div className="font-display text-xl sm:text-2xl font-bold tracking-tight text-emerald-700 tabular-nums truncate">
                {formatCurrency(stats.totalRepayments, sym)}
              </div>
              <div className="text-[11px] text-muted-foreground">
                Total paid back to co-op
              </div>
            </div>
            <div className="flex h-8 w-8 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100 transition-transform group-hover:scale-105">
              <CheckCircle2 className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
          </div>
        </button>
      </div>

      {/* Tabs + Member Filter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5 rounded-xl border bg-card p-1">
          {(
            [
              { id: "pending", label: "Pending", count: pendingCount },
              { id: "all", label: "All Records" },
              { id: "loans", label: "Loan Requests" },
              { id: "repayments", label: "Repayments" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                subTab === tab.id
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground"
              }`}
            >
              {tab.label}
              {"count" in tab && tab.count > 0 && (
                <span
                  className={`rounded-full px-1.5 py-0.2 text-[11px] font-semibold tabular-nums ${
                    subTab === tab.id
                      ? "bg-white/20 text-white"
                      : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="w-full sm:w-56">
          <Select
            value={memberFilter}
            onChange={(e) => setMemberFilter(e.target.value)}
          >
            <option value="all">All Members</option>
            {data.members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {/* Records List */}
      <Card className="flex flex-1 flex-col animate-card-enter overflow-hidden">
        <div className="flex flex-1 flex-col p-0 sm:p-5">
          {filtered.length === 0 ? (
            <EmptyState
              className="flex-1 min-h-[240px]"
              icon={subTab === "pending" ? CheckCircle2 : HandCoins}
              title={
                subTab === "pending"
                  ? "All caught up!"
                  : "No matching loan records"
              }
              description={
                subTab === "pending"
                  ? "There are no pending loan requests or repayments awaiting review."
                  : "Member loan requests and repayments submitted via the Member Portal will appear here."
              }
              action={
                subTab === "pending" ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setSubTab("all")}
                  >
                    View All Records
                  </Button>
                ) : memberFilter !== "all" || subTab !== "all" ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setSubTab("all");
                      setMemberFilter("all");
                    }}
                  >
                    Reset Filters
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <>
              {/* Wide Desktop Table (xl+: compact, no horizontal scroll) */}
              <div className="hidden xl:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead className="w-[24%]">Member</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead className="w-[20%]">Purpose / Notes</TableHead>
                      <TableHead className="text-right">Review</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map((tx) => {
                      const summary = memberMap.get(tx.memberId);
                      const isLoan = tx.type === "loan";
                      const hasReviewActions =
                        isLoan ||
                        Boolean(tx.attachmentUrl) ||
                        tx.status === "pending";
                      return (
                        <TableRow
                          key={tx.id}
                          onClick={isLoan ? () => setSelectedLoan(tx) : undefined}
                          className={
                            isLoan
                              ? "cursor-pointer hover:bg-primary/[0.05]"
                              : undefined
                          }
                        >
                          <TableCell className="whitespace-nowrap text-muted-foreground">
                            <div>{formatDate(tx.date)}</div>
                            {tx.dueDate && tx.type === "loan" && (
                              <div className="text-[11px] font-medium text-amber-700">
                                Due {formatDate(tx.dueDate)}
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="max-w-[220px]">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <MemberAvatar
                                name={summary?.member.name ?? "Unknown"}
                                size="sm"
                              />
                              <div className="min-w-0 flex-1">
                                <div
                                  className="truncate font-medium"
                                  title={summary?.member.name ?? "Unknown"}
                                >
                                  {summary?.member.name ?? "Unknown"}
                                </div>
                                <div className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                                  Cap:{" "}
                                  {formatCurrency(
                                    summary?.maxLoanLimit ?? 0,
                                    sym
                                  )}
                                </div>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                              {tx.type === "loan" ? (
                                <ArrowUpRight className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                              ) : (
                                <ArrowDownLeft className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                              )}
                              {statusBadge(tx.status, tx.type)}
                            </div>
                          </TableCell>
                          <TableCell
                            className={`text-right font-semibold whitespace-nowrap tabular-nums ${
                              tx.type === "repayment"
                                ? "text-emerald-700"
                                : "text-foreground"
                            }`}
                          >
                            {tx.type === "repayment" ? "+" : ""}
                            {formatCurrency(tx.amount, sym)}
                          </TableCell>
                          <TableCell
                            className="max-w-[190px] truncate text-muted-foreground"
                            title={tx.purpose || undefined}
                          >
                            {tx.purpose || "—"}
                          </TableCell>
                          <TableCell className="text-right whitespace-nowrap">
                            {hasReviewActions ? (
                              <div
                                className="inline-flex items-center gap-1"
                                onClick={(e) => e.stopPropagation()}
                              >
                                {isLoan && (
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => setSelectedLoan(tx)}
                                    className="h-7 px-2 text-xs text-primary hover:bg-primary/10"
                                    title="View loan details, interest, balance, and history"
                                  >
                                    <Eye className="h-3.5 w-3.5" /> Details
                                  </Button>
                                )}
                                {tx.attachmentUrl && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setViewingReceipt({
                                        url: tx.attachmentUrl!,
                                        name:
                                          tx.attachmentName || "Loan Receipt",
                                      })
                                    }
                                    className="inline-flex h-7 items-center gap-1 rounded-md border px-2 text-xs font-medium text-teal-700 hover:bg-teal-50 cursor-pointer"
                                  >
                                    <Paperclip className="h-3 w-3" /> Receipt
                                  </button>
                                )}
                                {tx.status === "pending" && (
                                  <>
                                    <Button
                                      size="sm"
                                      variant="success"
                                      onClick={() => {
                                        if (tx.type === "repayment") {
                                          updateLoanStatus(tx.id, "paid");
                                        } else {
                                          setApprovingLoan({
                                            loan: tx,
                                            memberName:
                                              summary?.member.name ??
                                              "Unknown Member",
                                          });
                                        }
                                      }}
                                      className="h-7 px-2 text-xs"
                                    >
                                      <Check className="h-3.5 w-3.5" />{" "}
                                      {tx.type === "repayment"
                                        ? "Confirm"
                                        : "Approve"}
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() =>
                                        updateLoanStatus(tx.id, "rejected")
                                      }
                                      className="h-7 px-2 text-xs text-rose-700 hover:bg-rose-50"
                                    >
                                      <X className="h-3.5 w-3.5" /> Reject
                                    </Button>
                                  </>
                                )}
                              </div>
                            ) : (
                              <span className="text-xs text-muted-foreground">
                                —
                              </span>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile, Tablet & Compact Laptop Cards (< xl) */}
              <div className="grid grid-cols-1 gap-3 p-3 sm:p-0 md:grid-cols-2 xl:hidden">
                {filtered.map((tx) => {
                  const summary = memberMap.get(tx.memberId);
                  const isRepayment = tx.type === "repayment";
                  const isLoan = tx.type === "loan";
                  return (
                    <div
                      key={tx.id}
                      onClick={isLoan ? () => setSelectedLoan(tx) : undefined}
                      className={`rounded-xl border border-border/80 bg-card/80 p-3.5 sm:p-4 space-y-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors hover:bg-card ${
                        tx.status === "pending"
                          ? "border-l-[3px] border-l-amber-400"
                          : tx.status === "rejected"
                          ? "border-l-[3px] border-l-rose-400"
                          : ""
                      } ${
                        isLoan
                          ? "cursor-pointer hover:border-primary/40"
                          : ""
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <MemberAvatar
                            name={summary?.member.name ?? "Unknown"}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <div className="truncate font-semibold text-sm">
                              {summary?.member.name ?? "Unknown"}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {formatDate(tx.date)}
                              {tx.dueDate && tx.type === "loan"
                                ? ` • Due ${formatDate(tx.dueDate)}`
                                : ""}
                            </div>
                          </div>
                        </div>
                        <div className="text-right shrink-0 tabular-nums">
                          <div
                            className={`font-bold text-sm ${
                              isRepayment
                                ? "text-emerald-700"
                                : "text-foreground"
                            }`}
                          >
                            {isRepayment ? "+" : ""}
                            {formatCurrency(tx.amount, sym)}
                          </div>
                          <div className="mt-1">
                            {statusBadge(tx.status, tx.type)}
                          </div>
                        </div>
                      </div>

                      <div
                        className="flex flex-wrap items-center gap-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {isLoan && (
                          <button
                            type="button"
                            onClick={() => setSelectedLoan(tx)}
                            className="inline-flex items-center gap-1 rounded-full border border-primary/25 bg-primary/10 px-2.5 py-0.5 text-[11px] font-medium text-primary hover:bg-primary/15 cursor-pointer"
                          >
                            <Eye className="h-3 w-3" /> View Details
                          </button>
                        )}
                        {tx.attachmentUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              setViewingReceipt({
                                url: tx.attachmentUrl!,
                                name: tx.attachmentName || "Loan Receipt",
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-[11px] font-medium text-teal-700 hover:bg-teal-100 cursor-pointer"
                          >
                            <Paperclip className="h-3 w-3" /> View Receipt
                          </button>
                        )}
                        {tx.purpose && (
                          <p className="text-xs text-muted-foreground">
                            {tx.purpose}
                          </p>
                        )}
                      </div>

                      {tx.status === "pending" ? (
                        <div
                          className="flex items-center gap-2 pt-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Button
                            size="sm"
                            variant="success"
                            onClick={() => {
                              if (isRepayment) {
                                updateLoanStatus(tx.id, "paid");
                              } else {
                                setApprovingLoan({
                                  loan: tx,
                                  memberName:
                                    summary?.member.name ?? "Unknown Member",
                                });
                              }
                            }}
                            className="flex-1 h-8 text-xs"
                          >
                            <Check className="h-3.5 w-3.5" />{" "}
                            {isRepayment ? "Confirm" : "Approve"}
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => updateLoanStatus(tx.id, "rejected")}
                            className="flex-1 h-8 text-xs text-rose-700 hover:bg-rose-50"
                          >
                            <X className="h-3.5 w-3.5" /> Reject
                          </Button>
                        </div>
                      ) : (
                        <div className="text-xs text-muted-foreground tabular-nums">
                          Share Cap:{" "}
                          {formatCurrency(summary?.maxLoanLimit ?? 0, sym)}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </Card>

      <ReceiptDialog
        attachment={viewingReceipt}
        onClose={() => setViewingReceipt(null)}
      />

      <ApproveLoanDialog
        target={approvingLoan}
        currencySymbol={sym}
        fiscalYear={data.settings.fiscalYear}
        onClose={() => setApprovingLoan(null)}
        onConfirm={(loanId, dueDate) =>
          updateLoanStatus(loanId, "approved", dueDate)
        }
      />

      <LoanDetailsDialog
        loan={selectedLoan}
        summary={
          selectedLoan ? memberMap.get(selectedLoan.memberId) ?? null : null
        }
        memberShares={
          selectedLoan
            ? data.shares.filter((s) => s.memberId === selectedLoan.memberId)
            : []
        }
        memberLoans={
          selectedLoan
            ? data.loans.filter((l) => l.memberId === selectedLoan.memberId)
            : []
        }
        settings={data.settings}
        onClose={() => setSelectedLoan(null)}
        onViewReceipt={(att) => setViewingReceipt(att)}
        onApproveLoan={(loan) => {
          const summary = memberMap.get(loan.memberId);
          setApprovingLoan({
            loan,
            memberName: summary?.member.name ?? "Unknown Member",
          });
        }}
        onRejectLoan={(loanId) => updateLoanStatus(loanId, "rejected")}
      />
    </div>
  );
}
