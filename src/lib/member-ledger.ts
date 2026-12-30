import { CoopSettings, LoanTransaction, ShareTransaction } from "@/types/coop";
import { formatDueDate } from "@/lib/utils";

export const FISCAL_MONTHS = [
  { index: 11, label: "DECEMBER" },
  { index: 0, label: "JANUARY" },
  { index: 1, label: "FEBRUARY" },
  { index: 2, label: "MARCH" },
  { index: 3, label: "APRIL" },
  { index: 4, label: "MAY" },
  { index: 5, label: "JUNE" },
  { index: 6, label: "JULY" },
  { index: 7, label: "AUGUST" },
  { index: 8, label: "SEPTEMBER" },
  { index: 9, label: "OCTOBER" },
  { index: 10, label: "NOVEMBER" },
] as const;

const EPS = 0.005;

export interface ShareMonthRow {
  monthLabel: string;
  dateReceived: string;
  amount: number;
  total: number;
  balance: number;
  entriesCount: number;
}

export interface LoanLedgerRow {
  id: string;
  date: string;
  dueDate?: string;
  principalAmount: number;
  interest: number;
  total: number;
  payment: number;
  balance: number;
  remarks: string;
  highlightPrincipal?: boolean;
  highlightBalance?: boolean;
  isConsolidated?: boolean;
  isFullPayment?: boolean;
  adminFeeAmount?: number;
  adminFeeRemarks?: string;
}

export interface MemberLedgerData {
  // Share Status
  monthlyTargetShares: number;
  monthlyTargetAmount: number;
  shareRows: ShareMonthRow[];
  totalShareAmount: number;

  // Loan Status
  interestRatePct: number;
  adminFeeRatePct: number;
  dueDateLabel: string;
  totalLoanPrincipal: number;
  loanRows: LoanLedgerRow[];

  // Auditor Monitoring Summary
  auditorAmount: number;
  auditorInterest: number;
  auditorTotal: number;
  auditorPayment: number;
  auditorBalance: number;

  // Admin Fee
  totalAdminFee: number;
}

// On the same day: payments first, then interest charges, then new loans
// (so a new loan after a payment shows a "Total Existing Loan" row).
const LOAN_TX_PRIORITY: Record<string, number> = {
  repayment: 0,
  interest: 1,
  loan: 2,
};

