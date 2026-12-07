export type PaymentPlanMode = 'INSTALLMENT' | 'ANNUAL_1_YEAR';

export function addMonths(date: Date, months: number): Date {
  const next = new Date(date);
  next.setMonth(next.getMonth() + months);
  return next;
}

/**
 * Window (in days) before an upcoming dueDate during which the next installment unlocks for payment.
 * Once an installment is cleared, the next installment's dueDate moves to +3 months (~90 days),
 * keeping it locked until within 30 days of dueDate (unless student opts for 1-Year Annual Fee).
 */
const UNLOCK_BEFORE_DUE_DAYS = 30;

export interface StudentPolicySummary {
  activeSemester: number;
  currentInstallmentId: string | null;
  currentInstallmentTitle: string | null;
  isCurrentInstallmentLocked: boolean;
  unlockDate: string | null;
  nextDueDate: string | null;
  lockReason: string | null;
  currentSemRemaining: number;
  unlockedInstallmentAmount: number;
  annualOneYearAmount: number;
  installmentStates: Record<
    string,
    {
      unlocked: boolean;
      lockedBySemester: boolean;
      lockedByCooldown: boolean;
      unlocksOn: string | null;
      reason: string | null;
    }
  >;
}

export function computeStudentPaymentPolicy(student: any, now: Date = new Date()): StudentPolicySummary {
  const installments = [...(student.installments || [])].sort(
    (a, b) => a.semesterNumber - b.semesterNumber || a.installmentNumber - b.installmentNumber
  );
  const unpaid = installments.filter((i) => i.status !== 'PAID' && (i.remainingAmount || 0) > 0);
  const totalPaid = (student.payments || []).reduce((s: number, p: any) => s + p.amount, 0);
  const balanceRemaining = Math.max(0, (student.totalAgreedFee || 0) - totalPaid);

  const activeSemester = unpaid[0]?.semesterNumber ?? (student.currentSemester || 1);
  const currentInst = unpaid[0] || null;
  const unlockCutoff = new Date(now.getTime() + UNLOCK_BEFORE_DUE_DAYS * 24 * 60 * 60 * 1000);

  const installmentStates: StudentPolicySummary['installmentStates'] = {};

  for (const inst of installments) {
    if (inst.status === 'PAID' || (inst.remainingAmount || 0) <= 0) {
      installmentStates[inst.id] = {
        unlocked: false,
        lockedBySemester: false,
        lockedByCooldown: false,
        unlocksOn: null,
        reason: 'Already paid',
      };
      continue;
    }

    const due = new Date(inst.dueDate);
    const lockedBySemester = inst.semesterNumber > activeSemester;
    const isFirstUnpaid = currentInst && inst.id === currentInst.id;
    const lockedByCooldown = !isFirstUnpaid || due > unlockCutoff;

    // Unlock date is max(today, dueDate - 30 days) for display clarity, or exact dueDate if waiting 3 months
    const unlocksOnDate = due > unlockCutoff ? due.toISOString() : null;

    let reason: string | null = null;
    if (lockedBySemester) {
      reason = `Locked until Semester ${activeSemester} dues clear & ${due.toLocaleDateString('en-IN')} arrives (or pay 1-Year Annual Fee)`;
    } else if (!isFirstUnpaid) {
      reason = `Complete "${currentInst?.title}" first (next installment opens in 3-month cycle)`;
    } else if (lockedByCooldown) {
      reason = `3-month payment window opens on ${due.toLocaleDateString('en-IN')} (or pay 1-Year Annual Fee now)`;
    }

    installmentStates[inst.id] = {
      unlocked: !lockedBySemester && isFirstUnpaid && !lockedByCooldown,
      lockedBySemester,
      lockedByCooldown,
      unlocksOn: unlocksOnDate,
      reason,
    };
  }

  const currentState = currentInst ? installmentStates[currentInst.id] : null;
  const currentSemRemaining = unpaid
    .filter((i) => i.semesterNumber === activeSemester)
    .reduce((s, i) => s + (i.remainingAmount || 0), 0);

  // Annual 1-Year Fee = unpaid installments covering 2 semesters (activeSemester & activeSemester + 1)
  const twoSemUnpaidSum = unpaid
    .filter((i) => i.semesterNumber <= activeSemester + 1)
    .reduce((s, i) => s + (i.remainingAmount || 0), 0);

  const hasNextSemInstallments = unpaid.some((i) => i.semesterNumber === activeSemester + 1);
  const perSemCourseFee = student.course
    ? (student.course.semesterFee || 0) +
      (student.course.examFeePerSem || 0) +
      (student.course.libraryFeePerSem || 0) +
      (student.hostelOpted ? student.course.hostelFeePerSem || 18000 : 0) +
      (student.transportOpted ? student.busFeePerSem || 6000 : 0)
    : 40000;

  const annualOneYearAmount = hasNextSemInstallments
    ? Math.min(balanceRemaining, twoSemUnpaidSum)
    : Math.min(balanceRemaining, currentSemRemaining + perSemCourseFee);

  const unlockedInstallmentAmount =
    currentInst && currentState?.unlocked ? currentInst.remainingAmount : 0;

  const noInstallmentButBalance = !currentInst && balanceRemaining > 0;
  const isCurrentInstallmentLocked = Boolean(
    (currentInst && !currentState?.unlocked) || noInstallmentButBalance
  );
  const lockReason = noInstallmentButBalance
    ? 'Current scheduled installment cleared. Pay 1-Year Annual Fee to settle upcoming semesters.'
    : currentState?.reason || null;

  return {
    activeSemester,
    currentInstallmentId: currentInst?.id || null,
    currentInstallmentTitle: currentInst?.title || null,
    isCurrentInstallmentLocked,
    unlockDate: currentInst && currentState?.lockedByCooldown ? new Date(currentInst.dueDate).toISOString() : null,
    nextDueDate: currentInst ? new Date(currentInst.dueDate).toISOString() : null,
    lockReason,
    currentSemRemaining,
    unlockedInstallmentAmount,
    annualOneYearAmount,
    installmentStates,
  };
}

