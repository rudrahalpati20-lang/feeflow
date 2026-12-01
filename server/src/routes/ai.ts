import { Router, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { authenticate, AuthenticatedRequest } from '../middleware/auth.js';
import { analyzeAndReplyStudentQuery } from '../utils/aiService.js';
import { sendSupportTicketNotification } from '../utils/emailService.js';

const router = Router();

const querySchema = z.object({
  query: z.string().min(2, 'Please enter a valid question or inquiry'),
});

// POST /api/ai/query (Submit student question -> AI polishes, auto-replies, creates ticket & emails)
router.post('/query', authenticate, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const parseResult = querySchema.safeParse(req.body);
    if (!parseResult.success) {
      res.status(400).json({ error: parseResult.error.errors[0].message });
      return;
    }

    const { query } = parseResult.data;

    // Must be a student
    if (!req.user?.studentId) {
      res.status(403).json({ error: 'AI Student Assistant is only available for student accounts.' });
      return;
    }

    const student = await prisma.student.findUnique({
      where: { id: req.user.studentId },
      include: {
        course: true,
        installments: { orderBy: [{ semesterNumber: 'asc' }, { installmentNumber: 'asc' }] },
        payments: {
          where: { status: 'SUCCESS' },
          orderBy: { paymentDate: 'desc' },
          include: { receipt: true },
        },
      },
    });

    if (!student) {
      res.status(404).json({ error: 'Student record not found.' });
      return;
    }

    const totalAgreed = student.totalAgreedFee;
    const totalPaid = student.payments.reduce((sum, p) => sum + p.amount, 0);
    const remainingBalance = Math.max(0, totalAgreed - totalPaid);

    const studentContext = {
      id: student.id,
      name: `${student.firstName} ${student.lastName}`,
      rollNumber: student.rollNumber,
      admissionNumber: student.admissionNumber,
      courseCode: student.course.code,
      courseName: student.course.name,
      currentSemester: student.currentSemester,
      totalAgreedFee: totalAgreed,
      totalPaid,
      remainingBalance,
      installments: student.installments,
      recentPayments: student.payments.map((p) => ({
        amount: p.amount,
        paymentMethod: p.paymentMethod,
        paymentDate: p.paymentDate,
        receiptNumber: p.receipt?.receiptNumber,
      })),
    };

    // Analyze with AI (now async – uses Groq LLaMA)
    const analysis = await analyzeAndReplyStudentQuery(query, studentContext);

    // Generate Ticket Number
    const count = await prisma.supportTicket.count();
    const year = new Date().getFullYear();
    const seq = String(count + 1).padStart(4, '0');
    const ticketNumber = `CP-TKT-${year}-${seq}`;

    // Create Support Ticket in database
    const ticket = await prisma.supportTicket.create({
      data: {
        ticketNumber,
        studentId: student.id,
        studentQuery: query,
        aiPolishedQuery: analysis.polishedQuery,
        aiAutoReply: analysis.autoReply,
        category: analysis.category,
        priority: analysis.priority,
        status: analysis.requiresEscalation ? 'ESCALATED' : 'AUTO_ANSWERED',
      },
    });

    // Send Real Email Notification via SendGrid (auto-reply to student + alert to admin)
    sendSupportTicketNotification({
      ticketNumber,
      studentName: `${student.firstName} ${student.lastName}`,
      studentEmail: student.email,
      rollNumber: student.rollNumber,
      studentQuery: query,
      aiPolishedQuery: analysis.polishedQuery,
      aiAutoReply: analysis.autoReply,
      studentId: student.id,
    }).catch((err) => console.error('SendGrid ticket email error:', err));

    res.json({
      ticket,
      polishedQuery: analysis.polishedQuery,
      autoReply: analysis.autoReply,
      category: analysis.category,
      priority: analysis.priority,
      status: ticket.status,
    });
  } catch (error: any) {
    console.error('Error processing AI query:', error);
    res.status(500).json({ error: 'Failed to process AI support inquiry' });
  }
});

// GET /api/ai/tickets (Fetch tickets history)
router.get('/tickets', authenticate, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const where: any = {};
    if (req.user?.role === 'STUDENT' && req.user.studentId) {
      where.studentId = req.user.studentId;
    }

    const tickets = await prisma.supportTicket.findMany({
      where,
      include: {
        student: {
          select: {
            firstName: true,
            lastName: true,
            rollNumber: true,
            email: true,
            course: { select: { code: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    res.json(tickets);
  } catch (error: any) {
    res.status(500).json({ error: 'Failed to fetch support tickets' });
  }
});

export default router;
