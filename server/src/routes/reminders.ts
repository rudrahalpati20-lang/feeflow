import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { authenticate, requireAdmin, AuthenticatedRequest } from '../middleware/auth.js';
import { sendFeeReminderEmail } from '../utils/emailService.js';

const router = Router();

// GET /api/reminders/pending (List of pending fees with due date tracking & overdue status)
router.get('/pending', authenticate, requireAdmin, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { status = 'all', courseId } = req.query as Record<string, string>;
    const now = new Date();

    const where: any = {
      status: { not: 'PAID' },
    };

    if (courseId && courseId !== 'all') {
      where.student = { courseId };
    }

    const installments = await prisma.feeInstallment.findMany({
      where,
      include: {
        student: {
          include: { course: true },
        },
      },
      orderBy: { dueDate: 'asc' },
    });

    const items = installments.map((inst) => {
      const dueDate = new Date(inst.dueDate);
      const isOverdue = dueDate < now;
      const diffTime = Math.abs(dueDate.getTime() - now.getTime());
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

      return {
        id: inst.id,
        installmentId: inst.id,
        studentId: inst.studentId,
        studentName: `${inst.student.firstName} ${inst.student.lastName}`,
        rollNumber: inst.student.rollNumber,
        email: inst.student.email,
        phone: inst.student.phone,
        guardianName: inst.student.guardianName,
        guardianPhone: inst.student.guardianPhone,
        courseCode: inst.student.course.code,
        courseName: inst.student.course.name,
        semesterNumber: inst.semesterNumber,
        title: inst.title,
        dueDate: inst.dueDate,
        amount: inst.amount,
        paidAmount: inst.paidAmount,
        remainingAmount: inst.remainingAmount,
        installmentStatus: inst.status,
        isOverdue,
        daysOverdue: isOverdue ? diffDays : 0,
        daysUntilDue: isOverdue ? 0 : diffDays,
        overdueLevel: isOverdue ? (diffDays > 30 ? 'CRITICAL' : diffDays > 14 ? 'HIGH' : 'MEDIUM') : 'NORMAL',
      };
    });

    const filtered =
      status === 'overdue'
        ? items.filter((i) => i.isOverdue)
        : status === 'upcoming'
        ? items.filter((i) => !i.isOverdue)
        : items;

    res.json(filtered);
  } catch (error: any) {
    console.error('Error fetching pending reminders:', error);
    res.status(500).json({ error: 'Failed to fetch pending fees list' });
  }
});

// POST /api/reminders/send (Send reminder to single student)
router.post('/send', authenticate, requireAdmin, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { studentId, installmentId, channel = 'EMAIL', customMessage } = req.body;

    const student = await prisma.student.findUnique({
      where: { id: studentId },
      include: {
        installments: installmentId ? { where: { id: installmentId } } : { where: { status: { not: 'PAID' } } },
        course: true,
      },
    });

    if (!student) {
      res.status(404).json({ error: 'Student not found' });
      return;
    }

    const pendingAmount = student.installments.reduce((sum, i) => sum + i.remainingAmount, 0);
    const earliestDueDate = student.installments[0]?.dueDate || new Date();

    const title = `Fee Payment Reminder: Pending Dues for ${student.course.code}`;
    const defaultMsg = `Dear ${student.firstName}, this is an official reminder that fee dues of INR ${pendingAmount.toLocaleString('en-IN')} are outstanding for your academic enrollment. Please remit before ${new Date(earliestDueDate).toLocaleDateString('en-IN')}.`;

    const reminder = await prisma.feeReminder.create({
      data: {
        studentId: student.id,
        installmentId: installmentId || null,
        title,
        message: customMessage || defaultMsg,
        pendingAmount,
        dueDate: earliestDueDate,
        channel,
        status: 'SENT',
        sentAt: new Date(),
      },
    });

    // Send Real SendGrid Fee Reminder Email
    sendFeeReminderEmail({
      studentEmail: student.email,
      studentName: `${student.firstName} ${student.lastName}`,
      courseCode: student.course.code,
      pendingAmount,
      dueDate: earliestDueDate,
      installmentTitle: student.installments[0]?.title || 'Tuition Fee Installment',
      studentId: student.id,
    }).catch((err) => console.error('SendGrid reminder email error:', err));

    res.status(201).json({
      message: `Reminder sent successfully via ${channel}`,
      reminder,
    });
  } catch (error: any) {
    console.error('Error sending reminder:', error);
    res.status(500).json({ error: 'Failed to send reminder' });
  }
});

// POST /api/reminders/bulk (Send bulk reminders to all overdue students)
router.post('/bulk', authenticate, requireAdmin, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { channel = 'EMAIL', daysOverdueMin = 1 } = req.body;
    const now = new Date();

    const overdueInstallments = await prisma.feeInstallment.findMany({
      where: {
        status: { not: 'PAID' },
        dueDate: { lt: now },
      },
      include: {
        student: { include: { course: true } },
      },
    });

    let count = 0;
    for (const inst of overdueInstallments) {
      const diffTime = Math.abs(inst.dueDate.getTime() - now.getTime());
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

      if (diffDays >= daysOverdueMin) {
        await prisma.feeReminder.create({
          data: {
            studentId: inst.studentId,
            installmentId: inst.id,
            title: `URGENT: Overdue Fee Notice - ${inst.title}`,
            message: `Dear ${inst.student.firstName}, your fee installment "${inst.title}" of INR ${inst.remainingAmount} is overdue by ${diffDays} days. Please clear it immediately to avoid exam debarment.`,
            pendingAmount: inst.remainingAmount,
            dueDate: inst.dueDate,
            channel,
            status: 'SENT',
            sentAt: new Date(),
          },
        });

        // Send real email via SendGrid
        sendFeeReminderEmail({
          studentEmail: inst.student.email,
          studentName: `${inst.student.firstName} ${inst.student.lastName}`,
          courseCode: inst.student.course.code,
          pendingAmount: inst.remainingAmount,
          dueDate: inst.dueDate,
          installmentTitle: inst.title,
          studentId: inst.studentId,
        }).catch((e) => console.error('Bulk SendGrid error:', e));

        count++;
      }
    }

    res.json({
      message: `Bulk reminders sent to ${count} students successfully.`,
      dispatchedCount: count,
    });
  } catch (error: any) {
    res.status(500).json({ error: 'Failed to process bulk reminders' });
  }
});

// GET /api/reminders/history
router.get('/history', authenticate, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const where: any = {};
    if (req.user?.role === 'STUDENT' && req.user.studentId) {
      where.studentId = req.user.studentId;
    }

    const reminders = await prisma.feeReminder.findMany({
      where,
      include: {
        student: {
          select: {
            firstName: true,
            lastName: true,
            rollNumber: true,
            course: { select: { code: true } },
          },
        },
      },
      orderBy: { sentAt: 'desc' },
      take: 50,
    });

    res.json(reminders);
  } catch (error: any) {
    res.status(500).json({ error: 'Failed to fetch reminder history' });
  }
});

export default router;
