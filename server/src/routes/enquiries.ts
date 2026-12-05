import { Router, Request, Response } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { authenticate, requireAdmin, AuthenticatedRequest } from '../middleware/auth.js';
import { sendEnquiryResponseEmail, sendEmail } from '../utils/emailService.js';

const router = Router();
const upload = multer({ limits: { fileSize: 10 * 1024 * 1024 } }); // 10MB limit

function cleanEmail(raw: string): string {
  if (!raw) return '';
  const match = raw.match(/<([^>]+)>/);
  if (match) return match[1].toLowerCase().trim();
  return raw.replace(/["']/g, '').toLowerCase().trim();
}

function extractSenderName(raw: string): string {
  if (!raw) return 'Student';
  const match = raw.match(/^([^<]+)</);
  if (match) return match[1].replace(/["']/g, '').trim();
  return raw.split('@')[0].trim();
}

function generateTicketNumber(): string {
  const seq = String(Math.floor(Math.random() * 9000) + 1000);
  return `CP-ENQ-${new Date().getFullYear()}-${seq}`;
}

export async function processInboundEmail({
  rawFrom,
  subject,
  messageBody,
  source = 'SENDGRID_INBOUND',
  emailMessageId,
}: {
  rawFrom: string;
  subject?: string;
  messageBody: string;
  source?: string;
  emailMessageId?: string;
}) {
  const senderEmail = cleanEmail(rawFrom);
  const senderName = extractSenderName(rawFrom);
  const cleanSubject = (subject || 'Student Academic & Fee Inquiry').trim();
  const rawBody = (messageBody || '').trim();
  const cleanMessage = rawBody || cleanSubject;

  if (!senderEmail || !cleanMessage) {
    throw new Error('Sender email and message body or subject are required.');
  }

  // 0. DB-level deduplication: never process the same emailMessageId twice (even across restarts)
  if (emailMessageId) {
    const existingByMsgId = await prisma.supportTicket.findFirst({
      where: { adminNotes: { contains: emailMessageId } },
      include: { student: { include: { course: true } } },
    });
    if (existingByMsgId) {
      console.log(`⏭️ [Dedupe] Skipping already processed emailMessageId ${emailMessageId} (Ticket #${existingByMsgId.ticketNumber})`);
      return existingByMsgId;
    }
  }

  // 1. Match student in database by exact email
  let student = await prisma.student.findFirst({
    where: { email: { equals: senderEmail } },
    include: {
      course: true,
      payments: {
        where: { status: 'SUCCESS' },
        orderBy: { paymentDate: 'desc' },
        include: { receipt: true },
      },
      receipts: {
        orderBy: { issuedAt: 'desc' },
        take: 3,
      },
    },
  });

  // 2. Reject unregistered senders (only registered/logged-in students can create email tickets)
  if (!student || student.email.toLowerCase().trim() !== senderEmail) {
    throw new Error(`Ignored inbound email from unregistered address: ${senderEmail}`);
  }

  // 2b. Prevent duplicate auto-replies if the exact same student query was already logged in the last 24h
  const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const recentDuplicate = await prisma.supportTicket.findFirst({
    where: {
      studentId: student.id,
      studentQuery: cleanMessage,
      createdAt: { gte: oneDayAgo },
    },
    include: { student: { include: { course: true } } },
  });
  if (recentDuplicate) {
    console.log(`⏭️ [Dedupe] Skipping duplicate ticket for ${senderEmail} (Existing #${recentDuplicate.ticketNumber})`);
    return recentDuplicate;
  }

  const totalAgreed = student.totalAgreedFee;
  const totalPaid = student.payments.reduce((sum, p) => sum + p.amount, 0);
  const balanceRemaining = Math.max(0, totalAgreed - totalPaid);
  const latestReceipt = student.receipts[0];

  // 3. Receipt Request Detection
  const qCombined = `${cleanSubject} ${cleanMessage}`.toLowerCase();
  const isReceiptRequest =
    qCombined.includes('receipt') ||
    qCombined.includes('rasid') ||
    qCombined.includes('slip') ||
    qCombined.includes('proof') ||
    qCombined.includes('bill') ||
    qCombined.includes('reciept') ||
    qCombined.includes('chalan');

  // 4. Groq AI Polishing - includes both Subject and Question
  const combinedQuestionForAI =
    cleanSubject && rawBody && cleanSubject.toLowerCase() !== rawBody.toLowerCase()
      ? `Subject: ${cleanSubject}\nStudent Question: ${rawBody}`
      : cleanMessage;

  const polished = await callGroq(
    'You are a professional university helpdesk clerk. Polish this student question/query into 1-2 concise, polite formal English sentences. Accurately capture both the subject topic and the specific question asked.',
    combinedQuestionForAI
  );

  // 5. Groq AI Verified Ledger & Academic Auto-Reply
  const ledgerContext = `
Student: ${student.firstName} ${student.lastName} (Roll: ${student.rollNumber})
Enrolled Course: ${student.course?.name || 'Academic Degree'} (${student.course?.code || 'Degree'})
Semester: ${student.currentSemester || 1}
Total Agreed Academic Fee: INR ${totalAgreed.toLocaleString('en-IN')}
Total Fees Paid So Far: INR ${totalPaid.toLocaleString('en-IN')}
Current Outstanding Balance: INR ${balanceRemaining.toLocaleString('en-IN')}
Latest Official Receipt Available: ${latestReceipt ? latestReceipt.receiptNumber + ' (Paid INR ' + latestReceipt.amountPaid?.toLocaleString('en-IN') + ')' : 'No receipts generated yet'}
`.trim();

  const aiAutoReply = await callGroq(
    `You are the Accounts and Academic Helpdesk Officer of CampusPay University.
The student has sent an email inquiry regarding their subject, fees, or academics.
Email Subject: "${cleanSubject}"
Student Question: "${cleanMessage}"

Verified Student & Ledger Context:
${ledgerContext}

Instructions:
1. Answer the student's question directly, clearly, and politely (3-5 sentences).
2. If they ask about fees or balance, use the verified numbers above.
3. If they ask about exams, receipts, or academic subjects, provide clear reassuring guidance.
4. Be helpful, professional, and reassuring.`,
    polished || combinedQuestionForAI
  );

  const ticketNumber = generateTicketNumber();

  // 6. Create Support Ticket with Subject & AI Auto-Reply
  const ticket = await prisma.supportTicket.create({
    data: {
      ticketNumber,
      studentId: student.id,
      studentQuery: cleanMessage,
      aiPolishedQuery: polished,
      aiAutoReply,
      status: 'OPEN',
      category: isReceiptRequest ? 'RECEIPT_REQUEST' : 'FEE_INQUIRY',
      priority: isReceiptRequest ? 'HIGH' : 'NORMAL',
      adminNotes: JSON.stringify({
        subject: cleanSubject,
        receiptNumber: latestReceipt?.receiptNumber || null,
        senderEmail,
        emailMessageId: emailMessageId || null,
        channel: 'EMAIL',
        source,
      }),
    },
    include: {
      student: {
        include: { course: true },
      },
    },
  });

  // 7. Dispatch instant AI Auto-Reply email ONLY ONCE and ONLY to the exact senderEmail
  try {
    const formattedAiReply = (aiAutoReply || 'Thank you for your enquiry. Our accounts desk will review and update your ledger.')
      .replace(/\n/g, '<br/>');

    await sendEmail({
      to: senderEmail,
      subject: `[CampusPay Helpdesk] Re: ${cleanSubject} [Ticket: ${ticketNumber}]`,
      type: 'TICKET_NOTICE',
      studentId: student.id,
      html: `
        <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;max-width:580px;margin:0 auto;background:#ffffff;border-radius:16px;border:1px solid #e2e8f0;overflow:hidden;box-shadow:0 4px 6px -1px rgba(0,0,0,0.05);">
          <!-- Header Banner -->
          <div style="background:#0f172a;padding:24px 28px;color:#ffffff;">
            <div style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#94a3b8;font-weight:700;">CampusPay Academic ERP Helpdesk</div>
            <h2 style="margin:6px 0 0 0;font-size:20px;font-weight:800;color:#ffffff;">Official Inquiry Response & AI Auto-Reply ✉️</h2>
            <div style="margin-top:8px;font-size:12px;font-family:monospace;color:#38bdf8;">Ticket ID: ${ticketNumber}</div>
          </div>

          <!-- Main Content -->
          <div style="padding:24px 28px;color:#334155;font-size:14px;line-height:1.6;">
            <p style="margin-top:0;">Dear <strong>${student.firstName}</strong>,</p>
            <p>Thank you for reaching out to CampusPay Academic Administration. We have received your query regarding <strong>"${cleanSubject}"</strong>.</p>

            <!-- Student's Original Question -->
            <div style="background:#f8fafc;border-left:4px solid #64748b;padding:14px 18px;border-radius:0 10px 10px 0;margin:18px 0;">
              <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#64748b;margin-bottom:4px;">Your Email Subject & Query:</div>
              <div style="font-weight:700;color:#0f172a;font-size:13.5px;margin-bottom:2px;">Subject: ${cleanSubject}</div>
              <div style="font-style:italic;color:#475569;font-size:13px;">"${cleanMessage}"</div>
            </div>

            <!-- AI Instant Auto-Reply Box -->
            <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-left:4px solid #16a34a;padding:16px 18px;border-radius:0 10px 10px 0;margin:18px 0;">
              <div style="font-size:11px;font-weight:800;text-transform:uppercase;color:#15803d;margin-bottom:6px;">
                🤖 Instant AI Helpdesk Answer:
              </div>
              <div style="color:#14532d;font-size:13.5px;font-weight:500;line-height:1.6;">
                ${formattedAiReply}
              </div>
            </div>

            <!-- Verified College Fee Ledger Snapshot -->
            <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:16px;margin:20px 0;">
              <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#475569;margin-bottom:10px;">📊 Verified College Fee Ledger Status:</div>
              <table style="width:100%;font-size:12.5px;border-collapse:collapse;">
                <tr>
                  <td style="padding:4px 0;color:#64748b;">Enrolled Course:</td>
                  <td style="padding:4px 0;font-weight:700;color:#0f172a;text-align:right;">${student.course?.name || 'College Degree'} (${student.course?.code || 'Degree'})</td>
                </tr>
                <tr>
                  <td style="padding:4px 0;color:#64748b;">Roll / ID Number:</td>
                  <td style="padding:4px 0;font-weight:700;color:#0f172a;text-align:right;font-family:monospace;">${student.rollNumber}</td>
                </tr>
                <tr>
                  <td style="padding:4px 0;color:#64748b;">Total Academic Fee:</td>
                  <td style="padding:4px 0;font-weight:700;color:#0f172a;text-align:right;">INR ${totalAgreed.toLocaleString('en-IN')}</td>
                </tr>
                <tr>
                  <td style="padding:4px 0;color:#64748b;">Total Fees Remitted:</td>
                  <td style="padding:4px 0;font-weight:700;color:#16a34a;text-align:right;">INR ${totalPaid.toLocaleString('en-IN')}</td>
                </tr>
                <tr style="border-top:1px solid #e2e8f0;">
                  <td style="padding:8px 0 4px 0;color:#0f172a;font-weight:700;">Remaining Balance:</td>
                  <td style="padding:8px 0 4px 0;font-weight:800;color:${balanceRemaining > 0 ? '#e11d48' : '#16a34a'};text-align:right;font-size:14px;">INR ${balanceRemaining.toLocaleString('en-IN')}</td>
                </tr>
                ${latestReceipt ? `
                <tr>
                  <td style="padding:4px 0;color:#64748b;">Latest Receipt Available:</td>
                  <td style="padding:4px 0;font-weight:700;color:#0284c7;text-align:right;">${latestReceipt.receiptNumber}</td>
                </tr>
                ` : ''}
              </table>
            </div>

            <p style="font-size:12.5px;color:#64748b;margin-bottom:0;">
              Our college Principal & Accounts Desk has also logged this ticket (<strong>${ticketNumber}</strong>). If you require further assistance or clarification, simply reply to this email.
            </p>

            <div style="margin-top:24px;padding-top:16px;border-top:1px solid #e2e8f0;font-size:12px;color:#94a3b8;">
              Regards,<br>
              <strong style="color:#0f172a;">CampusPay Accounts & Academic Administration</strong><br>
              University Helpline: +91 98000 00000 • Email: gepic3287@gmail.com
            </div>
          </div>
        </div>
      `,
    });
  } catch (mailErr: any) {
    console.warn('Confirmation email dispatch warning:', mailErr.message);
  }

  return ticket;
}

const GROQ_API_KEY = process.env.GROQ_API_KEY || '';
const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_MODEL   = 'qwen/qwen3.8-27b';

async function callGroq(systemPrompt: string, userMessage: string): Promise<string> {
  try {
    const response = await fetch(GROQ_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model: GROQ_MODEL,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user',   content: userMessage },
        ],
        max_tokens: 600,
        temperature: 0.3,
      }),
    });

    if (!response.ok) {
      throw new Error(`Groq HTTP error: ${response.status}`);
    }

    const data: any = await response.json();
    return data.choices?.[0]?.message?.content?.trim() || '';
  } catch (err: any) {
    console.warn('Groq call in enquiry route fell back:', err.message);
    return '';
  }
}

