"use client";

import React, { useMemo, useState } from "react";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Mail,
  Phone,
  FileSpreadsheet,
  Users,
  AlertCircle,
  MailPlus,
  Coins,
  Calendar,
  ShieldCheck,
} from "lucide-react";
import { useCoop } from "@/context/coop-context";
import { Member, MemberStatus } from "@/types/coop";
import { isValidEmail, normalizeEmail } from "@/lib/member-auth";
import { formatCurrency, formatDate, formatDueDate, todayISO } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { MemberAvatar } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/empty-state";
import { MemberLedgerModal } from "@/components/coop/member-ledger-modal";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export function MembersView() {
  const { data, memberSummaries, addMember, updateMember, deleteMember, notify } =
    useCoop();
  const sym = data.settings.currencySymbol;

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | MemberStatus | "missing_email" | "shares_set"
  >("all");

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Member | null>(null);
  const [ledgerMember, setLedgerMember] = useState<Member | null>(null);
  const [formError, setFormError] = useState("");
  const [focusEmailOnOpen, setFocusEmailOnOpen] = useState(false);
  const emailInputRef = React.useRef<HTMLInputElement | null>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [monthlySharesInput, setMonthlySharesInput] = useState("1");
  const [sharesCount, setSharesCount] = useState("0");
  const [joinedDate, setJoinedDate] = useState(todayISO());
  const [status, setStatus] = useState<MemberStatus>("active");
  const [isAdmin, setIsAdmin] = useState(false);

  const summaryByMemberId = useMemo(
    () => new Map(memberSummaries.map((s) => [s.member.id, s])),
    [memberSummaries]
  );

  const latestLoanDueByMemberId = useMemo(() => {
    const map = new Map<string, string>();
    const sorted = [...data.loans]
      .filter(
        (l) =>
          l.type === "loan" &&
          l.status === "approved" &&
          Boolean(l.dueDate?.trim())
      )
      .sort((a, b) => b.date.localeCompare(a.date));
    sorted.forEach((l) => {
      if (!map.has(l.memberId) && l.dueDate) {
        map.set(l.memberId, l.dueDate);
      }
    });
    return map;
  }, [data.loans]);

  React.useEffect(() => {
    if (dialogOpen && focusEmailOnOpen) {
      const t = setTimeout(() => {
        emailInputRef.current?.focus();
        setFocusEmailOnOpen(false);
      }, 60);
      return () => clearTimeout(t);
    }
  }, [dialogOpen, focusEmailOnOpen]);

  const activeCount = useMemo(
    () => data.members.filter((m) => m.status === "active").length,
    [data.members]
  );
  const sharesSetCount = useMemo(
    () =>
      data.members.filter(
        (m) => typeof m.monthlyShares === "number" && m.monthlyShares > 0
      ).length,
    [data.members]
  );
  const adminCount = useMemo(
    () => data.members.filter((m) => m.status === "active" && m.isAdmin).length,
    [data.members]
  );
  const missingEmailCount = useMemo(
    () =>
      data.members.filter(
        (m) => m.status === "active" && !m.email?.trim()
      ).length,
    [data.members]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return memberSummaries.filter((s) => {
      if (statusFilter === "missing_email") {
        if (s.member.status !== "active" || s.member.email?.trim()) {
          return false;
        }
      } else if (statusFilter === "shares_set") {
        if (
          !(
            typeof s.member.monthlyShares === "number" &&
            s.member.monthlyShares > 0
          )
        ) {
          return false;
        }
      } else if (
        statusFilter !== "all" &&
        s.member.status !== statusFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        s.member.name.toLowerCase().includes(q) ||
        s.member.email.toLowerCase().includes(q) ||
        s.member.phone.toLowerCase().includes(q)
      );
    });
  }, [memberSummaries, search, statusFilter]);

  const openCreate = () => {
    setEditing(null);
    setName("");
    setEmail("");
    setPhone("");
    setMonthlySharesInput("1");
    setSharesCount("0");
    setJoinedDate(todayISO());
    setStatus("active");
    setIsAdmin(false);
    setFormError("");
    setFocusEmailOnOpen(false);
    setDialogOpen(true);
  };

  const openEdit = (m: Member, focusEmail = false) => {
    const existingSummary = summaryByMemberId.get(m.id);
    setEditing(m);
    setName(m.name);
    setEmail(m.email);
    setPhone(m.phone);
    setMonthlySharesInput(
      m.monthlyShares && m.monthlyShares > 0 ? String(m.monthlyShares) : ""
    );
    setSharesCount(String(existingSummary?.totalShares ?? 0));
    setJoinedDate(m.joinedDate);
    setStatus(m.status);
    setIsAdmin(Boolean(m.isAdmin));
    setFormError("");
    setFocusEmailOnOpen(focusEmail);
    setDialogOpen(true);
  };

  const parsedSharesInput = Math.max(0, Math.floor(Number(sharesCount) || 0));
  const computedShareCapital = parsedSharesInput * data.settings.shareValue;
  const trimmedMonthlyShares = monthlySharesInput.trim();
  const parsedMonthlyShares =
    trimmedMonthlyShares === ""
      ? undefined
      : Math.floor(Number(trimmedMonthlyShares));
  const computedMonthlyExpected =
    parsedMonthlyShares && parsedMonthlyShares > 0
      ? parsedMonthlyShares * data.settings.shareValue
      : 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");

    const trimmedName = name.trim();
    const normalizedEmail = normalizeEmail(email);

    if (!trimmedName) {
      setFormError("Full name is required.");
      return;
    }
    if (!normalizedEmail || !isValidEmail(normalizedEmail)) {
      setFormError("Please enter a valid login email address for this member.");
      return;
    }
    if (!Number.isFinite(Number(sharesCount)) || Number(sharesCount) < 0) {
      setFormError("Shares must be 0 or greater.");
      return;
    }
    if (
      trimmedMonthlyShares !== "" &&
      (!Number.isFinite(Number(trimmedMonthlyShares)) ||
        Math.floor(Number(trimmedMonthlyShares)) < 1)
    ) {
      setFormError("Expected monthly shares must be at least 1.");
      return;
    }

    const duplicate = data.members.find(
      (m) =>
        m.id !== editing?.id &&
        Boolean(m.email?.trim()) &&
        normalizeEmail(m.email) === normalizedEmail
    );
    if (duplicate) {
      setFormError(
        `This email is already assigned to ${duplicate.name}. Each member must have their own unique login email.`
      );
      return;
    }

    if (editing) {
      const existingSummary = summaryByMemberId.get(editing.id);
      const currentShares = existingSummary?.totalShares ?? 0;
      const shareDelta = parsedSharesInput - currentShares;

      if (shareDelta < 0 && existingSummary) {
        const newCapital = parsedSharesInput * data.settings.shareValue;
        const minRequiredCapital =
          existingSummary.activeLoanBalance / data.settings.maxLoanMultiplier;
        if (newCapital < minRequiredCapital) {
          setFormError(
            `Cannot reduce shares to ${parsedSharesInput}: member has ${formatCurrency(
              existingSummary.activeLoanBalance,
              sym
            )} in active loans that require share collateral.`
          );
          return;
        }
      }

      updateMember(
        {
          ...editing,
          name: trimmedName,
          email: normalizedEmail,
          phone: phone.trim(),
          joinedDate,
          status,
          isAdmin,
          monthlyShares: parsedMonthlyShares,
        },
        shareDelta
      );
    } else {
      addMember(
        {
          name: trimmedName,
          email: normalizedEmail,
          phone: phone.trim(),
          joinedDate,
          status,
          isAdmin,
          monthlyShares: parsedMonthlyShares,
        },
        parsedSharesInput
      );
    }
    setDialogOpen(false);
  };

  const handleDelete = (m: Member) => {
    if (
      window.confirm(
        `Delete ${m.name} and all their share and loan transactions?`
      )
    ) {
      deleteMember(m.id);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">
            Members
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage directory, share totals, and loan limits.
          </p>
        </div>
        <Button onClick={openCreate} className="w-full sm:w-auto">
          <Plus className="h-4 w-4" /> Add Member
        </Button>
      </div>

      {/* Compact Directory Summary Strip */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-4 tabular-nums">
        <div className="relative overflow-hidden rounded-2xl border border-border/80 bg-card p-3.5 sm:p-4 shadow-xs animate-card-enter">
          <div className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Active
          </div>
          <div className="mt-1 font-display text-lg sm:text-2xl font-bold text-foreground">
            {activeCount}
            <span className="ml-1 text-xs font-medium text-muted-foreground">
              / {data.members.length}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() =>
            setStatusFilter(
              sharesSetCount > 0 && statusFilter !== "shares_set"
                ? "shares_set"
                : "all"
            )
          }
          style={{ animationDelay: "50ms" }}
          className={`relative overflow-hidden rounded-2xl border p-3.5 sm:p-4 text-left shadow-xs transition-all cursor-pointer animate-card-enter ${
            statusFilter === "shares_set"
              ? "border-teal-400 bg-teal-50/90 ring-2 ring-teal-200"
              : "border-border/80 bg-card hover:border-teal-300"
          }`}
        >
          <div className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-muted-foreground truncate">
            Shares Set
          </div>
          <div
            className={`mt-1 font-display text-lg sm:text-2xl font-bold ${
              sharesSetCount > 0 && sharesSetCount === data.members.length
                ? "text-emerald-700"
                : "text-teal-700"
            }`}
          >
            {sharesSetCount}
            <span className="ml-1 text-xs font-medium text-muted-foreground">
              / {data.members.length}
            </span>
          </div>
        </button>
        <div
          className="relative overflow-hidden rounded-2xl border border-border/80 bg-card p-3.5 sm:p-4 shadow-xs animate-card-enter"
          style={{ animationDelay: "100ms" }}
        >
          <div className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Admins
          </div>
          <div className="mt-1 font-display text-lg sm:text-2xl font-bold text-primary">
            {adminCount}
          </div>
        </div>
        <button
          type="button"
          onClick={() =>
            setStatusFilter(
              missingEmailCount > 0 && statusFilter !== "missing_email"
                ? "missing_email"
                : "all"
            )
          }
          style={{ animationDelay: "150ms" }}
          className={`relative overflow-hidden rounded-2xl border p-3.5 sm:p-4 text-left shadow-xs transition-all cursor-pointer animate-card-enter ${
            missingEmailCount > 0
              ? statusFilter === "missing_email"
                ? "border-amber-400 bg-amber-50/90 ring-2 ring-amber-200"
                : "border-amber-200 bg-amber-50/50 hover:border-amber-300"
              : "border-border/80 bg-card"
          }`}
        >
          <div className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-muted-foreground truncate">
            No Email
          </div>
          <div
            className={`mt-1 font-display text-lg sm:text-2xl font-bold ${
              missingEmailCount > 0 ? "text-amber-700" : "text-emerald-700"
            }`}
          >
            {missingEmailCount}
          </div>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5 rounded-xl border bg-card p-1 text-xs">
          {(
            [
              { id: "all" as const, label: "All", count: data.members.length },
              { id: "active" as const, label: "Active", count: activeCount },
              {
                id: "inactive" as const,
                label: "Inactive",
                count: data.members.length - activeCount,
              },
              {
                id: "shares_set" as const,
                label: "Shares Set",
                count: sharesSetCount,
              },
              ...(missingEmailCount > 0
                ? [
                    {
                      id: "missing_email" as const,
                      label: "No Email",
                      count: missingEmailCount,
                    },
                  ]
                : []),
            ] as const
          ).map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={() => setStatusFilter(pill.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition-colors cursor-pointer ${
                statusFilter === pill.id
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground"
              }`}
            >
              <span>{pill.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.2 text-[10px] font-semibold tabular-nums ${
                  statusFilter === pill.id
                    ? "bg-white/20 text-white"
                    : pill.id === "missing_email"
                    ? "bg-amber-100 text-amber-800"
                    : pill.id === "shares_set"
                    ? "bg-teal-100 text-teal-800"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {pill.count}
              </span>
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search name, email, phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {/* Member List */}
      <Card className="animate-card-enter overflow-hidden">
        <div className="p-0 sm:p-5">
          {filtered.length === 0 ? (
            <EmptyState
              icon={Users}
              title="No matching members found"
              description={
                search || statusFilter !== "all"
                  ? "Try clearing your search query or changing the status filter."
                  : "Add your first cooperative member to begin tracking shares and loans."
              }
              action={
                search || statusFilter !== "all" ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setSearch("");
                      setStatusFilter("all");
                    }}
                  >
                    Clear Filters
                  </Button>
                ) : (
                  <Button size="sm" onClick={openCreate}>
                    <Plus className="h-4 w-4" /> Add Member
                  </Button>
                )
              }
            />
          ) : (
            <>
              {/* Wide Desktop Table (xl+: 6 compact, no-scroll columns) */}
              <div className="hidden xl:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[26%]">Member</TableHead>
                      <TableHead className="w-[22%]">Contact</TableHead>
                      <TableHead className="text-right">Shares</TableHead>
                      <TableHead className="text-right">Loan &amp; Due</TableHead>
                      <TableHead className="text-right w-[16%]">Loanable</TableHead>
                      <TableHead className="text-right w-[112px]">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map((s) => {
                      const due =
                        s.activeLoanBalance > 0
                          ? latestLoanDueByMemberId.get(s.member.id)
                          : undefined;
                      return (
                        <TableRow key={s.member.id}>
                          <TableCell className="max-w-[260px]">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <MemberAvatar name={s.member.name} size="sm" />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span
                                    className="truncate font-semibold text-foreground"
                                    title={s.member.name}
                                  >
                                    {s.member.name}
                                  </span>
                                  {s.member.isAdmin && (
                                    <Badge
                                      variant="info"
                                      className="shrink-0 gap-0.5 text-[10px] px-1.5 py-0"
                                    >
                                      <ShieldCheck className="h-2.5 w-2.5" />{" "}
                                      Admin
                                    </Badge>
                                  )}
                                </div>
                                <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground whitespace-nowrap">
                                  <span
                                    className={`inline-flex items-center gap-1 font-medium ${
                                      s.member.status === "active"
                                        ? "text-emerald-700"
                                        : "text-slate-500"
                                    }`}
                                  >
                                    <span
                                      className={`h-1.5 w-1.5 rounded-full ${
                                        s.member.status === "active"
                                          ? "bg-emerald-500"
                                          : "bg-slate-400"
                                      }`}
                                    />
                                    {s.member.status}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </TableCell>

                          <TableCell className="max-w-[230px]">
                            <div className="text-xs space-y-0.5 min-w-0">
                              {s.member.email ? (
                                <div
                                  className="flex items-center gap-1.5 text-foreground/85 font-medium min-w-0"
                                  title={s.member.email}
                                >
                                  <Mail className="h-3 w-3 text-teal-600 shrink-0" />
                                  <span className="truncate">
                                    {s.member.email}
                                  </span>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => openEdit(s.member, true)}
                                  className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-800 hover:bg-amber-100 transition-colors cursor-pointer whitespace-nowrap"
                                >
                                  <MailPlus className="h-3 w-3" /> Assign email
                                </button>
                              )}
                              {s.member.phone && (
                                <div className="truncate text-muted-foreground">
                                  {s.member.phone}
                                </div>
                              )}
                            </div>
                          </TableCell>

                          <TableCell className="text-right whitespace-nowrap tabular-nums">
                            <div className="font-semibold text-emerald-700">
                              {formatCurrency(s.shareCapital, sym)}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {s.totalShares.toLocaleString()} shares
                              {s.member.monthlyShares ? (
                                <span className="ml-1 text-teal-700 font-medium">
                                  • {s.member.monthlyShares}/mo
                                </span>
                              ) : null}
                            </div>
                          </TableCell>

                          <TableCell className="text-right whitespace-nowrap tabular-nums">
                            <div className="font-semibold text-foreground">
                              {formatCurrency(s.activeLoanBalance, sym)}
                            </div>
                            <div className="text-[11px] text-muted-foreground">
                              {due ? (
                                <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                                  <Calendar className="h-2.5 w-2.5" />
                                  {formatDueDate(due)}
                                </span>
                              ) : (
                                "No due date"
                              )}
                            </div>
                          </TableCell>

                          <TableCell className="text-right whitespace-nowrap tabular-nums">
                            <div className="text-xs font-medium text-foreground/85">
                              {formatCurrency(s.remainingLoanable, sym)}
                            </div>
                            <div className="mt-1 flex items-center justify-end gap-1.5">
                              <Progress
                                value={s.loanUtilizationPct}
                                className="h-1.5 w-16"
                                indicatorClassName={
                                  s.loanUtilizationPct >= 85
                                    ? "bg-amber-500"
                                    : "bg-primary"
                                }
                              />
                              <span className="text-[10px] text-muted-foreground w-7 text-right">
                                {s.loanUtilizationPct}%
                              </span>
                            </div>
                          </TableCell>

                          <TableCell className="text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-0.5">
                              <Button
                                size="icon"
                                variant="ghost"
                                onClick={() => setLedgerMember(s.member)}
                                aria-label="View member ledger sheet"
                                title="View Ledger Sheet"
                                className="h-8 w-8 text-teal-700 hover:bg-teal-50"
                              >
                                <FileSpreadsheet className="h-4 w-4" />
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                onClick={() => openEdit(s.member)}
                                aria-label="Edit member"
                                title="Edit Member"
                                className="h-8 w-8"
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                onClick={() => handleDelete(s.member)}
                                aria-label="Delete member"
                                title="Delete Member"
                                className="h-8 w-8 text-rose-600 hover:text-rose-700 hover:bg-rose-50"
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

              {/* Mobile, Tablet & Compact Laptop Responsive Card Grid (< xl) */}
              <div className="grid grid-cols-1 gap-3 p-3 sm:p-0 md:grid-cols-2 xl:hidden">
                {filtered.map((s) => {
                  const due =
                    s.activeLoanBalance > 0
                      ? latestLoanDueByMemberId.get(s.member.id)
                      : undefined;
                  return (
                    <div
                      key={s.member.id}
                      className={`rounded-xl border border-border/80 border-l-[3px] bg-card/80 p-3.5 sm:p-4 space-y-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors hover:bg-card hover:border-border ${
                        s.member.status === "active"
                          ? "border-l-emerald-500"
                          : "border-l-slate-300"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <MemberAvatar name={s.member.name} size="sm" />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className="truncate font-semibold text-sm text-foreground"
                                title={s.member.name}
                              >
                                {s.member.name}
                              </span>
                              <Badge
                                variant={
                                  s.member.status === "active"
                                    ? "success"
                                    : "secondary"
                                }
                                className="text-[10px] px-1.5 py-0"
                              >
                                {s.member.status}
                              </Badge>
                              {s.member.isAdmin && (
                                <Badge
                                  variant="info"
                                  className="gap-0.5 text-[10px] px-1.5 py-0"
                                >
                                  <ShieldCheck className="h-2.5 w-2.5" /> Admin
                                </Badge>
                              )}
                            </div>
                            <div className="text-xs text-muted-foreground mt-0.5 truncate">
                              Joined {formatDate(s.member.joinedDate)}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => setLedgerMember(s.member)}
                            className="h-8 w-8 text-teal-700 hover:bg-teal-50"
                            title="View Ledger Sheet"
                            aria-label="View Ledger Sheet"
                          >
                            <FileSpreadsheet className="h-4 w-4" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => openEdit(s.member)}
                            className="h-8 w-8"
                            title="Edit Member"
                            aria-label="Edit Member"
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => handleDelete(s.member)}
                            className="h-8 w-8 text-rose-600 hover:bg-rose-50"
                            title="Delete Member"
                            aria-label="Delete Member"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground">
                        {s.member.email ? (
                          <span
                            className="inline-flex items-center gap-1 font-medium text-foreground/85 min-w-0 max-w-full"
                            title={s.member.email}
                          >
                            <Mail className="h-3 w-3 text-teal-600 shrink-0" />
                            <span className="truncate">{s.member.email}</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openEdit(s.member, true)}
                            className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-800 hover:bg-amber-100 transition-colors cursor-pointer"
                          >
                            <MailPlus className="h-3 w-3" /> Assign login email
                          </button>
                        )}
                        {s.member.phone && (
                          <span className="inline-flex items-center gap-1 whitespace-nowrap">
                            <Phone className="h-3 w-3 shrink-0" />{" "}
                            {s.member.phone}
                          </span>
                        )}
                        {due && (
                          <span className="inline-flex items-center gap-1 font-medium text-amber-800 whitespace-nowrap">
                            <Calendar className="h-3 w-3 text-amber-600 shrink-0" />{" "}
                            Due: {formatDueDate(due)}
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
                        <div className="rounded-lg bg-muted/60 p-2">
                          <div className="text-[11px] text-muted-foreground truncate">
                            Shares ({s.totalShares}
                            {s.member.monthlyShares
                              ? ` • ${s.member.monthlyShares}/mo`
                              : ""}
                            )
                          </div>
                          <div className="font-semibold text-emerald-700 mt-0.5 truncate">
                            {formatCurrency(s.shareCapital, sym)}
                          </div>
                        </div>
                        <div className="rounded-lg bg-muted/60 p-2">
                          <div className="text-[11px] text-muted-foreground truncate">
                            Loan Bal.
                          </div>
                          <div className="font-semibold mt-0.5 truncate">
                            {formatCurrency(s.activeLoanBalance, sym)}
                          </div>
                        </div>
                        <div className="rounded-lg bg-muted/60 p-2">
                          <div className="text-[11px] text-muted-foreground truncate">
                            Loanable
                          </div>
                          <div className="font-semibold mt-0.5 truncate">
                            {formatCurrency(s.remainingLoanable, sym)}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <Progress
                          value={s.loanUtilizationPct}
                          indicatorClassName={
                            s.loanUtilizationPct >= 85
                              ? "bg-amber-500"
                              : "bg-primary"
                          }
                        />
                        <span className="text-xs text-muted-foreground w-9 text-right tabular-nums">
                          {s.loanUtilizationPct}%
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </Card>

      {/* Add / Edit Member Dialog */}
      <Dialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title={editing ? "Edit Member" : "Add New Member"}
        description="Assign a unique login email so this member can securely access their Member Portal."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div
              className="animate-shake flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50/90 p-3 text-xs font-medium text-rose-700"
              role="alert"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="mem-name">Full Name</Label>
              <Input
                id="mem-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Santos, Maria C."
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="mem-status">Status</Label>
              <Select
                id="mem-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as MemberStatus)}
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="mem-email">
                Login Email <span className="text-rose-600">*</span>
              </Label>
              <Input
                ref={emailInputRef}
                id="mem-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="member@example.com"
                autoComplete="email"
                required
              />
              <p className="text-[11px] text-muted-foreground">
                Used by this member to sign in to the Member Portal.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="mem-phone">Phone</Label>
              <Input
                id="mem-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0917-000-0000"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="mem-monthly-shares">
                Expected Shares / Month
              </Label>
              <div className="relative">
                <Calendar className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="mem-monthly-shares"
                  type="number"
                  min={1}
                  step={1}
                  value={monthlySharesInput}
                  onChange={(e) => setMonthlySharesInput(e.target.value)}
                  placeholder="e.g., 2"
                  className="pl-9 tabular-nums"
                />
              </div>
              <p className="text-[11px] text-muted-foreground tabular-nums">
                {computedMonthlyExpected > 0 ? (
                  <>
                    Expected:{" "}
                    <span className="font-semibold text-teal-700">
                      {formatCurrency(computedMonthlyExpected, sym)} / mo
                    </span>{" "}
                    ({formatCurrency(computedMonthlyExpected * 12, sym)} / yr)
                  </>
                ) : (
                  "Leave blank to auto-estimate from deposits"
                )}
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="mem-shares">
                {editing ? "Current Total Shares" : "Initial Shares"}
              </Label>
              <div className="relative">
                <Coins className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="mem-shares"
                  type="number"
                  min={0}
                  step={1}
                  value={sharesCount}
                  onChange={(e) => setSharesCount(e.target.value)}
                  placeholder="0"
                  className="pl-9 tabular-nums"
                  required
                />
              </div>
              <p className="text-[11px] text-muted-foreground tabular-nums">
                Capital:{" "}
                <span className="font-semibold text-emerald-700">
                  {formatCurrency(computedShareCapital, sym)}
                </span>{" "}
                ({formatCurrency(data.settings.shareValue, sym)} / share)
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="mem-joined">Joined Date</Label>
              <Input
                id="mem-joined"
                type="date"
                value={joinedDate}
                onChange={(e) => setJoinedDate(e.target.value)}
                required
              />
            </div>
          </div>

          <label
            htmlFor="mem-is-admin"
            className={`flex items-start gap-3 rounded-xl border p-3.5 text-xs cursor-pointer transition-all select-none ${
              isAdmin
                ? "border-teal-300 bg-teal-50/70"
                : "border-border/80 bg-muted/30 hover:bg-muted/50"
            }`}
          >
            <input
              id="mem-is-admin"
              type="checkbox"
              checked={isAdmin}
              onChange={(e) => setIsAdmin(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-input accent-teal-700 cursor-pointer"
            />
            <span className="space-y-0.5 leading-snug">
              <span className="flex items-center gap-1.5 font-semibold text-foreground">
                <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                Assign as Admin / Officer
              </span>
              <span className="block text-muted-foreground">
                Unifies this member&apos;s portal with the Admin Dashboard
                (Overview, Members, Shares, Loans &amp; Settings) under one
                email + PIN login, and sends admin request approval emails to
                their email.
              </span>
            </span>
          </label>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDialogOpen(false)}
              className="w-full sm:w-auto"
            >
              Cancel
            </Button>
            <Button type="submit" className="w-full sm:w-auto">
              {editing ? "Save Changes" : "Add Member"}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Enhanced Member Ledger Sheet Modal */}
      <MemberLedgerModal
        members={filtered.map((s) => s.member)}
        activeMember={ledgerMember}
        onSelectMember={setLedgerMember}
        shares={data.shares}
        loans={data.loans}
        settings={data.settings}
        onCopyPortalLink={(member) => {
          if (typeof window === "undefined") return;
          const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
          const url = new URL(`${basePath}/member/`, window.location.origin);
          navigator.clipboard
            .writeText(url.toString())
            .then(() =>
              notify(
                member.email
                  ? `Copied Member Portal link (${member.name} signs in with ${member.email})`
                  : `Copied Member Portal link — assign an email to ${member.name} so they can sign in`,
                "success"
              )
            )
            .catch(() => notify("Could not copy portal link", "error"));
        }}
      />
    </div>
  );
}
