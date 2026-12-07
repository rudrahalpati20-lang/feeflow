import { prisma } from '../lib/prisma.js';
import { sendPaymentReceiptEmail } from './emailService.js';
import { addMonths, PaymentPlanMode, validateStudentPaymentRequest } from './feeScheduleRules.js';

export class PaymentPolicyError extends Error {
  statusCode = 400;
  constructor(message: string) {
    super(message);
    this.name = 'PaymentPolicyError';
  }
}

export interface ProcessPaymentInput {
  studentId: string;
  amount: number;
  paymentMethod: 'CASH' | 'UPI' | 'BANK_TRANSFER' | 'ONLINE';
  transactionRef?: string;
  installmentId?: string;
  paymentDate?: string;
  notes?: string;
  recordedBy: string;
  paymentPlan?: PaymentPlanMode;
  enforceStudentPolicy?: boolean;
}

/**
 * Shared atomic payment processor: creates payment, allocates across installments,
 * generates sequential receipt, dismisses cleared reminders, and dispatches receipt email.
 */
export async function processStudentPayment(input: ProcessPaymentInput) {
  const student = await prisma.student.findUnique({
    where: { id: input.studentId },
    include: {
      course: true,
      installments: {
        orderBy: [{ semesterNumber: 'asc' }, { installmentNumber: 'asc' }],
      },
      payments: {
        where: { status: 'SUCCESS' },
        select: { amount: true },
      },
    },
  });

  if (!student) {
    return null;
  }

  if (input.enforceStudentPolicy) {
    const check = validateStudentPaymentRequest(student, {
      amount: input.amount,
      installmentId: input.installmentId,
      paymentPlan: input.paymentPlan,
    });
    if (!check.ok) {
      throw new PaymentPolicyError(check.error);
    }
  }

  const totalAgreed = student.totalAgreedFee;
  const previousTotalPaid = student.payments.reduce((sum, p) => sum + p.amount, 0);
  const newTotalPaid = previousTotalPaid + input.amount;
  const newRemainingBalance = Math.max(0, totalAgreed - newTotalPaid);

  const result = await prisma.$transaction(async (tx) => {
    const paymentDate = input.paymentDate ? new Date(input.paymentDate) : new Date();

    const newPayment = await tx.payment.create({
      data: {
        studentId: input.studentId,
        installmentId: input.installmentId || null,
        amount: input.amount,
        paymentMethod: input.paymentMethod,
        transactionRef:
          input.transactionRef ||
          (input.paymentMethod === 'CASH' ? 'CASH-COUNTER' : `TXN-${Date.now()}`),
        paymentDate,
        status: 'SUCCESS',
        recordedBy: input.recordedBy,
        notes: input.notes || '',
      },
    });

    let unallocated = input.amount;
    let clearedAnyInstallment = false;
    const unpaidInstallments = student.installments.filter((i) => i.status !== 'PAID');

    if (input.installmentId) {
      const target = unpaidInstallments.find((i) => i.id === input.installmentId);
      if (target) {
        const allocation = Math.min(unallocated, target.remainingAmount);
        const newPaid = target.paidAmount + allocation;
        const newRem = Math.max(0, target.amount - newPaid);
        if (newRem === 0) clearedAnyInstallment = true;
        await tx.feeInstallment.update({
          where: { id: target.id },
          data: {
            paidAmount: newPaid,
            remainingAmount: newRem,
            status: newRem === 0 ? 'PAID' : 'PARTIAL',
          },
        });
        unallocated -= allocation;
      }
    }

    for (const inst of unpaidInstallments) {
      if (unallocated <= 0) break;
      if (input.installmentId && inst.id === input.installmentId) continue;

      const allocation = Math.min(unallocated, inst.remainingAmount);
      const newPaid = inst.paidAmount + allocation;
      const newRem = Math.max(0, inst.amount - newPaid);
      if (newRem === 0) clearedAnyInstallment = true;

      await tx.feeInstallment.update({
        where: { id: inst.id },
        data: {
          paidAmount: newPaid,
          remainingAmount: newRem,
          status: newRem === 0 ? 'PAID' : 'PARTIAL',
        },
      });

      unallocated -= allocation;
    }

    // Enforce 3-Month Next-Due Rule: whenever an installment clears, set next unpaid dueDate = paymentDate + 3 months
    if (clearedAnyInstallment) {
      const nextUnpaid = await tx.feeInstallment.findFirst({
        where: { studentId: input.studentId, status: { not: 'PAID' } },
        orderBy: [{ semesterNumber: 'asc' }, { installmentNumber: 'asc' }],
      });
      if (nextUnpaid) {
        await tx.feeInstallment.update({
          where: { id: nextUnpaid.id },
          data: {
            dueDate: addMonths(paymentDate, 3),
            lateFine: 0,
            status: nextUnpaid.paidAmount > 0 ? 'PARTIAL' : 'PENDING',
          },
        });
      }
    }

    const year = new Date().getFullYear();
    const count = await tx.receipt.count();
    const seq = String(count + 1).padStart(4, '0');
    const receiptNumber = `REC-${year}-${seq}`;

    const receipt = await tx.receipt.create({
      data: {
        receiptNumber,
        paymentId: newPayment.id,
        studentId: input.studentId,
        amountPaid: input.amount,
        paymentMethod: input.paymentMethod,
        transactionRef: newPayment.transactionRef,
        totalFeeAtPayment: totalAgreed,
        totalPaidAtPayment: newTotalPaid,
        balanceRemaining: newRemainingBalance,
        notes: input.notes || '',
      },
    });

    if (newRemainingBalance === 0) {
      await tx.feeReminder.updateMany({
        where: { studentId: input.studentId, status: { not: 'DISMISSED' } },
        data: { status: 'DISMISSED' },
      });
    }

    return {
      payment: newPayment,
      receipt,
      balanceSummary: {
        totalAgreedFee: totalAgreed,
        totalPaidFee: newTotalPaid,
        balanceRemaining: newRemainingBalance,
      },
    };
  });

  sendPaymentReceiptEmail({
    studentEmail: student.email,
    studentName: `${student.firstName} ${student.lastName}`.trim(),
    rollNumber: student.rollNumber,
    admissionNumber: student.admissionNumber,
    courseName: student.course ? `${student.course.name} (${student.course.code})` : 'Academic Program',
    currentSemester: student.currentSemester,
    phone: student.phone,
    guardianName: student.guardianName,
    receiptNumber: result.receipt.receiptNumber,
    amountPaid: input.amount,
    paymentMethod: input.paymentMethod,
    transactionRef: result.receipt.transactionRef || 'N/A',
    balanceRemaining: result.balanceSummary.balanceRemaining,
    totalAgreedFee: result.balanceSummary.totalAgreedFee,
    totalPaidFee: result.balanceSummary.totalPaidFee,
    recordedBy: input.recordedBy,
    issuedAt: result.receipt.issuedAt,
    studentId: student.id,
  }).catch((err) => console.error('SendGrid payment email error:', err));

  return result;
}