export function validateStudentPaymentRequest(
  student: any,
  input: { amount: number; installmentId?: string; paymentPlan?: PaymentPlanMode }
): { ok: true; plan: PaymentPlanMode } | { ok: false; error: string } {
  const policy = computeStudentPaymentPolicy(student);
  const plan: PaymentPlanMode = input.paymentPlan === 'ANNUAL_1_YEAR' ? 'ANNUAL_1_YEAR' : 'INSTALLMENT';

  if (policy.annualOneYearAmount <= 0 && !policy.currentInstallmentId) {
    return { ok: false, error: 'All academic fees are already 100% cleared.' };
  }

  if (plan === 'ANNUAL_1_YEAR') {
    if (input.amount < Math.min(policy.annualOneYearAmount, 1)) {
      return { ok: false, error: 'Invalid 1-Year Annual Fee payment amount.' };
    }
    if (Math.abs(input.amount - policy.annualOneYearAmount) > 5 && input.amount < policy.annualOneYearAmount) {
      return {
        ok: false,
        error: `1-Year Annual Plan requires paying the full 1-year fee of ₹${policy.annualOneYearAmount.toLocaleString('en-IN')}.`,
      };
    }
    return { ok: true, plan };
  }

  // Standard Installment Mode: enforce 3-month cooling lock & next-semester block
  const targetId = input.installmentId || policy.currentInstallmentId;
  if (!targetId) {
    return { ok: false, error: 'No pending installment found to pay.' };
  }

  const state = policy.installmentStates[targetId];
  if (!state) {
    return { ok: false, error: 'Selected installment does not exist.' };
  }

  if (!state.unlocked) {
    return {
      ok: false,
      error:
        state.reason ||
        `This installment is locked until the 3-month payment date arrives. Choose "Pay 1-Year Annual Fee" to pay for the full year instead.`,
    };
  }

  // Prevent regular payment from overflowing into next semester / locked installments
  const maxAllowedWithoutAnnual = policy.unlockedInstallmentAmount;
  if (input.amount > maxAllowedWithoutAnnual + 1) {
    return {
      ok: false,
      error: `Only ₹${maxAllowedWithoutAnnual.toLocaleString(
        'en-IN'
      )} is unlocked in the current installment. Next installment/semester unlocks after 3 months — or switch to "Pay 1-Year Annual Fee (₹${policy.annualOneYearAmount.toLocaleString(
        'en-IN'
      )})".`,
    };
  }

  return { ok: true, plan };
}
