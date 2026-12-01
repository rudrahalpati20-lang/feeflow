import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { authenticate, AuthenticatedRequest } from '../middleware/auth.js';
import { sendPaymentReceiptEmail } from '../utils/emailService.js';

const router = Router();

const paymentSchema = z.object({
  studentId: z.string().uuid('Valid Student ID is required'),
  amount: z.number().positive('Payment amount must be greater than 0'),
  paymentMethod: z.enum(['CASH', 'UPI', 'BANK_TRANSFER', 'ONLINE']),
  transactionRef: z.string().optional(),
  installmentId: z.string().uuid().optional(),
  paymentDate: z.string().optional(),
  notes: z.string().optional(),
});

// GET /api/payments
router.get('/', authenticate, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const {
      studentId,
      paymentMethod,
      startDate,
      endDate,
      search,
      page = '1',
      limit = '10',
    } = req.query as Record<string, string>;

    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10)));
    const skip = (pageNum - 1) * limitNum;

    const where: any = { status: 'SUCCESS' };

    // If user is a student, only let them see their own payments
    if (req.user?.role === 'STUDENT' && req.user.studentId) {
      where.studentId = req.user.studentId;
    } else if (studentId && studentId !== 'all') {
      where.studentId = studentId;
    }

    if (paymentMethod && paymentMethod !== 'all') {
      where.paymentMethod = paymentMethod;
    }

    if (startDate || endDate) {
      where.paymentDate = {};
      if (startDate) where.paymentDate.gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        where.paymentDate.lte = end;
      }
    }

    if (search && search.trim()) {
      where.OR = [
        { transactionRef: { contains: search.trim() } },
        { student: { firstName: { contains: search.trim() } } },
        { student: { lastName: { contains: search.trim() } } },
        { student: { rollNumber: { contains: search.trim() } } },
        { receipt: { receiptNumber: { contains: search.trim() } } },
      ];
    }

    const [total, payments] = await Promise.all([
      prisma.payment.count({ where }),
      prisma.payment.findMany({
        where,
        include: {
          student: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              rollNumber: true,
              admissionNumber: true,
              course: { select: { code: true, name: true } },
            },
          },
          installment: {
            select: { id: true, title: true, semesterNumber: true },
          },
          receipt: {
            select: { id: true, receiptNumber: true, balanceRemaining: true, issuedAt: true },
          },
        },
        orderBy: { paymentDate: 'desc' },
        skip,
        take: limitNum,
      }),
    ]);

    res.json({
      data: payments,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error: any) {
    console.error('Error fetching payments:', error);
    res.status(500).json({ error: 'Failed to fetch payments' });
  }
});

// POST /api/payments (Record payment, allocate to installments, compute remaining, generate receipt)
router.post('/', authenticate, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const data = paymentSchema.parse(req.body);

    // If student user is initiating self-payment, ensure studentId matches
    if (req.user?.role === 'STUDENT') {
      if (req.user.studentId !== data.studentId) {
        res.status(403).json({ error: 'Unauthorized to make payment for another student.' });
        return;
      }
    }

    const student = await prisma.student.findUnique({
      where: { id: data.studentId },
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
      res.status(404).json({ error: 'Student not found' });
      return;
    }

    const totalAgreed = student.totalAgreedFee;
    const previousTotalPaid = student.payments.reduce((sum, p) => sum + p.amount, 0);
    const newTotalPaid = previousTotalPaid + data.amount;
    const newRemainingBalance = Math.max(0, totalAgreed - newTotalPaid);

    // Database transaction to apply payment, update installments, and generate receipt
    const result = await prisma.$transaction(async (tx) => {
      // 1. Record the Payment
      const recordedBy = req.user?.role === 'ADMIN' ? `Admin (${req.user.name})` : `Online Self-Pay (${req.user?.name || 'Student'})`;
      const paymentDate = data.paymentDate ? new Date(data.paymentDate) : new Date();

      const newPayment = await tx.payment.create({
        data: {
          studentId: data.studentId,
          installmentId: data.installmentId || null,
          amount: data.amount,
          paymentMethod: data.paymentMethod,
          transactionRef: data.transactionRef || (data.paymentMethod === 'CASH' ? 'CASH-COUNTER' : `TXN-${Date.now()}`),
          paymentDate,
          status: 'SUCCESS',
          recordedBy,
          notes: data.notes || '',
        },
      });

      // 2. Allocate payment to installments
      let unallocated = data.amount;
      const unpaidInstallments = student.installments.filter((i) => i.status !== 'PAID');

      // If specific installment selected, prioritize it
      if (data.installmentId) {
        const target = unpaidInstallments.find((i) => i.id === data.installmentId);
        if (target) {
          const allocation = Math.min(unallocated, target.remainingAmount);
          const newPaid = target.paidAmount + allocation;
          const newRem = Math.max(0, target.amount - newPaid);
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

      // Distribute any remaining amount sequentially
      for (const inst of unpaidInstallments) {
        if (unallocated <= 0) break;
        if (data.installmentId && inst.id === data.installmentId) continue;

        const allocation = Math.min(unallocated, inst.remainingAmount);
        const newPaid = inst.paidAmount + allocation;
        const newRem = Math.max(0, inst.amount - newPaid);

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

      // 3. Generate unique Receipt Number
      // Count total receipts to generate sequential number: REC-2026-0001
      const year = new Date().getFullYear();
      const count = await tx.receipt.count();
      const seq = String(count + 1).padStart(4, '0');
      const receiptNumber = `REC-${year}-${seq}`;

      // 4. Create Receipt Record
      const receipt = await tx.receipt.create({
        data: {
          receiptNumber,
          paymentId: newPayment.id,
          studentId: data.studentId,
          amountPaid: data.amount,
          paymentMethod: data.paymentMethod,
          transactionRef: newPayment.transactionRef,
          totalFeeAtPayment: totalAgreed,
          totalPaidAtPayment: newTotalPaid,
          balanceRemaining: newRemainingBalance,
          notes: data.notes || '',
        },
      });

      // 5. Update or dismiss overdue reminders if balance cleared or decreased
      if (newRemainingBalance === 0) {
        await tx.feeReminder.updateMany({
          where: { studentId: data.studentId, status: { not: 'DISMISSED' } },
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

    // Send Real SendGrid Payment Receipt Email
    sendPaymentReceiptEmail({
      studentEmail: student.email,
      studentName: `${student.firstName} ${student.lastName}`,
      rollNumber: student.rollNumber,
      receiptNumber: result.receipt.receiptNumber,
      amountPaid: data.amount,
      paymentMethod: data.paymentMethod,
      transactionRef: result.receipt.transactionRef || 'N/A',
      balanceRemaining: result.balanceSummary.balanceRemaining,
      studentId: student.id,
    }).catch((err) => console.error('SendGrid payment email error:', err));

    res.status(201).json(result);
  } catch (error: any) {
    console.error('Error processing payment:', error);
    if (error.errors) {
      res.status(400).json({ error: error.errors[0].message });
      return;
    }
    res.status(500).json({ error: 'Failed to process payment' });
  }
});

export default router;
