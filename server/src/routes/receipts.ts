import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma.js';
import { authenticate, AuthenticatedRequest } from '../middleware/auth.js';
import { generateReceiptPdfStream } from '../utils/receiptGenerator.js';

const router = Router();

// GET /api/receipts
router.get('/', authenticate, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { search, studentId, page = '1', limit = '10' } = req.query as Record<string, string>;

    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10)));
    const skip = (pageNum - 1) * limitNum;

    const where: any = {};

    // Student role restriction
    if (req.user?.role === 'STUDENT' && req.user.studentId) {
      where.studentId = req.user.studentId;
    } else if (studentId && studentId !== 'all') {
      where.studentId = studentId;
    }

    if (search && search.trim()) {
      where.OR = [
        { receiptNumber: { contains: search.trim() } },
        { transactionRef: { contains: search.trim() } },
        { student: { firstName: { contains: search.trim() } } },
        { student: { lastName: { contains: search.trim() } } },
        { student: { rollNumber: { contains: search.trim() } } },
      ];
    }

    const [total, receipts] = await Promise.all([
      prisma.receipt.count({ where }),
      prisma.receipt.findMany({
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
          payment: {
            select: {
              id: true,
              paymentMethod: true,
              paymentDate: true,
              recordedBy: true,
              installment: { select: { title: true } },
            },
          },
        },
        orderBy: { issuedAt: 'desc' },
        skip,
        take: limitNum,
      }),
    ]);

    res.json({
      data: receipts,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error: any) {
    console.error('Error fetching receipts:', error);
    res.status(500).json({ error: 'Failed to fetch receipts' });
  }
});

// GET /api/receipts/:id
router.get('/:id', authenticate, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const receipt = await prisma.receipt.findUnique({
      where: { id: req.params.id },
      include: {
        student: {
          include: { course: true },
        },
        payment: {
          include: { installment: true },
        },
      },
    });

    if (!receipt) {
      res.status(404).json({ error: 'Receipt not found' });
      return;
    }

    // Role check: student can only view their own receipt
    if (req.user?.role === 'STUDENT' && req.user.studentId !== receipt.studentId) {
      res.status(403).json({ error: 'Unauthorized to view this receipt.' });
      return;
    }

    res.json(receipt);
  } catch (error: any) {
    res.status(500).json({ error: 'Failed to fetch receipt details' });
  }
});

// GET /api/receipts/:id/pdf (Download printable official PDF receipt)
router.get('/:id/pdf', authenticate, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const receipt = await prisma.receipt.findUnique({
      where: { id: req.params.id },
      include: {
        student: {
          include: { course: true },
        },
        payment: {
          include: { installment: true },
        },
      },
    });

    if (!receipt) {
      res.status(404).json({ error: 'Receipt not found' });
      return;
    }

    if (req.user?.role === 'STUDENT' && req.user.studentId !== receipt.studentId) {
      res.status(403).json({ error: 'Unauthorized to download this receipt' });
      return;
    }

    const doc = generateReceiptPdfStream({
      receiptNumber: receipt.receiptNumber,
      issuedAt: receipt.issuedAt,
      student: {
        name: `${receipt.student.firstName} ${receipt.student.lastName}`,
        rollNumber: receipt.student.rollNumber,
        admissionNumber: receipt.student.admissionNumber,
        courseName: receipt.student.course.name,
        currentSemester: receipt.student.currentSemester,
        email: receipt.student.email,
        phone: receipt.student.phone,
        guardianName: receipt.student.guardianName,
      },
      payment: {
        amountPaid: receipt.amountPaid,
        paymentMethod: receipt.paymentMethod,
        transactionRef: receipt.transactionRef,
        paymentDate: receipt.payment.paymentDate,
        recordedBy: receipt.payment.recordedBy,
        installmentTitle: receipt.payment.installment?.title,
      },
      balance: {
        totalFee: receipt.totalFeeAtPayment,
        totalPaid: receipt.totalPaidAtPayment,
        remainingBalance: receipt.balanceRemaining,
      },
      notes: receipt.notes,
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${receipt.receiptNumber}_Fee_Receipt.pdf"`
    );

    doc.pipe(res);
  } catch (error: any) {
    console.error('Error generating PDF:', error);
    res.status(500).json({ error: 'Failed to generate PDF receipt' });
  }
});

export default router;
