import { Router, Response } from 'express';
import { prisma } from '../lib/prisma.js';
import { authenticate, AuthenticatedRequest } from '../middleware/auth.js';
import { sendEmail } from '../utils/emailService.js';

const router = Router();

// GET /api/notifications/history (View email delivery history)
router.get('/history', authenticate, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const where: any = {};
    if (req.user?.role === 'STUDENT' && req.user.studentId) {
      where.studentId = req.user.studentId;
    }

    const emails = await prisma.emailNotification.findMany({
      where,
      include: {
        student: {
          select: {
            firstName: true,
            lastName: true,
            rollNumber: true,
            email: true,
          },
        },
      },
      orderBy: { sentAt: 'desc' },
      take: 50,
    });

    res.json(emails);
  } catch (error: any) {
    res.status(500).json({ error: 'Failed to fetch email logs' });
  }
});

// POST /api/notifications/test-send (Test SendGrid email connectivity)
router.post('/test-send', authenticate, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { toEmail } = req.body;
    const target = toEmail || req.user?.email || 'gepic3287@gmail.com';

    const result = await sendEmail({
      to: target,
      subject: 'Test Email Verification - CampusPay Academic ERP',
      html: `
        <div style="font-family: sans-serif; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
          <h2 style="color: #0f172a;">CampusPay SendGrid Integration Active</h2>
          <p>This is a live test email confirming that SendGrid API key and delivery pipeline are working successfully.</p>
          <p><strong>Sender:</strong> gepic3287@gmail.com</p>
          <p><strong>Timestamp:</strong> ${new Date().toISOString()}</p>
        </div>
      `,
      text: 'CampusPay SendGrid integration test email successful.',
      type: 'TICKET_NOTICE',
    });

    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