// ─── 1. GET /api/enquiries (List student email tickets) ───────────────────
router.get('/', authenticate, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const isStudent = req.user?.role === 'STUDENT';
    const where: any = {};

    if (isStudent) {
      const student = await prisma.student.findUnique({
        where: { userId: req.user!.userId },
      });
      if (!student) {
        res.status(404).json({ error: 'Student profile not found.' });
        return;
      }
      where.studentId = student.id;
    } else {
      // Admin / Principal / Staff view
      const { status } = req.query as { status?: string };
      if (status && status !== 'ALL') {
        where.status = status;
      }
    }

    const tickets = await prisma.supportTicket.findMany({
      where,
      include: {
        student: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            rollNumber: true,
            email: true,
            phone: true,
            currentSemester: true,
            totalAgreedFee: true,
            course: {
              select: { code: true, name: true },
            },
            payments: {
              where: { status: 'SUCCESS' },
              select: { amount: true },
            },
            receipts: {
              orderBy: { issuedAt: 'desc' },
              take: 5,
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    // Parse channel & receipt meta from adminNotes
    const mapped = tickets.map((t) => {
      let meta: any = {};
      try {
        if (t.adminNotes && t.adminNotes.startsWith('{')) {
          meta = JSON.parse(t.adminNotes);
        }
      } catch {}

      const totalPaid = t.student?.payments?.reduce((s, p) => s + p.amount, 0) || 0;
      const balanceRemaining = Math.max(0, (t.student?.totalAgreedFee || 0) - totalPaid);

      return {
        ...t,
        channel: 'EMAIL',
        receiptNumber: meta.receiptNumber || null,
        sentToEmail: meta.sentToEmail || t.student?.email,
        resolvedBy: meta.resolvedBy || null,
        subject: meta.subject || `Inquiry regarding fee account #${t.ticketNumber}`,
        totalPaid,
        balanceRemaining,
        latestReceipt: t.student?.receipts?.[0] || null,
      };
    });

    res.json(mapped);
  } catch (error: any) {
    console.error('Failed to fetch enquiries:', error);
    res.status(500).json({ error: 'Failed to fetch student enquiries' });
  }
});

// ─── 2. POST /api/enquiries/sendgrid-inbound (SendGrid Inbound Parse Webhook) ───
router.post('/sendgrid-inbound', upload.any(), async (req: Request, res: Response): Promise<void> => {
  try {
    console.log('📥 [SendGrid Inbound Parse Webhook] Received payload:', {
      from: req.body?.from,
      to: req.body?.to,
      subject: req.body?.subject,
    });

    let rawFrom = req.body?.from || '';
    if (req.body?.envelope) {
      try {
        const env = typeof req.body.envelope === 'string' ? JSON.parse(req.body.envelope) : req.body.envelope;
        if (env.from) rawFrom = env.from;
      } catch {}
    }

    const subject = req.body?.subject || 'Student Fee Inquiry';
    const messageBody = req.body?.text || req.body?.html || req.body?.message || '';

    if (!rawFrom || !messageBody) {
      res.status(400).json({ error: 'Missing from or email body in SendGrid webhook payload.' });
      return;
    }

    const ticket = await processInboundEmail({
      rawFrom,
      subject,
      messageBody,
      source: 'SENDGRID_INBOUND_PARSE',
    });

    res.status(200).json({ status: 'success', ticketId: ticket.id, ticketNumber: ticket.ticketNumber });
  } catch (error: any) {
    console.error('SendGrid Inbound Parse error:', error);
    res.status(500).json({ error: error.message || 'Failed to process SendGrid inbound email.' });
  }
});

// ─── 3. POST /api/enquiries/incoming-email (Universal Endpoint for SendGrid / Mobile JSON) ───
router.post('/incoming-email', upload.any(), async (req: Request, res: Response): Promise<void> => {
  try {
    const rawFrom = req.body?.from || req.body?.sender || req.body?.email || '';
    const subject = req.body?.subject || 'Student Fee Inquiry';
    const messageBody = req.body?.message || req.body?.text || req.body?.body || '';

    if (!rawFrom || !messageBody) {
      res.status(400).json({ error: 'from and message are required.' });
      return;
    }

    const ticket = await processInboundEmail({
      rawFrom,
      subject,
      messageBody,
      source: 'SENDGRID_INBOUND',
    });

    res.status(201).json({
      message: `Inbound email ticket ${ticket.ticketNumber} created successfully!`,
      ticket,
    });
  } catch (error: any) {
    console.error('Incoming email error:', error);
    res.status(500).json({ error: error.message || 'Failed to process incoming email.' });
  }
});

const inboundEmailSchema = z.object({
  studentId: z.string().optional(),
  subject:   z.string().min(2, 'Subject is required').default('Student Fee Inquiry'),
  message:   z.string().min(2, 'Email message / question is required'),
});

router.post('/inbound-email', authenticate, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const parseResult = inboundEmailSchema.safeParse(req.body);
    if (!parseResult.success) {
      res.status(400).json({ error: parseResult.error.errors[0].message });
      return;
    }

    let targetStudentId = parseResult.data.studentId;
    if (req.user?.role === 'STUDENT') {
      const selfStudent = await prisma.student.findUnique({
        where: { userId: req.user.userId },
      });
      if (!selfStudent) {
        res.status(404).json({ error: 'Student record not found for user.' });
        return;
      }
      targetStudentId = selfStudent.id;
    }

    if (!targetStudentId) {
      res.status(400).json({ error: 'Valid student ID is required.' });
      return;
    }

    const { subject, message } = parseResult.data;

    const student = await prisma.student.findUnique({
      where: { id: targetStudentId },
      include: {
        course: true,
        installments: { orderBy: [{ semesterNumber: 'asc' }, { installmentNumber: 'asc' }] },
        payments: {
          where: { status: 'SUCCESS' },
          orderBy: { paymentDate: 'desc' },
          include: { receipt: true },
        },
        receipts: {
          orderBy: { issuedAt: 'desc' },
          take: 3,
        },
      },
    });

    if (!student) {
      res.status(404).json({ error: 'Student record not found.' });
      return;
    }

    const totalAgreed = student.totalAgreedFee;
    const totalPaid = student.payments.reduce((sum, p) => sum + p.amount, 0);
    const balanceRemaining = Math.max(0, totalAgreed - totalPaid);
    const latestReceipt = student.receipts[0];

    // Detect if receipt is requested
    const qLower = message.toLowerCase();
    const isReceiptRequest =
      qLower.includes('receipt') ||
      qLower.includes('rasid') ||
      qLower.includes('slip') ||
      qLower.includes('proof') ||
      qLower.includes('bill') ||
      qLower.includes('reciept') ||
      qLower.includes('chalan');

    // Generate unique Ticket Number (e.g. CP-TKT-2026-0001)
    const count = await prisma.supportTicket.count();
    const year = new Date().getFullYear();
    const seq = String(count + 1).padStart(4, '0');
    const ticketNumber = `CP-TKT-${year}-${seq}`;

    // Polish student query using Groq
    const polishPrompt = `You are an AI assistant for CampusPay Indian College Accounts Helpdesk.
Convert this student email inquiry (which may be in Hindi, Hinglish, or informal English) into a clear, formal, single-sentence English inquiry.
Output ONLY the one polished sentence.`;

    let polishedQuery = await callGroq(polishPrompt, message);
    if (!polishedQuery) {
      polishedQuery = isReceiptRequest
        ? `Student email request for official fee payment receipt verification and electronic copy for ${student.course.code}.`
        : `Student email inquiry regarding fee payment schedule and account status for ${student.course.code}.`;
    }

    // Auto-draft verified answer from ledger
    const nextDue = student.installments.find((i) => i.status !== 'PAID');
    const nextDueDateStr = nextDue
      ? new Date(nextDue.dueDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
      : 'No pending installments';

    const ledgerContext = `
Student: ${student.firstName} ${student.lastName} (Roll: ${student.rollNumber})
Course: ${student.course.name} (Semester ${student.currentSemester})
Total Course Fee: INR ${totalAgreed.toLocaleString('en-IN')}
Total Amount Paid: INR ${totalPaid.toLocaleString('en-IN')}
Remaining Outstanding Balance: INR ${balanceRemaining.toLocaleString('en-IN')}
Next Due Installment: ${nextDue ? `"${nextDue.title}" of INR ${nextDue.remainingAmount.toLocaleString('en-IN')} due by ${nextDueDateStr}` : 'None'}
Latest Receipt: ${latestReceipt ? `Receipt #${latestReceipt.receiptNumber} for INR ${latestReceipt.amountPaid.toLocaleString('en-IN')} (${latestReceipt.paymentMethod}) issued on ${new Date(latestReceipt.issuedAt).toLocaleDateString('en-IN')}` : 'No payments recorded'}
`;

    const answerPrompt = `You are the College Finance Officer writing an official verified response to the student.
Rules:
- Address the student by name (${student.firstName}).
- Provide an accurate, polite, and verified answer using the ledger figures above.
- If they requested a fee receipt, inform them that their official fee receipt certificate (Receipt #${latestReceipt?.receiptNumber || 'LATEST'}) is attached below with full payment confirmation.
- Format all rupee amounts as "INR X,XX,XXX".
- Keep the response professional, concise (3-5 sentences), and reassuring.`;

    let draftAnswer = await callGroq(answerPrompt, `Inquiry: "${polishedQuery}"\nStudent Message: "${message}"\n\nLedger:\n${ledgerContext}`);

    if (!draftAnswer) {
      if (isReceiptRequest && latestReceipt) {
        draftAnswer = `Dear ${student.firstName},\n\nWe have verified your payment records for ${student.course.name}. Please find your official fee receipt (${latestReceipt.receiptNumber}) for the amount of INR ${latestReceipt.amountPaid.toLocaleString('en-IN')} attached in this email. Your remaining outstanding program balance is INR ${balanceRemaining.toLocaleString('en-IN')}.\n\nAll official receipts remain valid for semester registration and examination clearance.`;
      } else {
        draftAnswer = `Dear ${student.firstName},\n\nThis is regarding your inquiry about your fee account for ${student.course.name} (Semester ${student.currentSemester}):\n• Total Program Fee: INR ${totalAgreed.toLocaleString('en-IN')}\n• Total Paid to Date: INR ${totalPaid.toLocaleString('en-IN')}\n• Current Outstanding Balance: INR ${balanceRemaining.toLocaleString('en-IN')}\n${nextDue ? `• Next Due Date: ${nextDueDateStr} (Amount: INR ${nextDue.remainingAmount.toLocaleString('en-IN')})\n` : ''}\nPlease let the Accounts Office know if you have any further questions.`;
      }
    }

    // Save as OPEN Ticket
    const meta = JSON.stringify({
      channel: 'EMAIL',
      subject,
      receiptNumber: latestReceipt?.receiptNumber || null,
      sentToEmail: student.email,
    });

    const ticket = await prisma.supportTicket.create({
      data: {
        ticketNumber,
        studentId: student.id,
        studentQuery: message,
        aiPolishedQuery: polishedQuery,
        aiAutoReply: draftAnswer,
        category: isReceiptRequest ? 'RECEIPT_REQUEST' : 'FEE_INQUIRY',
        priority: isReceiptRequest ? 'HIGH' : 'NORMAL',
        status: 'OPEN',
        adminNotes: meta,
      },
    });

    // Send immediate inbound acknowledgment email to student via SendGrid
    const ackHtml = `
      <div style="font-family: sans-serif; padding: 24px; border: 1px solid #e2e8f0; border-radius: 10px; max-width: 550px;">
        <h2 style="color: #0f172a; margin-top: 0;">🎓 CampusPay Email Helpdesk</h2>
        <p>Dear <strong>${student.firstName}</strong>,</p>
        <p>We have received your email enquiry regarding: <em>"${subject}"</em>.</p>
        <p style="background: #f1f5f9; padding: 12px; border-radius: 6px; font-size: 13px;">
          <strong>Ticket Number:</strong> ${ticketNumber}<br/>
          <strong>Status:</strong> OPEN (Under Review by Accounts Office)
        </p>
        <p>Our finance officer is reviewing your student ledger and will send an official response directly to your email shortly.</p>
        <p style="font-size: 11px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 12px;">CampusPay Academic ERP • College Accounts Division</p>
      </div>
    `;

    sendEmail({
      to: student.email,
      subject: `[CampusPay Helpdesk] Ticket #${ticketNumber} Created: ${subject}`,
      html: ackHtml,
      text: `We have received your email inquiry. Your Ticket Number is ${ticketNumber}.`,
      studentId: student.id,
      type: 'TICKET_NOTICE',
    }).catch((err) => console.error('SendGrid inbound ack error:', err));

    res.status(201).json({
      success: true,
      message: `Email enquiry received from ${student.firstName}! Ticket #${ticketNumber} generated (Status: OPEN).`,
      ticketNumber,
      ticket: {
        ...ticket,
        student: {
          id: student.id,
          firstName: student.firstName,
          lastName: student.lastName,
          rollNumber: student.rollNumber,
          email: student.email,
          phone: student.phone,
          course: { code: student.course.code, name: student.course.name },
        },
        subject,
        channel: 'EMAIL',
        totalPaid,
        balanceRemaining,
        latestReceipt,
      },
    });
  } catch (error: any) {
    console.error('Error creating inbound email ticket:', error);
    res.status(500).json({ error: 'Failed to process inbound email inquiry.' });
  }
});

