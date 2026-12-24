import { CoopData, LoanTransaction, Member, ShareTransaction } from "@/types/coop";

interface RealMemberSeed {
  id: string;
  memberCode: string;
  name: string;
  monthlyShares: number; // shares per month (x 12 months = total shares)
  loanBalance: number;
  loanDueLabel?: string;
}

const REAL_2026_MEMBERS: RealMemberSeed[] = [
  {
    id: "mem_01",
    memberCode: "MEM-001",
    name: "Acenas, Kienth James B.",
    monthlyShares: 2,
    loanBalance: 0,
    loanDueLabel: "Every 30th of the Month",
  },
  { id: "mem_02", memberCode: "MEM-002", name: "Acenas, Kiven John B.", monthlyShares: 2, loanBalance: 13922.75 },
  { id: "mem_03", memberCode: "MEM-003", name: "Acenas, Valerie Mae V.", monthlyShares: 2, loanBalance: 0 },
  { id: "mem_04", memberCode: "MEM-004", name: "Adlaw, Christian Rey C.", monthlyShares: 4, loanBalance: 0 },
  { id: "mem_05", memberCode: "MEM-005", name: "Adlaw, Fretzie Rose D.", monthlyShares: 4, loanBalance: 11610.88 },
  { id: "mem_06", memberCode: "MEM-006", name: "Alquiza, Divine Joyce T.", monthlyShares: 3, loanBalance: 0 },
  { id: "mem_07", memberCode: "MEM-007", name: "Baco, Gabriel Jan Joey R.", monthlyShares: 5, loanBalance: 0 },
  { id: "mem_08", memberCode: "MEM-008", name: "Baco, Karl Angelo R.", monthlyShares: 3, loanBalance: 0 },
  { id: "mem_09", memberCode: "MEM-009", name: "Espinosa, Jovel P.", monthlyShares: 1, loanBalance: 0 },
  { id: "mem_10", memberCode: "MEM-010", name: "Lucero, Chris Darwin T.", monthlyShares: 4, loanBalance: 0 },
  { id: "mem_11", memberCode: "MEM-011", name: "Norte, Loramay Salak", monthlyShares: 5, loanBalance: 26823.56 },
  { id: "mem_12", memberCode: "MEM-012", name: "Pamisa, Atrio Franz G.", monthlyShares: 2, loanBalance: 3090.0 },
  { id: "mem_13", memberCode: "MEM-013", name: "Sajulan, Marian Dae P.", monthlyShares: 2, loanBalance: 0 },
  { id: "mem_14", memberCode: "MEM-014", name: "Sajulan, Mark Louis D.", monthlyShares: 2, loanBalance: 0 },
];

const SHARE_DATES_2026: { date: string; monthLabel: string }[] = [
  { date: "2026-12-31", monthLabel: "December" },
  { date: "2026-01-31", monthLabel: "January" },
  { date: "2026-02-28", monthLabel: "February" },
  { date: "2026-03-31", monthLabel: "March" },
  { date: "2026-04-30", monthLabel: "April" },
  { date: "2026-05-27", monthLabel: "May" },
  { date: "2026-06-30", monthLabel: "June" },
  { date: "2026-07-31", monthLabel: "July" },
  { date: "2026-08-31", monthLabel: "August" },
  { date: "2026-09-30", monthLabel: "September" },
  { date: "2026-10-31", monthLabel: "October" },
  { date: "2026-11-29", monthLabel: "November" },
];

const seededMembers: Member[] = REAL_2026_MEMBERS.map((m) => ({
  id: m.id,
  memberCode: m.memberCode,
  name: m.name,
  email: "",
  phone: "",
  joinedDate: "2026-01-01",
  status: "active",
  loanDueLabel: m.loanDueLabel,
}));

const KIENTH_SHARE_DATES_2026: { date: string; monthLabel: string }[] = [
  { date: "2026-02-13", monthLabel: "December" },
  { date: "2026-02-13", monthLabel: "January" },
  { date: "2026-02-13", monthLabel: "February" },
  { date: "2026-03-13", monthLabel: "March" },
  { date: "2026-04-15", monthLabel: "April" },
  { date: "2026-05-14", monthLabel: "May" },
  { date: "2026-06-15", monthLabel: "June" },
  { date: "2026-07-15", monthLabel: "July" },
  { date: "2026-08-14", monthLabel: "August" },
  { date: "2026-09-15", monthLabel: "September" },
  { date: "2026-10-16", monthLabel: "October" },
  { date: "2026-11-15", monthLabel: "November" },
];

