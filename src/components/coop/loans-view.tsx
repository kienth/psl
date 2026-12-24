"use client";

import React, { useMemo, useState } from "react";
import {
  Plus,
  Check,
  X,
  Pencil,
  Trash2,
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  Clock,
  HandCoins,
  CheckCircle2,
  Paperclip,
} from "lucide-react";
import { useCoop } from "@/context/coop-context";
import { LoanStatus, LoanTransaction, LoanTxType } from "@/types/coop";
import { formatCurrency, formatDate, todayISO } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import { MemberAvatar } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/empty-state";
import {
  ReceiptAttachment,
  ReceiptDialog,
} from "@/components/coop/receipt-dialog";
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
  const {
    data,
    memberSummaries,
    stats,
    addLoanTx,
    updateLoanTx,
    deleteLoanTx,
    updateLoanStatus,
  } = useCoop();
  const sym = data.settings.currencySymbol;
  const yearEnd = `${data.settings.fiscalYear}-12-31`;

  const [subTab, setSubTab] = useState<SubTab>("pending");
  const [memberFilter, setMemberFilter] = useState("all");

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<LoanTransaction | null>(null);
  const [viewingReceipt, setViewingReceipt] =
    useState<ReceiptAttachment | null>(null);

  const [memberId, setMemberId] = useState("");
  const [type, setType] = useState<LoanTxType>("loan");
  const [amount, setAmount] = useState("");
  const [status, setStatus] = useState<LoanStatus>("pending");
  const [date, setDate] = useState(todayISO());
  const [dueDate, setDueDate] = useState(yearEnd);
  const [purpose, setPurpose] = useState("");
  const [error, setError] = useState("");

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

  const openCreate = (defaultType: LoanTxType) => {
    setEditing(null);
    setMemberId(data.members[0]?.id ?? "");
    setType(defaultType);
    setAmount("");
    setStatus(defaultType === "loan" ? "pending" : "paid");
    setDate(todayISO());
    setDueDate(yearEnd);
    setPurpose("");
    setError("");
    setDialogOpen(true);
  };

  const openEdit = (tx: LoanTransaction) => {
    setEditing(tx);
    setMemberId(tx.memberId);
    setType(tx.type);
    setAmount(String(tx.amount));
    setStatus(tx.status);
    setDate(tx.date);
    setDueDate(tx.dueDate || yearEnd);
    setPurpose(tx.purpose);
    setError("");
    setDialogOpen(true);
  };

  const selectedSummary = memberMap.get(memberId);

  const availableLoanableForForm = useMemo(() => {
    if (!selectedSummary) return 0;
    let base = selectedSummary.remainingLoanable;
    if (
      editing &&
      editing.memberId === memberId &&
      editing.type === "loan" &&
      (editing.status === "approved" || editing.status === "pending")
    ) {
      base += editing.amount;
    }
    return Math.max(0, base);
  }, [selectedSummary, editing, memberId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const numAmount = Number(amount);
    if (!memberId) {
      setError("Please select a member.");
      return;
    }
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      setError("Amount must be greater than 0.");
      return;
    }

    if (type === "loan" && status !== "rejected") {
      if (numAmount > availableLoanableForForm) {
        setError(
          `Exceeds member's remaining loanable cap (${formatCurrency(
            availableLoanableForForm,
            sym
          )}). Max loan is capped at ${Math.round(
            data.settings.maxLoanMultiplier * 100
          )}% of their share capital.`
        );
        return;
      }
    }

    if (editing) {
      updateLoanTx({
        ...editing,
        memberId,
        type,
        amount: numAmount,
        status: type === "repayment" ? "paid" : status,
        date,
        dueDate: type === "loan" ? dueDate : undefined,
        purpose: purpose.trim(),
      });
    } else {
      addLoanTx({
        memberId,
        type,
        amount: numAmount,
        status: type === "repayment" ? "paid" : status,
        date,
        dueDate: type === "loan" ? dueDate : undefined,
        purpose: purpose.trim(),
      });
    }
    setDialogOpen(false);
  };

  const handleDelete = (tx: LoanTransaction) => {
    if (window.confirm("Delete this loan/repayment record?")) {
      deleteLoanTx(tx.id);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Loans &amp; Approvals</h1>
          <p className="text-sm text-muted-foreground">
            Max loan per member is capped at{" "}
            <span className="font-semibold text-foreground">
              {Math.round(data.settings.maxLoanMultiplier * 100)}% of share capital
            </span>{" "}
            due by year-end ({yearEnd}).
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => openCreate("repayment")}
            disabled={data.members.length === 0}
            className="flex-1 sm:flex-none"
          >
            <ArrowDownLeft className="h-4 w-4 text-emerald-600" /> Repayment
          </Button>
          <Button
            onClick={() => openCreate("loan")}
            disabled={data.members.length === 0}
            className="flex-1 sm:flex-none"
          >
            <Plus className="h-4 w-4" /> Request Loan
          </Button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card
          className={`animate-card-enter hover:-translate-y-0.5 hover:shadow-md ${
            stats.pendingLoansCount > 0 ? "border-amber-200 bg-amber-50/30" : ""
          }`}
          style={{ animationDelay: "40ms" }}
        >
          <div className="p-5 flex items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Pending Approval
              </div>
              <div className="text-2xl font-bold tracking-tight text-amber-700">
                {formatCurrency(stats.pendingLoansAmount, sym)}
              </div>
              <div className="text-xs text-muted-foreground">
                {stats.pendingLoansCount} request
                {stats.pendingLoansCount === 1 ? "" : "s"} awaiting review
              </div>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100/80 text-amber-700">
              <Clock className="h-5 w-5" />
            </div>
          </div>
        </Card>

        <Card
          className="animate-card-enter hover:-translate-y-0.5 hover:shadow-md"
          style={{ animationDelay: "90ms" }}
        >
          <div className="p-5 flex items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Active Unpaid Loans
              </div>
              <div className="text-2xl font-bold tracking-tight text-foreground">
                {formatCurrency(stats.activeLoansOutstanding, sym)}
              </div>
              <div className="text-xs text-muted-foreground">
                of {formatCurrency(stats.totalLoansDisbursed, sym)} disbursed
              </div>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <HandCoins className="h-5 w-5" />
            </div>
          </div>
        </Card>

        <Card
          className="animate-card-enter hover:-translate-y-0.5 hover:shadow-md"
          style={{ animationDelay: "140ms" }}
        >
          <div className="p-5 flex items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Repayments Collected
              </div>
              <div className="text-2xl font-bold tracking-tight text-emerald-700">
                {formatCurrency(stats.totalRepayments, sym)}
              </div>
              <div className="text-xs text-muted-foreground">
                Total paid back to co-op
              </div>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </div>
        </Card>
      </div>

      {/* Tabs + Member Filter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5 rounded-lg border bg-card p-1">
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
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                subTab === tab.id
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground"
              }`}
            >
              {tab.label}
              {"count" in tab && tab.count > 0 && (
                <span
                  className={`rounded-full px-1.5 py-0.2 text-[11px] font-semibold ${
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
                {m.name} ({m.memberCode})
              </option>
            ))}
          </Select>
        </div>
      </div>

      {/* Records List */}
      <Card className="animate-card-enter overflow-hidden">
        <div className="p-0 sm:p-5">
          {filtered.length === 0 ? (
            <EmptyState
              icon={subTab === "pending" ? CheckCircle2 : HandCoins}
              title={
                subTab === "pending"
                  ? "All caught up!"
                  : "No matching loan records"
              }
              description={
                subTab === "pending"
                  ? "There are no pending loan requests or repayments awaiting review."
                  : "Try switching tabs or selecting a different member filter."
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
                ) : (
                  <Button
                    size="sm"
                    onClick={() => openCreate("loan")}
                    disabled={data.members.length === 0}
                  >
                    <Plus className="h-4 w-4" /> Request Loan
                  </Button>
                )
              }
            />
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Member</TableHead>
                      <TableHead>Type / Status</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead>Purpose / Notes</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map((tx) => {
                      const summary = memberMap.get(tx.memberId);
                      return (
                        <TableRow key={tx.id}>
                          <TableCell className="whitespace-nowrap text-muted-foreground">
                            <div>{formatDate(tx.date)}</div>
                            {tx.dueDate && tx.type === "loan" && (
                              <div className="text-[11px]">
                                Due {formatDate(tx.dueDate)}
                              </div>
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2.5">
                              <MemberAvatar
                                name={summary?.member.name ?? "Unknown"}
                                size="sm"
                              />
                              <div>
                                <div className="font-medium">
                                  {summary?.member.name ?? "Unknown"}
                                </div>
                                <div className="text-xs text-muted-foreground">
                                  Cap: {formatCurrency(summary?.maxLoanLimit ?? 0, sym)}
                                </div>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1.5">
                              {tx.type === "loan" ? (
                                <ArrowUpRight className="h-3.5 w-3.5 text-amber-600" />
                              ) : (
                                <ArrowDownLeft className="h-3.5 w-3.5 text-emerald-600" />
                              )}
                              {statusBadge(tx.status, tx.type)}
                            </div>
                          </TableCell>
                          <TableCell
                            className={`text-right font-semibold ${
                              tx.type === "repayment"
                                ? "text-emerald-700"
                                : "text-foreground"
                            }`}
                          >
                            {tx.type === "repayment" ? "+" : ""}
                            {formatCurrency(tx.amount, sym)}
                          </TableCell>
                          <TableCell className="max-w-[220px] truncate text-muted-foreground">
                            {tx.purpose || "—"}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="inline-flex items-center gap-1">
                              {tx.attachmentUrl && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setViewingReceipt({
                                      url: tx.attachmentUrl!,
                                      name: tx.attachmentName || "Loan Receipt",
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
                                    onClick={() =>
                                      updateLoanStatus(
                                        tx.id,
                                        tx.type === "repayment"
                                          ? "paid"
                                          : "approved"
                                      )
                                    }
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
                              <Button
                                size="icon"
                                variant="ghost"
                                onClick={() => openEdit(tx)}
                                aria-label="Edit"
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                onClick={() => handleDelete(tx)}
                                aria-label="Delete"
                                className="text-rose-600 hover:bg-rose-50"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile Cards */}
              <div className="divide-y md:hidden">
                {filtered.map((tx) => {
                  const summary = memberMap.get(tx.memberId);
                  const isRepayment = tx.type === "repayment";
                  return (
                    <div key={tx.id} className="p-4 space-y-2.5">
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

                      <div className="flex flex-wrap items-center gap-2">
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

                      <div className="flex items-center justify-between gap-2 pt-1">
                        {tx.status === "pending" ? (
                          <div className="flex items-center gap-2 flex-1">
                            <Button
                              size="sm"
                              variant="success"
                              onClick={() =>
                                updateLoanStatus(
                                  tx.id,
                                  isRepayment ? "paid" : "approved"
                                )
                              }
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
                          <span className="text-xs text-muted-foreground tabular-nums">
                            Share Cap:{" "}
                            {formatCurrency(summary?.maxLoanLimit ?? 0, sym)}
                          </span>
                        )}
                        <div className="flex items-center gap-1 shrink-0">
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => openEdit(tx)}
                            aria-label="Edit"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => handleDelete(tx)}
                            className="text-rose-600"
                            aria-label="Delete"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </Card>

      {/* Add / Edit Loan or Repayment Dialog */}
      <Dialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title={
          editing
            ? "Edit Loan Record"
            : type === "loan"
            ? "New Loan Request"
            : "Record Loan Repayment"
        }
        description={
          type === "loan"
            ? "Loan requests are validated against the member's share capital limit."
            : "Repayments reduce the member's active loan balance."
        }
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="flex items-start gap-2 rounded-md border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="ln-type">Entry Type</Label>
              <Select
                id="ln-type"
                value={type}
                onChange={(e) => {
                  const next = e.target.value as LoanTxType;
                  setType(next);
                  setStatus(next === "repayment" ? "paid" : "pending");
                }}
              >
                <option value="loan">Loan Request (Out)</option>
                <option value="repayment">Repayment (In)</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ln-member">Member</Label>
              <Select
                id="ln-member"
                value={memberId}
                onChange={(e) => setMemberId(e.target.value)}
                required
              >
                {data.members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.memberCode})
                  </option>
                ))}
              </Select>
            </div>
          </div>

          {selectedSummary && (
            <div className="rounded-lg border bg-muted/40 p-3 text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Share Capital Cap:</span>
                <span className="font-semibold">
                  {formatCurrency(selectedSummary.maxLoanLimit, sym)} (
                  {selectedSummary.totalShares} shares)
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Active Loan Balance:</span>
                <span className="font-semibold">
                  {formatCurrency(selectedSummary.activeLoanBalance, sym)}
                </span>
              </div>
              {type === "loan" && (
                <div className="flex justify-between border-t pt-1 mt-1">
                  <span className="text-muted-foreground font-medium">
                    Remaining Loanable:
                  </span>
                  <span className="font-bold text-primary">
                    {formatCurrency(availableLoanableForForm, sym)}
                  </span>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="ln-amount">Amount ({sym})</Label>
                {type === "repayment" &&
                  selectedSummary &&
                  selectedSummary.activeLoanBalance > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setAmount(String(selectedSummary.activeLoanBalance))
                      }
                      className="text-xs font-medium text-primary hover:underline cursor-pointer"
                    >
                      Pay full balance
                    </button>
                  )}
                {type === "loan" && availableLoanableForForm > 0 && (
                  <button
                    type="button"
                    onClick={() => setAmount(String(availableLoanableForForm))}
                    className="text-xs font-medium text-primary hover:underline cursor-pointer"
                  >
                    Use max
                  </button>
                )}
              </div>
              <Input
                id="ln-amount"
                type="number"
                min={1}
                step="any"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                required
              />
            </div>

            {type === "loan" ? (
              <div className="space-y-1.5">
                <Label htmlFor="ln-status">Approval Status</Label>
                <Select
                  id="ln-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as LoanStatus)}
                >
                  <option value="pending">Pending Approval</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                  <option value="paid">Paid</option>
                </Select>
              </div>
            ) : (
              <div className="space-y-1.5">
                <Label htmlFor="ln-date-repay">Payment Date</Label>
                <Input
                  id="ln-date-repay"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </div>
            )}
          </div>

          {type === "loan" && (
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="ln-date">Request Date</Label>
                <Input
                  id="ln-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ln-due">Due Date (Year-End)</Label>
                <Input
                  id="ln-due"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="ln-purpose">
              {type === "loan" ? "Loan Purpose" : "Repayment Notes"}
            </Label>
            <Textarea
              id="ln-purpose"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder={
                type === "loan"
                  ? "e.g., Medical expense, tuition, business capital"
                  : "e.g., Partial payment via GCash / Cash OR #204"
              }
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">
              {editing
                ? "Save Changes"
                : type === "loan"
                ? "Submit Loan Request"
                : "Record Repayment"}
            </Button>
          </div>
        </form>
      </Dialog>

      <ReceiptDialog
        attachment={viewingReceipt}
        onClose={() => setViewingReceipt(null)}
      />
    </div>
  );
}