// ─── 3. POST /api/enquiries/reply-email (Send response + attached receipt via SendGrid)
const replyEmailSchema = z.object({
  ticketId:       z.string().uuid('Valid ticket ID is required'),
  officialAnswer: z.string().min(2, 'Official response is required'),
  attachReceipt:  z.boolean().default(false),
  receiptId:      z.string().optional(),
});

router.post('/reply-email', authenticate, requireAdmin, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const parseResult = replyEmailSchema.safeParse(req.body);
    if (!parseResult.success) {
      res.status(400).json({ error: parseResult.error.errors[0].message });
      return;
    }

    const { ticketId, officialAnswer, attachReceipt, receiptId } = parseResult.data;

    const ticket = await prisma.supportTicket.findUnique({
      where: { id: ticketId },
      include: {
        student: {
          include: {
            course: true,
            receipts: { orderBy: { issuedAt: 'desc' } },
          },
        },
      },
    });

    if (!ticket) {
      res.status(404).json({ error: 'Ticket not found.' });
      return;
    }

    const student = ticket.student;

    // Attach receipt if requested
    let receiptData: any = null;
    if (attachReceipt) {
      const found = receiptId
        ? student.receipts.find((r) => r.id === receiptId)
        : student.receipts[0];

      if (found) {
        receiptData = {
          id: found.id,
          receiptNumber: found.receiptNumber,
          amountPaid: found.amountPaid,
          paymentMethod: found.paymentMethod,
          paymentDate: new Date(found.issuedAt).toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          }),
          balanceRemaining: found.balanceRemaining,
          transactionRef: found.transactionRef,
        };
      }
    }

    // Dispatch official email to student via SendGrid
    const emailResult = await sendEnquiryResponseEmail({
      studentEmail: student.email,
      studentName: `${student.firstName} ${student.lastName}`,
      rollNumber: student.rollNumber,
      courseName: student.course.name,
      ticketNumber: ticket.ticketNumber,
      channel: 'EMAIL',
      studentQuestion: ticket.studentQuery,
      polishedQuery: ticket.aiPolishedQuery,
      officialAnswer,
      receiptData,
      studentId: student.id,
    });

    // Update ticket in database: Status -> RESOLVED
    const meta = JSON.stringify({
      channel: 'EMAIL',
      receiptAttached: !!receiptData,
      receiptNumber: receiptData?.receiptNumber || null,
      sentToEmail: student.email,
      resolvedBy: req.user?.name || 'Accounts Admin',
      sendgridMsgId: emailResult.messageId || null,
      resolvedAt: new Date(),
    });

    const updated = await prisma.supportTicket.update({
      where: { id: ticket.id },
      data: {
        status: 'RESOLVED',
        aiAutoReply: officialAnswer,
        adminNotes: meta,
      },
    });

    res.json({
      success: true,
      message: receiptData
        ? `Official reply with Fee Receipt (${receiptData.receiptNumber}) successfully emailed to ${student.email}!`
        : `Official reply successfully emailed to ${student.email}!`,
      ticketNumber: ticket.ticketNumber,
      ticket: updated,
      sendgridMsgId: emailResult.messageId,
    });
  } catch (error: any) {
    console.error('Error replying to ticket via email:', error);
    res.status(500).json({ error: 'Failed to dispatch email reply.' });
  }
});

export default router;