const seededShares: ShareTransaction[] = REAL_2026_MEMBERS.flatMap((m) => {
  const dates = m.id === "mem_01" ? KIENTH_SHARE_DATES_2026 : SHARE_DATES_2026;
  return dates.map((d, idx) => ({
    id: `sh_${m.id}_${String(idx + 1).padStart(2, "0")}`,
    memberId: m.id,
    type: "in" as const,
    shares: m.monthlyShares,
    unitValue: 500,
    date: d.date,
    notes: `${d.monthLabel} 2026 share contribution`,
    status: "approved" as const,
  }));
});

/**
 * Acenas, Kienth James B. — FY 2026 loan ledger (5 loans, 3% interest, 1% admin fee).
 * 'interest' rows are the monthly interest charged on the outstanding balance
 * (the ledger recomputes them at the configured rate; amount is the recorded value).
 */
const kienth = (
  n: number,
  tx: Omit<LoanTransaction, "id" | "memberId" | "purpose"> & {
    purpose?: string;
  }
): LoanTransaction => ({
  id: `ln_kienth_${String(n).padStart(2, "0")}`,
  memberId: "mem_01",
  purpose: "",
  ...tx,
});

const KIENTH_LOANS_2026: LoanTransaction[] = [
  kienth(1, { type: "loan", amount: 10000, status: "approved", date: "2026-01-13", dueDate: "2026-01-30", adminFeeNote: "Paid - 02/18/26" }),
  kienth(2, { type: "repayment", amount: 10300, status: "paid", date: "2026-01-31" }),
  kienth(3, { type: "loan", amount: 10000, status: "approved", date: "2026-02-19", dueDate: "2026-03-30", adminFeeNote: "Paid - 03/05/26" }),
  kienth(4, { type: "repayment", amount: 10300, status: "paid", date: "2026-03-05" }),
  kienth(5, { type: "loan", amount: 5000, status: "approved", date: "2026-05-16", dueDate: "2026-06-30" }),
  kienth(6, { type: "repayment", amount: 3900, status: "paid", date: "2026-06-16" }),
  kienth(7, { type: "interest", amount: 37.5, status: "approved", date: "2026-06-17" }),
  kienth(8, { type: "repayment", amount: 1000, status: "paid", date: "2026-06-20" }),
  kienth(9, { type: "loan", amount: 5000, status: "approved", date: "2026-06-20", dueDate: "2026-07-30" }),
  kienth(10, { type: "repayment", amount: 5300, status: "paid", date: "2026-07-15" }),
  kienth(11, { type: "interest", amount: 4.13, status: "approved", date: "2026-07-21" }),
  kienth(12, { type: "loan", amount: 9500, status: "approved", date: "2026-07-30", dueDate: "2026-08-30" }),
  kienth(13, { type: "repayment", amount: 5000, status: "paid", date: "2026-08-31" }),
  kienth(14, { type: "interest", amount: 147.8, status: "approved", date: "2026-08-31" }),
  kienth(15, { type: "interest", amount: 152.23, status: "approved", date: "2026-10-01" }),
  kienth(16, { type: "interest", amount: 156.8, status: "approved", date: "2026-10-31" }),
  kienth(17, { type: "repayment", amount: 5383.46, status: "paid", date: "2026-11-01" }),
];

const seededLoans: LoanTransaction[] = [
  ...KIENTH_LOANS_2026,
  ...REAL_2026_MEMBERS.filter((m) => m.loanBalance > 0).map((m, idx) => ({
    id: `ln_2026_${String(idx + 1).padStart(2, "0")}`,
    memberId: m.id,
    type: "loan" as const,
    amount: m.loanBalance,
    status: "approved" as const,
    date: "2026-11-29",
    dueDate: "2026-12-31",
    purpose: "FY 2026 Loan Balance",
  })),
];

const DEFAULT_APPS_SCRIPT_URL =
  "https://script.google.com/macros/s/AKfycbwsYU4-uFiUDUPAFY46OBwS0cvQWRlCYsQuTXOvkKT0cv_kE74fMwKwBIZ9jM0s0D5GCg/exec";

export const DEFAULT_COOP_DATA: CoopData = {
  settings: {
    coopName: "PSL Cooperative",
    currencySymbol: "₱",
    shareValue: 500,
    maxLoanMultiplier: 1,
    fiscalYear: 2026,
    appsScriptUrl:
      process.env.NEXT_PUBLIC_APPS_SCRIPT_URL || DEFAULT_APPS_SCRIPT_URL,
    monthlyInterestRate: 3,
    adminFeeRate: 1,
  },
  members: seededMembers,
  shares: seededShares,
  loans: seededLoans,
};
