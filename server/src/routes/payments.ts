import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { authenticate, AuthenticatedRequest } from '../middleware/auth.js';
import { PaymentPolicyError, processStudentPayment } from '../utils/paymentProcessor.js';

const router = Router();

const paymentSchema = z.object({
  studentId: z.string().uuid('Valid Student ID is required'),
  amount: z.number().positive('Payment amount must be greater than 0'),
  paymentMethod: z.enum(['CASH', 'UPI', 'BANK_TRANSFER', 'ONLINE']),
  transactionRef: z.string().optional(),
  installmentId: z.string().uuid().optional(),
  paymentDate: z.string().optional(),
  notes: z.string().optional(),
  paymentPlan: z.enum(['INSTALLMENT', 'ANNUAL_1_YEAR']).optional(),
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

    const recordedBy =
      req.user?.role === 'ADMIN' || req.user?.role === 'PRINCIPAL' || req.user?.role === 'STAFF'
        ? `${req.user.role} (${req.user.name})`
        : `Online Self-Pay (${req.user?.name || 'Student'})`;

    const result = await processStudentPayment({
      ...data,
      recordedBy,
      enforceStudentPolicy: req.user?.role === 'STUDENT',
    });

    if (!result) {
      res.status(404).json({ error: 'Student not found' });
      return;
    }

    res.status(201).json(result);
  } catch (error: any) {
    if (error instanceof PaymentPolicyError) {
      res.status(400).json({ error: error.message });
      return;
    }
    console.error('Error processing payment:', error);
    if (error.errors) {
      res.status(400).json({ error: error.errors[0].message });
      return;
    }
    res.status(500).json({ error: 'Failed to process payment' });
  }
});

export default router;
