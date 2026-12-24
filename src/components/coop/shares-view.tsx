"use client";

import React, { useMemo, useState } from "react";
import {
  Plus,
  ArrowDownLeft,
  ArrowUpRight,
  Pencil,
  Trash2,
  AlertCircle,
  Coins,
  Check,
  X,
  Paperclip,
} from "lucide-react";
import { useCoop } from "@/context/coop-context";
import { ShareTransaction, ShareTxType } from "@/types/coop";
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

export function SharesView() {
  const {
    data,
    memberSummaries,
    stats,
    addShareTx,
    updateShareTx,
    deleteShareTx,
    updateShareStatus,
  } = useCoop();
  const sym = data.settings.currencySymbol;
  const shareValue = data.settings.shareValue;

  const [memberFilter, setMemberFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState<"all" | ShareTxType>("all");

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<ShareTransaction | null>(null);
  const [viewingReceipt, setViewingReceipt] =
    useState<ReceiptAttachment | null>(null);

  const [memberId, setMemberId] = useState("");
  const [type, setType] = useState<ShareTxType>("in");
  const [shares, setShares] = useState("1");
  const [date, setDate] = useState(todayISO());
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");

  const memberMap = useMemo(
    () => new Map(memberSummaries.map((s) => [s.member.id, s])),
    [memberSummaries]
  );

  const filtered = useMemo(() => {
    return [...data.shares]
      .sort((a, b) => b.date.localeCompare(a.date))
      .filter((tx) => {
        if (memberFilter !== "all" && tx.memberId !== memberFilter) return false;
        if (typeFilter !== "all" && tx.type !== typeFilter) return false;
        return true;
      });
  }, [data.shares, memberFilter, typeFilter]);

  const totalIn = useMemo(
    () =>
      data.shares
        .filter((s) => s.type === "in")
        .reduce((acc, s) => acc + s.shares, 0),
    [data.shares]
  );
  const totalOut = useMemo(
    () =>
      data.shares
        .filter((s) => s.type === "out")
        .reduce((acc, s) => acc + s.shares, 0),
    [data.shares]
  );

  const openCreate = (defaultType: ShareTxType = "in") => {
    setEditing(null);
    setMemberId(data.members[0]?.id ?? "");
    setType(defaultType);
    setShares("1");
    setDate(todayISO());
    setNotes("");
    setError("");
    setDialogOpen(true);
  };

  const openEdit = (tx: ShareTransaction) => {
    setEditing(tx);
    setMemberId(tx.memberId);
    setType(tx.type);
    setShares(String(tx.shares));
    setDate(tx.date);
    setNotes(tx.notes);
    setError("");
    setDialogOpen(true);
  };

  const selectedSummary = memberMap.get(memberId);
  const parsedShares = Math.max(0, Math.floor(Number(shares) || 0));
  const computedAmount = parsedShares * shareValue;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!memberId) {
      setError("Please select a member.");
      return;
    }
    if (parsedShares <= 0) {
      setError("Number of shares must be at least 1.");
      return;
    }

    // Validate withdrawal doesn't drop member below 0 shares or below active loan coverage
    if (type === "out" && selectedSummary) {
      const priorAdjustment =
        editing && editing.memberId === memberId
          ? editing.type === "out"
            ? editing.shares
            : -editing.shares
          : 0;
      const availableShares = selectedSummary.totalShares + priorAdjustment;
      if (parsedShares > availableShares) {
        setError(
          `Member only has ${availableShares} share(s) available to withdraw.`
        );
        return;
      }
      const remainingCapital = (availableShares - parsedShares) * shareValue;
      const minRequiredCapital =
        selectedSummary.activeLoanBalance / data.settings.maxLoanMultiplier;
      if (remainingCapital < minRequiredCapital) {
        setError(
          `Cannot withdraw: member has ${formatCurrency(
            selectedSummary.activeLoanBalance,
            sym
          )} in active loans that require share collateral.`
        );
        return;
      }
    }

    if (editing) {
      updateShareTx({
        ...editing,
        memberId,
        type,
        shares: parsedShares,
        unitValue: shareValue,
        date,
        notes: notes.trim(),
      });
    } else {
      addShareTx({
        memberId,
        type,
        shares: parsedShares,
        unitValue: shareValue,
        date,
        notes: notes.trim(),
      });
    }
    setDialogOpen(false);
  };

  const handleDelete = (tx: ShareTransaction) => {
    if (window.confirm("Delete this share transaction?")) {
      deleteShareTx(tx.id);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Shares Ledger</h1>
          <p className="text-sm text-muted-foreground">
            Fixed unit value:{" "}
            <span className="font-semibold text-foreground">
              {formatCurrency(shareValue, sym)} / share
            </span>
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => openCreate("out")}
            disabled={data.members.length === 0}
            className="flex-1 sm:flex-none"
          >
            <ArrowUpRight className="h-4 w-4 text-rose-600" /> Withdraw
          </Button>
          <Button
            onClick={() => openCreate("in")}
            disabled={data.members.length === 0}
            className="flex-1 sm:flex-none"
          >
            <Plus className="h-4 w-4" /> Add Shares
          </Button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card
          className="animate-card-enter hover:-translate-y-0.5 hover:shadow-md"
          style={{ animationDelay: "40ms" }}
        >
          <div className="p-5 flex items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Total Shares In
              </div>
              <div className="text-2xl font-bold tracking-tight text-emerald-700">
                +{totalIn.toLocaleString()}{" "}
                <span className="text-base font-semibold">shares</span>
              </div>
              <div className="text-xs text-muted-foreground">
                {formatCurrency(totalIn * shareValue, sym)} deposited
              </div>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <ArrowDownLeft className="h-5 w-5" />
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
                Total Shares Out
              </div>
              <div className="text-2xl font-bold tracking-tight text-rose-600">
                -{totalOut.toLocaleString()}{" "}
                <span className="text-base font-semibold">shares</span>
              </div>
              <div className="text-xs text-muted-foreground">
                {formatCurrency(totalOut * shareValue, sym)} withdrawn
              </div>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <ArrowUpRight className="h-5 w-5" />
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
                Net Share Capital
              </div>
              <div className="text-2xl font-bold tracking-tight text-foreground">
                {formatCurrency(stats.totalShareCapital, sym)}
              </div>
              <div className="text-xs text-muted-foreground">
                {stats.totalShares.toLocaleString()} active shares
              </div>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <Coins className="h-5 w-5" />
            </div>
          </div>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="flex-1">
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
        <div className="w-full sm:w-48">
          <Select
            value={typeFilter}
            onChange={(e) =>
              setTypeFilter(e.target.value as "all" | ShareTxType)
            }
          >
            <option value="all">All Types</option>
            <option value="in">Deposits (In)</option>
            <option value="out">Withdrawals (Out)</option>
          </Select>
        </div>
      </div>

      {/* Transactions */}
      <Card className="animate-card-enter overflow-hidden">
        <div className="p-0 sm:p-5">
          {filtered.length === 0 ? (
            <EmptyState
              icon={Coins}
              title="No share transactions found"
              description={
                memberFilter !== "all" || typeFilter !== "all"
                  ? "No transactions match your current filters."
                  : "Record a member's share deposit to start building cooperative share capital."
              }
              action={
                memberFilter !== "all" || typeFilter !== "all" ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setMemberFilter("all");
                      setTypeFilter("all");
                    }}
                  >
                    Clear Filters
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    onClick={() => openCreate("in")}
                    disabled={data.members.length === 0}
                  >
                    <Plus className="h-4 w-4" /> Add Shares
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
                      <TableHead>Type</TableHead>
                      <TableHead className="text-right">Shares</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead>Notes</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map((tx) => {
                      const summary = memberMap.get(tx.memberId);
                      const amount = tx.shares * shareValue;
                      return (
                        <TableRow key={tx.id}>
                          <TableCell className="whitespace-nowrap text-muted-foreground">
                            {formatDate(tx.date)}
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
                                  {summary?.member.memberCode}
                                </div>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {tx.type === "in" ? (
                                <Badge variant="success" className="gap-1">
                                  <ArrowDownLeft className="h-3 w-3" /> Deposit
                                </Badge>
                              ) : (
                                <Badge variant="destructive" className="gap-1">
                                  <ArrowUpRight className="h-3 w-3" /> Withdrawal
                                </Badge>
                              )}
                              {tx.status === "pending" && (
                                <Badge variant="warning">Pending</Badge>
                              )}
                              {tx.status === "rejected" && (
                                <Badge variant="destructive">Rejected</Badge>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-right font-medium">
                            {tx.type === "in" ? "+" : "-"}
                            {tx.shares}
                          </TableCell>
                          <TableCell
                            className={`text-right font-semibold ${
                              tx.type === "in"
                                ? "text-emerald-700"
                                : "text-rose-700"
                            }`}
                          >
                            {tx.type === "in" ? "+" : "-"}
                            {formatCurrency(amount, sym)}
                          </TableCell>
                          <TableCell className="max-w-[220px] truncate text-muted-foreground">
                            {tx.notes || "—"}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="inline-flex items-center gap-1">
                              {tx.attachmentUrl && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setViewingReceipt({
                                      url: tx.attachmentUrl!,
                                      name: tx.attachmentName || "Share Receipt",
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
                                      updateShareStatus(tx.id, "approved")
                                    }
                                    className="h-7 px-2 text-xs"
                                  >
                                    <Check className="h-3.5 w-3.5" />
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() =>
                                      updateShareStatus(tx.id, "rejected")
                                    }
                                    className="h-7 px-2 text-xs text-rose-700"
                                  >
                                    <X className="h-3.5 w-3.5" />
                                  </Button>
                                </>
                              )}
                              <Button
                                size="icon"
                                variant="ghost"
                                onClick={() => openEdit(tx)}
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                onClick={() => handleDelete(tx)}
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
                  const amount = tx.shares * shareValue;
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
                              {formatDate(tx.date)} •{" "}
                              <span className="font-mono">
                                {summary?.member.memberCode}
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="text-right shrink-0 tabular-nums">
                          <div
                            className={`font-bold text-sm ${
                              tx.type === "in"
                                ? "text-emerald-700"
                                : "text-rose-700"
                            }`}
                          >
                            {tx.type === "in" ? "+" : "-"}
                            {formatCurrency(amount, sym)}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {tx.type === "in" ? "+" : "-"}
                            {tx.shares} share(s)
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge
                          variant={tx.type === "in" ? "success" : "destructive"}
                        >
                          {tx.type === "in" ? "Deposit" : "Withdrawal"}
                        </Badge>
                        {tx.status === "pending" && (
                          <Badge variant="warning">Pending</Badge>
                        )}
                        {tx.status === "rejected" && (
                          <Badge variant="destructive">Rejected</Badge>
                        )}
                        {tx.attachmentUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              setViewingReceipt({
                                url: tx.attachmentUrl!,
                                name: tx.attachmentName || "Share Receipt",
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2 py-0.5 text-[11px] font-medium text-teal-700 hover:bg-teal-100 cursor-pointer"
                          >
                            <Paperclip className="h-3 w-3" /> Receipt
                          </button>
                        )}
                      </div>

                      {tx.notes && (
                        <p className="text-xs text-muted-foreground">
                          {tx.notes}
                        </p>
                      )}

                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        {tx.status === "pending" ? (
                          <div className="flex items-center gap-2 flex-1">
                            <Button
                              size="sm"
                              variant="success"
                              onClick={() =>
                                updateShareStatus(tx.id, "approved")
                              }
                              className="flex-1 h-8 text-xs"
                            >
                              <Check className="h-3.5 w-3.5" /> Confirm
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                updateShareStatus(tx.id, "rejected")
                              }
                              className="flex-1 h-8 text-xs text-rose-700 hover:bg-rose-50"
                            >
                              <X className="h-3.5 w-3.5" /> Reject
                            </Button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-muted-foreground">
                            1 share = {formatCurrency(shareValue, sym)}
                          </span>
                        )}
                        <div className="flex items-center gap-1 shrink-0">
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => openEdit(tx)}
                            aria-label="Edit transaction"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => handleDelete(tx)}
                            className="text-rose-600"
                            aria-label="Delete transaction"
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

      {/* Add / Edit Share Dialog */}
      <Dialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title={editing ? "Edit Share Transaction" : "Record Share Transaction"}
        description={`1 share = ${formatCurrency(shareValue, sym)}`}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="flex items-start gap-2 rounded-md border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="sh-member">Member</Label>
            <Select
              id="sh-member"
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
            {selectedSummary && (
              <p className="text-xs text-muted-foreground">
                Current: {selectedSummary.totalShares} shares (
                {formatCurrency(selectedSummary.shareCapital, sym)}) • Active
                Loans: {formatCurrency(selectedSummary.activeLoanBalance, sym)}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="sh-type">Transaction Type</Label>
              <Select
                id="sh-type"
                value={type}
                onChange={(e) => setType(e.target.value as ShareTxType)}
              >
                <option value="in">Deposit (Add Shares)</option>
                <option value="out">Withdrawal (Deduct)</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sh-count">Number of Shares</Label>
              <Input
                id="sh-count"
                type="number"
                min={1}
                step={1}
                value={shares}
                onChange={(e) => setShares(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="rounded-lg border bg-muted/40 p-3 flex items-center justify-between">
            <span className="text-xs text-muted-foreground">
              Total Equivalent ({parsedShares} × {formatCurrency(shareValue, sym)})
            </span>
            <span className="text-base font-bold text-primary">
              {formatCurrency(computedAmount, sym)}
            </span>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="sh-date">Transaction Date</Label>
            <Input
              id="sh-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="sh-notes">Notes</Label>
            <Textarea
              id="sh-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., Monthly share contribution, OR #1024"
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
              {editing ? "Save Changes" : "Save Transaction"}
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
