export type MemberStatus = "active" | "inactive";

export interface CoopSettings {
  coopName: string;
  currencySymbol: string;
  shareValue: number; // Fixed amount per 1 share (e.g., 500)
  maxLoanMultiplier: number; // e.g., 1.0 = 100% of member's total share value
  fiscalYear: number;
  appsScriptUrl: string;
}

export interface Member {
  id: string;
  memberCode: string;
  name: string;
  email: string;
  phone: string;
  joinedDate: string; // YYYY-MM-DD
  status: MemberStatus;
}

export type ShareTxType = "in" | "out";

export interface ShareTransaction {
  id: string;
  memberId: string;
  type: ShareTxType; // 'in' = deposit/add shares, 'out' = withdraw shares
  shares: number; // integer count of shares
  unitValue: number; // snapshot of share value at transaction time
  date: string; // YYYY-MM-DD
  notes: string;
}

export type LoanTxType = "loan" | "repayment";
export type LoanStatus = "pending" | "approved" | "rejected" | "paid";

export interface LoanTransaction {
  id: string;
  memberId: string;
  type: LoanTxType; // 'loan' = loan request/output, 'repayment' = payment input
  amount: number;
  status: LoanStatus; // For repayments, always 'paid'
  date: string; // YYYY-MM-DD
  dueDate?: string; // YYYY-MM-DD (typically year-end)
  purpose: string;
}

export interface CoopData {
  settings: CoopSettings;
  members: Member[];
  shares: ShareTransaction[];
  loans: LoanTransaction[];
  lastSyncedAt?: string;
}

export interface MemberSummary {
  member: Member;
  totalShares: number;
  shareCapital: number;
  totalApprovedLoans: number;
  totalRepaid: number;
  activeLoanBalance: number;
  pendingLoanAmount: number;
  pendingLoanCount: number;
  maxLoanLimit: number;
  remainingLoanable: number;
  loanUtilizationPct: number;
}

export interface CoopStats {
  totalMembers: number;
  activeMembers: number;
  totalShares: number;
  totalShareCapital: number;
  totalLoansDisbursed: number;
  totalRepayments: number;
  activeLoansOutstanding: number;
  pendingLoansCount: number;
  pendingLoansAmount: number;
  availableFundBalance: number;
}
