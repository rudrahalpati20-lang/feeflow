import { Router, Response } from 'express';
import { prisma } from '../lib/prisma.js';
import { authenticate, requireAdmin, AuthenticatedRequest } from '../middleware/auth.js';
import { computeStudentPaymentPolicy } from '../utils/feeScheduleRules.js';

const router = Router();

// GET /api/dashboard/stats (Admin Dashboard)
router.get('/stats', authenticate, requireAdmin, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    // Total students
    const totalStudents = await prisma.student.count();

    // Total fees collected (from successful payments)
    const payments = await prisma.payment.findMany({
      where: { status: 'SUCCESS' },
      select: { amount: true, paymentDate: true, paymentMethod: true },
    });
    const totalCollected = payments.reduce((acc, curr) => acc + curr.amount, 0);

    // Total fee agreed across all students
    const students = await prisma.student.findMany({
      select: {
        id: true,
        totalAgreedFee: true,
        installments: {
          select: { amount: true, paidAmount: true, remainingAmount: true, status: true, dueDate: true },
        },
      },
    });

    const totalAgreedAll = students.reduce((sum, s) => sum + s.totalAgreedFee, 0);
    const totalPending = Math.max(0, totalAgreedAll - totalCollected);

    // Overdue calculations
    const now = new Date();
    let totalOverdue = 0;
    let overdueInstallmentsCount = 0;

    students.forEach((s) => {
      s.installments.forEach((inst) => {
        if (inst.status !== 'PAID' && new Date(inst.dueDate) < now) {
          totalOverdue += inst.remainingAmount;
          overdueInstallmentsCount++;
        }
      });
    });

    // Recent payments (latest 8)
    const recentPayments = await prisma.payment.findMany({
      take: 8,
      orderBy: { paymentDate: 'desc' },
      include: {
        student: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            rollNumber: true,
            course: { select: { code: true, name: true } },
          },
        },
        receipt: { select: { receiptNumber: true } },
      },
    });

    // Recent 6 Months Payment Trend
    const monthlyTrends: { [key: string]: number } = {};
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setMonth(d.getMonth() - i);
      const key = d.toLocaleString('en-US', { month: 'short' });
      monthlyTrends[key] = 0;
    }

    payments.forEach((p) => {
      const pDate = new Date(p.paymentDate);
      const key = pDate.toLocaleString('en-US', { month: 'short' });
      if (monthlyTrends[key] !== undefined) {
        monthlyTrends[key] += p.amount;
      }
    });

    const collectionTrend = Object.keys(monthlyTrends).map((month) => ({
      month,
      collected: monthlyTrends[month],
    }));

    // Payment Method Breakdown
    const methodCounts: { [method: string]: number } = {
      CASH: 0,
      UPI: 0,
      BANK_TRANSFER: 0,
      ONLINE: 0,
    };
    payments.forEach((p) => {
      if (methodCounts[p.paymentMethod] !== undefined) {
        methodCounts[p.paymentMethod] += p.amount;
      }
    });

    // Course-wise distribution
    const courses = await prisma.course.findMany({
      include: {
        students: {
          include: {
            payments: { where: { status: 'SUCCESS' } },
          },
        },
      },
    });

    const courseBreakdown = courses.map((c) => {
      const collected = c.students.reduce(
        (sum, s) => sum + s.payments.reduce((pSum, p) => pSum + p.amount, 0),
        0
      );
      const totalEnrolled = c.students.length;
      return {
        id: c.id,
        code: c.code,
        name: c.name,
        studentsCount: totalEnrolled,
        collected,
      };
    });

    res.json({
      totalStudents,
      totalCollected,
      totalPending,
      totalOverdue,
      overdueInstallmentsCount,
      collectionTrend,
      paymentMethods: Object.entries(methodCounts).map(([method, amount]) => ({
        method,
        amount,
      })),
      courseBreakdown,
      recentPayments,
    });
  } catch (error: any) {
    console.error('Error fetching dashboard stats:', error);
    res.status(500).json({ error: 'Failed to fetch dashboard statistics' });
  }
});

// GET /api/dashboard/student (Student Personal Portal Dashboard)
router.get('/student', authenticate, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    if (!req.user || !req.user.studentId) {
      res.status(403).json({ error: 'Student profile not linked to user account' });
      return;
    }

    const studentId = req.user.studentId;

    const student = await prisma.student.findUnique({
      where: { id: studentId },
      include: {
        course: true,
        installments: {
          orderBy: [{ semesterNumber: 'asc' }, { installmentNumber: 'asc' }],
        },
        payments: {
          orderBy: { paymentDate: 'desc' },
          include: { receipt: true },
        },
        receipts: {
          orderBy: { issuedAt: 'desc' },
        },
        reminders: {
          where: { status: { not: 'DISMISSED' } },
          orderBy: { dueDate: 'asc' },
        },
      },
    });

    if (!student) {
      res.status(404).json({ error: 'Student not found' });
      return;
    }

    const totalAgreed = student.totalAgreedFee;
    const totalPaid = student.payments
      .filter((p) => p.status === 'SUCCESS')
      .reduce((sum, p) => sum + p.amount, 0);
    const balanceRemaining = Math.max(0, totalAgreed - totalPaid);

    // Find next pending or overdue installment
    const now = new Date();
    const pendingInstallments = student.installments.filter((i) => i.status !== 'PAID');
    const nextDueInstallment = pendingInstallments[0] || null;

    res.json({
      student,
      summary: {
        totalAgreedFee: totalAgreed,
        totalPaidFee: totalPaid,
        balanceRemaining,
        nextDueInstallment,
        pendingInstallmentsCount: pendingInstallments.length,
      },
      paymentPolicy: computeStudentPaymentPolicy(student),
    });
  } catch (error: any) {
    console.error('Error fetching student dashboard:', error);
    res.status(500).json({ error: 'Failed to fetch student dashboard details' });
  }
});

export default router;