export function buildMemberLedger(
  memberShares: ShareTransaction[],
  memberLoans: LoanTransaction[],
  settings: CoopSettings,
  memberMonthlyShares?: number
): MemberLedgerData {
  const shareValue = settings.shareValue || 500;
  const interestRatePct = settings.monthlyInterestRate ?? 3;
  const adminFeeRatePct = settings.adminFeeRate ?? 1;

  // Derive member's due date strictly from their latest approved loan's dueDate
  const latestApprovedLoanWithDue = [...memberLoans]
    .filter(
      (l) =>
        l.type === "loan" &&
        (l.status === "approved" || l.status === "paid") &&
        Boolean(l.dueDate?.trim())
    )
    .sort((a, b) => b.date.localeCompare(a.date))[0];

  const rawDue = latestApprovedLoanWithDue?.dueDate?.trim() || "";
  const dueDateLabel = rawDue ? formatDueDate(rawDue) : "Per Approved Loan";

  // Confirmed shares only
  const confirmedShares = memberShares.filter(
    (s) => !s.status || s.status === "approved"
  );

  // Use member's explicit monthly share commitment when set; otherwise fall back
  // to their most recent deposit (chronologically) or default of 2 shares/month.
  const explicitMonthly =
    typeof memberMonthlyShares === "number" &&
    Number.isFinite(memberMonthlyShares) &&
    memberMonthlyShares > 0
      ? Math.floor(memberMonthlyShares)
      : null;

  const deposits = confirmedShares
    .filter((s) => s.type === "in")
    .sort((a, b) => a.date.localeCompare(b.date));
  const monthlyTargetShares =
    explicitMonthly ??
    (deposits.length > 0 ? Math.max(1, deposits[deposits.length - 1].shares) : 2);
  const monthlyTargetAmount = monthlyTargetShares * shareValue;

  // Group share transactions by fiscal month (prefer explicit month name in notes, else tx.date month)
  const shareByMonth = new Map<number, ShareTransaction[]>();
  confirmedShares.forEach((tx) => {
    const notesLower = (tx.notes || "").toLowerCase();
    const matchedMonth = FISCAL_MONTHS.find((fm) =>
      notesLower.includes(fm.label.toLowerCase())
    );
    let m: number | null = matchedMonth ? matchedMonth.index : null;
    if (m === null) {
      const d = new Date(tx.date + (tx.date.length === 10 ? "T00:00:00" : ""));
      if (!Number.isNaN(d.getTime())) m = d.getMonth();
    }
    if (m === null) return;
    const list = shareByMonth.get(m) ?? [];
    list.push(tx);
    shareByMonth.set(m, list);
  });

  let totalShareAmount = 0;
  const shareRows: ShareMonthRow[] = FISCAL_MONTHS.map((fm) => {
    const list = shareByMonth.get(fm.index) ?? [];
    const sorted = [...list].sort((a, b) => a.date.localeCompare(b.date));
    const netAmount = sorted.reduce(
      (acc, tx) =>
        tx.type === "in"
          ? acc + tx.shares * shareValue
          : acc - tx.shares * shareValue,
      0
    );
    const safeTotal = Math.max(0, netAmount);
    totalShareAmount += safeTotal;
    const lastDate = sorted.length > 0 ? sorted[sorted.length - 1].date : "";
    const balance =
      safeTotal > 0 ? Math.max(0, monthlyTargetAmount - safeTotal) : 0;

    return {
      monthLabel: fm.label,
      dateReceived: lastDate,
      amount: safeTotal,
      total: safeTotal,
      balance,
      entriesCount: sorted.length,
    };
  });

  // Confirmed loans, interest charges & repayments in chronological order
  const confirmedLoanTxs = [...memberLoans]
    .filter((l) => {
      if (l.type === "repayment") {
        return l.status === "paid" || l.status === "approved";
      }
      // loan & interest
      return l.status === "approved" || l.status === "paid";
    })
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        (LOAN_TX_PRIORITY[a.type] ?? 9) - (LOAN_TX_PRIORITY[b.type] ?? 9) ||
        a.id.localeCompare(b.id)
    );

  // Values are kept at full precision and only rounded for display,
  // so running balances match the spreadsheet to the cent.
  const loanRows: LoanLedgerRow[] = [];
  let runningBalance = 0;
  let loanCounter = 0;
  let totalLoanPrincipal = 0;
  let totalInterest = 0;
  let totalPayment = 0;
  let totalAdminFee = 0;

  confirmedLoanTxs.forEach((tx) => {
    if (tx.type === "loan") {
      loanCounter += 1;
      const principal = tx.amount;
      const interest = (principal * interestRatePct) / 100;
      const rowTotal = principal + interest;
      const adminFee = (principal * adminFeeRatePct) / 100;

      totalLoanPrincipal += principal;
      totalInterest += interest;
      totalAdminFee += adminFee;

      const hadExisting = runningBalance > EPS;
      const newBalance = runningBalance + rowTotal;

      loanRows.push({
        id: tx.id,
        date: tx.date,
        dueDate: tx.dueDate,
        principalAmount: principal,
        interest,
        total: rowTotal,
        payment: 0,
        balance: rowTotal,
        remarks: `Loan-${loanCounter}`,
        highlightPrincipal: true,
        adminFeeAmount: adminFee,
        adminFeeRemarks: tx.adminFeeNote || "Deducted from loan",
      });

      if (hadExisting) {
        loanRows.push({
          id: `${tx.id}_consolidated`,
          date: tx.date,
          principalAmount: newBalance,
          interest: 0,
          total: newBalance,
          payment: 0,
          balance: newBalance,
          remarks: "Total Existing Loan",
          isConsolidated: true,
        });
      }

      runningBalance = newBalance;
    } else if (tx.type === "interest") {
      // Monthly interest charged at the configured rate on the outstanding balance.
      // (tx.amount is kept for reference; the rate is the source of truth.)
      const before = runningBalance;
      const interest = (before * interestRatePct) / 100;
      if (before < EPS || interest < EPS) return;

      totalInterest += interest;
      const total = before + interest;

      loanRows.push({
        id: tx.id,
        date: tx.date,
        principalAmount: before,
        interest,
        total,
        payment: 0,
        balance: total,
        remarks: tx.purpose || "",
      });

      runningBalance = total;
    } else {
      // Repayment
      const payment = tx.amount;
      totalPayment += payment;
      const before = runningBalance;
      let after = before - payment;
      if (after < EPS) after = 0;

      loanRows.push({
        id: tx.id,
        date: tx.date,
        principalAmount: before,
        interest: 0,
        total: before,
        payment,
        balance: after,
        remarks: after === 0 && before > EPS ? "Full-payment" : tx.purpose || "",
        isFullPayment: after === 0 && before > EPS,
      });

      runningBalance = after;
    }
  });

  const auditorTotal = totalLoanPrincipal + totalInterest;

  return {
    monthlyTargetShares,
    monthlyTargetAmount,
    shareRows,
    totalShareAmount,
    interestRatePct,
    adminFeeRatePct,
    dueDateLabel,
    totalLoanPrincipal,
    loanRows,
    auditorAmount: totalLoanPrincipal,
    auditorInterest: totalInterest,
    auditorTotal,
    auditorPayment: totalPayment,
    auditorBalance: runningBalance,
    totalAdminFee,
  };
}
