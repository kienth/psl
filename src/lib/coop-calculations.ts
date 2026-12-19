import {
  CoopData,
  CoopStats,
  MemberSummary,
} from "@/types/coop";

export function computeMemberSummaries(data: CoopData): MemberSummary[] {
  const { settings, members, shares, loans } = data;

  return members.map((member) => {
    const memberShares = shares.filter((s) => s.memberId === member.id);
    const totalShares = memberShares.reduce(
      (acc, tx) => (tx.type === "in" ? acc + tx.shares : acc - tx.shares),
      0
    );
    const safeShares = Math.max(0, totalShares);
    const shareCapital = safeShares * settings.shareValue;

    const memberLoans = loans.filter((l) => l.memberId === member.id);

    const totalApprovedLoans = memberLoans
      .filter(
        (l) =>
          l.type === "loan" && (l.status === "approved" || l.status === "paid")
      )
      .reduce((acc, l) => acc + l.amount, 0);

    const totalRepaid = memberLoans
      .filter((l) => l.type === "repayment")
      .reduce((acc, l) => acc + l.amount, 0);

    const activeLoanBalance = Math.max(0, totalApprovedLoans - totalRepaid);

    const pendingLoans = memberLoans.filter(
      (l) => l.type === "loan" && l.status === "pending"
    );
    const pendingLoanAmount = pendingLoans.reduce((acc, l) => acc + l.amount, 0);

    const maxLoanLimit = shareCapital * settings.maxLoanMultiplier;
    const remainingLoanable = Math.max(
      0,
      maxLoanLimit - activeLoanBalance - pendingLoanAmount
    );
    const loanUtilizationPct =
      maxLoanLimit > 0
        ? Math.min(100, Math.round((activeLoanBalance / maxLoanLimit) * 100))
        : 0;

    return {
      member,
      totalShares: safeShares,
      shareCapital,
      totalApprovedLoans,
      totalRepaid,
      activeLoanBalance,
      pendingLoanAmount,
      pendingLoanCount: pendingLoans.length,
      maxLoanLimit,
      remainingLoanable,
      loanUtilizationPct,
    };
  });
}

export function computeCoopStats(
  data: CoopData,
  summaries?: MemberSummary[]
): CoopStats {
  const list = summaries ?? computeMemberSummaries(data);

  const totalMembers = data.members.length;
  const activeMembers = data.members.filter((m) => m.status === "active").length;
  const totalShares = list.reduce((acc, s) => acc + s.totalShares, 0);
  const totalShareCapital = list.reduce((acc, s) => acc + s.shareCapital, 0);
  const totalLoansDisbursed = list.reduce(
    (acc, s) => acc + s.totalApprovedLoans,
    0
  );
  const totalRepayments = list.reduce((acc, s) => acc + s.totalRepaid, 0);
  const activeLoansOutstanding = list.reduce(
    (acc, s) => acc + s.activeLoanBalance,
    0
  );
  const pendingLoansCount = list.reduce(
    (acc, s) => acc + s.pendingLoanCount,
    0
  );
  const pendingLoansAmount = list.reduce(
    (acc, s) => acc + s.pendingLoanAmount,
    0
  );
  const availableFundBalance = totalShareCapital - activeLoansOutstanding;

  return {
    totalMembers,
    activeMembers,
    totalShares,
    totalShareCapital,
    totalLoansDisbursed,
    totalRepayments,
    activeLoansOutstanding,
    pendingLoansCount,
    pendingLoansAmount,
    availableFundBalance,
  };
}
