import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { authenticate, requireAdmin, AuthenticatedRequest } from '../middleware/auth.js';

const router = Router();

const GROQ_API_KEY = process.env.GROQ_API_KEY || '';
const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_MODEL = 'qwen/qwen3.8-27b';

async function askGroqFinance(systemPrompt: string, userPrompt: string): Promise<string> {
  if (!GROQ_API_KEY) return '';
  try {
    const res = await fetch(GROQ_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model: GROQ_MODEL,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        max_tokens: 550,
        temperature: 0.25,
      }),
    });
    if (!res.ok) return '';
    const data: any = await res.json();
    return data.choices?.[0]?.message?.content?.trim() || '';
  } catch {
    return '';
  }
}

async function getScopedCourseIds(user: AuthenticatedRequest['user']): Promise<string[] | undefined> {
  if (user?.role === 'STAFF' && user.staffId) {
    const rows = await prisma.staffCourseAssignment.findMany({
      where: { staffId: user.staffId },
      select: { courseId: true },
    });
    return rows.map((r) => r.courseId);
  }
  return undefined;
}

function computeStudentRisk(student: any) {
  const totalAgreed = student.totalAgreedFee || 0;
  const totalPaid = (student.payments || []).reduce((s: number, p: any) => s + p.amount, 0);
  const balanceRemaining = Math.max(0, totalAgreed - totalPaid);
  const paidRatio = totalAgreed > 0 ? totalPaid / totalAgreed : 1;

  const now = new Date();
  const unpaidInstallments = (student.installments || []).filter((i: any) => i.status !== 'PAID');
  const overdueInstallments = unpaidInstallments.filter(
    (i: any) => i.status === 'OVERDUE' || new Date(i.dueDate) < now
  );

  let maxOverdueDays = 0;
  let overdueAmount = 0;
  for (const inst of overdueInstallments) {
    const days = Math.max(0, Math.floor((now.getTime() - new Date(inst.dueDate).getTime()) / (1000 * 60 * 60 * 24)));
    if (days > maxOverdueDays) maxOverdueDays = days;
    overdueAmount += inst.remainingAmount || 0;
  }

  let riskScore = 10;
  const reasons: string[] = [];

  if (balanceRemaining <= 0) {
    riskScore = 0;
    reasons.push('100% academic fee cleared');
  } else {
    if (maxOverdueDays > 0) {
      const dayScore = Math.min(45, maxOverdueDays * 2);
      riskScore += dayScore;
      reasons.push(`${maxOverdueDays}d past due date`);
    }
    if (overdueInstallments.length > 0) {
      riskScore += Math.min(25, overdueInstallments.length * 12);
      reasons.push(`${overdueInstallments.length} overdue installment(s)`);
    }
    if (paidRatio < 0.3) {
      riskScore += 20;
      reasons.push(`Only ${Math.round(paidRatio * 100)}% paid so far`);
    } else if (paidRatio < 0.6) {
      riskScore += 10;
    }
    if (reasons.length === 0) {
      reasons.push('On-schedule installment track');
    }
  }

  riskScore = Math.min(100, Math.max(0, riskScore));
  const riskLevel: 'HIGH' | 'MEDIUM' | 'LOW' =
    riskScore >= 60 ? 'HIGH' : riskScore >= 30 ? 'MEDIUM' : 'LOW';

  const recommendation =
    riskLevel === 'HIGH'
      ? 'Send urgent notice + offer 2-3 part Smart EMI split'
      : riskLevel === 'MEDIUM'
      ? 'Schedule automated due-date reminder'
      : balanceRemaining === 0
      ? 'No action needed'
      : 'Healthy payment velocity';

  return {
    studentId: student.id,
    rollNumber: student.rollNumber,
    name: `${student.firstName} ${student.lastName}`.trim(),
    email: student.email,
    courseCode: student.course?.code || 'N/A',
    courseName: student.course?.name || 'Program',
    totalAgreedFee: totalAgreed,
    scholarshipAmount: student.scholarshipAmount || 0,
    totalPaid,
    balanceRemaining,
    overdueAmount,
    maxOverdueDays,
    paidPercent: Math.round(paidRatio * 100),
    riskScore,
    riskLevel,
    reasons,
    recommendation,
  };
}

// ─── 1. GET /api/finance-ai/verify-receipt/:receiptNumber (Public QR Verification) ───
router.get('/verify-receipt/:receiptNumber', async (req: Request, res: Response): Promise<void> => {
  try {
    const code = String(req.params.receiptNumber || '').trim().toUpperCase();
    const receipt = await prisma.receipt.findUnique({
      where: { receiptNumber: code },
      include: {
        student: {
          include: { course: { select: { code: true, name: true } } },
        },
      },
    });
    if (!receipt) {
      res.status(404).json({ valid: false, message: 'Receipt number not found.' });
      return;
    }
    res.json({
      valid: true,
      receiptNumber: receipt.receiptNumber,
      studentName: `${receipt.student.firstName} ${receipt.student.lastName}`.trim(),
      rollNumber: receipt.student.rollNumber,
      course: `${receipt.student.course.name} (${receipt.student.course.code})`,
      amountPaid: receipt.amountPaid,
      paymentMethod: receipt.paymentMethod,
      transactionRef: receipt.transactionRef,
      balanceRemaining: receipt.balanceRemaining,
      issuedAt: receipt.issuedAt,
    });
  } catch {
    res.status(500).json({ valid: false, message: 'Verification service error.' });
  }
});

// ─── 2. GET /api/finance-ai/risk-insights (AI Defaulter Risk & 30-Day Cashflow Forecast) ───
router.get('/risk-insights', authenticate, requireAdmin, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const allowedCourseIds = await getScopedCourseIds(req.user);
    const students = await prisma.student.findMany({
      where: allowedCourseIds ? { courseId: { in: allowedCourseIds } } : undefined,
      include: {
        course: true,
        payments: { where: { status: 'SUCCESS' } },
        installments: true,
      },
    });

    const analyzed = students.map(computeStudentRisk).sort((a, b) => b.riskScore - a.riskScore);

    const now = new Date();
    const next30 = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    let forecast30Day = 0;
    for (const s of students) {
      for (const inst of s.installments) {
        if (inst.status !== 'PAID') {
          const due = new Date(inst.dueDate);
          if (due <= next30) {
            // Weight expected collection by inverse risk
            const risk = analyzed.find((x) => x.studentId === s.id);
            const collectionProb = risk?.riskLevel === 'HIGH' ? 0.55 : risk?.riskLevel === 'MEDIUM' ? 0.8 : 0.95;
            forecast30Day += Math.round((inst.remainingAmount || 0) * collectionProb);
          }
        }
      }
    }

    const highRiskCount = analyzed.filter((s) => s.riskLevel === 'HIGH').length;
    const mediumRiskCount = analyzed.filter((s) => s.riskLevel === 'MEDIUM').length;
    const lowRiskCount = analyzed.filter((s) => s.riskLevel === 'LOW').length;
    const atRiskRevenue = analyzed.filter((s) => s.riskLevel === 'HIGH').reduce((sum, s) => sum + s.balanceRemaining, 0);

    res.json({
      summary: {
        totalStudents: analyzed.length,
        highRiskCount,
        mediumRiskCount,
        lowRiskCount,
        atRiskRevenue,
        forecast30Day,
      },
      students: analyzed,
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to compute AI risk insights.' });
  }
});

// ─── 3. POST /api/finance-ai/cfo-copilot (Principal AI Finance CFO Copilot) ───
const copilotSchema = z.object({
  question: z.string().min(2, 'Please ask a finance or student fee question'),
});

router.post('/cfo-copilot', authenticate, requireAdmin, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const parsed = copilotSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.errors[0].message });
      return;
    }

    const allowedCourseIds = await getScopedCourseIds(req.user);
    const students = await prisma.student.findMany({
      where: allowedCourseIds ? { courseId: { in: allowedCourseIds } } : undefined,
      include: {
        course: true,
        payments: { where: { status: 'SUCCESS' } },
        installments: true,
      },
    });

    const analyzed = students.map(computeStudentRisk).sort((a, b) => b.riskScore - a.riskScore);
    const totalAgreed = analyzed.reduce((s, x) => s + x.totalAgreedFee, 0);
    const totalCollected = analyzed.reduce((s, x) => s + x.totalPaid, 0);
    const totalPending = analyzed.reduce((s, x) => s + x.balanceRemaining, 0);
    const totalOverdue = analyzed.reduce((s, x) => s + x.overdueAmount, 0);
    const highRiskStudents = analyzed.filter((x) => x.riskLevel === 'HIGH');

    const byCourseMap = new Map<string, { course: string; students: number; collected: number; pending: number; overdue: number }>();
    for (const s of analyzed) {
      const cur = byCourseMap.get(s.courseCode) || {
        course: s.courseCode,
        students: 0,
        collected: 0,
        pending: 0,
        overdue: 0,
      };
      cur.students += 1;
      cur.collected += s.totalPaid;
      cur.pending += s.balanceRemaining;
      cur.overdue += s.overdueAmount;
      byCourseMap.set(s.courseCode, cur);
    }

    const courseBreakdown = Array.from(byCourseMap.values());
    const topOverdue = analyzed.filter((s) => s.overdueAmount > 0).slice(0, 5);

    const financeContext = `
Live CampusPay Financial Ledger Snapshot:
- Total Enrolled Students: ${analyzed.length}
- Total Agreed Program Revenue: INR ${totalAgreed.toLocaleString('en-IN')}
- Total Collected to Date: INR ${totalCollected.toLocaleString('en-IN')}
- Total Pending Balance: INR ${totalPending.toLocaleString('en-IN')}
- Total Overdue Amount: INR ${totalOverdue.toLocaleString('en-IN')}
- High-Risk Defaulters: ${highRiskStudents.length}
Course Breakdown:
${courseBreakdown.map((c) => `  • ${c.course}: ${c.students} students, Collected INR ${c.collected.toLocaleString('en-IN')}, Pending INR ${c.pending.toLocaleString('en-IN')}, Overdue INR ${c.overdue.toLocaleString('en-IN')}`).join('\n')}
Top Overdue / High-Risk Students:
${topOverdue.length > 0 ? topOverdue.map((s) => `  • ${s.name} (${s.rollNumber}, ${s.courseCode}): Overdue INR ${s.overdueAmount.toLocaleString('en-IN')} (${s.maxOverdueDays} days), Pending INR ${s.balanceRemaining.toLocaleString('en-IN')}, Risk ${s.riskScore}/100`).join('\n') : '  • None currently overdue'}
`.trim();

    const aiAnswer = await askGroqFinance(
      `You are the AI Chief Financial Officer (CFO) Copilot for CampusPay College Fee Management ERP.
Answer the Principal's financial question directly and concisely (3-5 bullet points or short sentences) using ONLY the verified live database numbers below. Never invent figures. Give 1 actionable recommendation when relevant.
${financeContext}`,
      parsed.data.question
    );

    const fallbackAnswer = `Based on live college records (${analyzed.length} students): Total Collected is ₹${totalCollected.toLocaleString('en-IN')}, Pending Dues stand at ₹${totalPending.toLocaleString('en-IN')}, and Overdue Amount is ₹${totalOverdue.toLocaleString('en-IN')}. ${
      topOverdue[0]
        ? `Highest priority follow-up: ${topOverdue[0].name} (${topOverdue[0].courseCode}) with ₹${topOverdue[0].overdueAmount.toLocaleString('en-IN')} overdue.`
        : 'All student accounts are currently in good standing.'
    }`;

    res.json({
      answer: aiAnswer || fallbackAnswer,
      metrics: {
        totalAgreed,
        totalCollected,
        totalPending,
        totalOverdue,
        highRiskCount: highRiskStudents.length,
        courseBreakdown,
      },
      topOverdue,
    });
  } catch (err) {
    res.status(500).json({ error: 'AI Finance Copilot could not process this query.' });
  }
});

// ─── 4. SMART EMI / CUSTOM INSTALLMENT SPLIT REQUESTS ─────────────────────────
router.get('/emi-requests', authenticate, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const where: any = {};
    if (req.user?.role === 'STUDENT') {
      if (!req.user.studentId) {
        res.status(404).json({ error: 'Student profile not found.' });
        return;
      }
      where.studentId = req.user.studentId;
    } else if (req.user?.role === 'STAFF' && req.user.staffId) {
      const allowed = await getScopedCourseIds(req.user);
      if (allowed) where.student = { courseId: { in: allowed } };
    }

    const requests = await prisma.feeExtensionRequest.findMany({
      where,
      include: {
        student: {
          include: {
            course: { select: { code: true, name: true } },
            payments: { where: { status: 'SUCCESS' }, select: { amount: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json(
      requests.map((r) => {
        let parsedPlan: any[] = [];
        try {
          parsedPlan = JSON.parse(r.aiSuggestedPlan);
        } catch {}
        const paid = r.student.payments.reduce((s, p) => s + p.amount, 0);
        const balanceRemaining = Math.max(0, r.student.totalAgreedFee - paid);
        return {
          ...r,
          parsedPlan,
          balanceRemaining,
        };
      })
    );
  } catch {
    res.status(500).json({ error: 'Failed to load EMI split requests.' });
  }
});

const createEmiSchema = z.object({
  reason: z.string().min(5, 'Please provide a brief reason (min 5 characters)'),
  requestedParts: z.number().int().min(2).max(4).default(2),
});

router.post('/emi-requests', authenticate, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const parsed = createEmiSchema.safeParse({
      ...req.body,
      requestedParts: Number(req.body.requestedParts || 2),
    });
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.errors[0].message });
      return;
    }

    if (!req.user?.studentId) {
      res.status(403).json({ error: 'Only student accounts can submit EMI requests.' });
      return;
    }

    const student = await prisma.student.findUnique({
      where: { id: req.user.studentId },
      include: {
        course: true,
        payments: { where: { status: 'SUCCESS' } },
        installments: true,
      },
    });
    if (!student) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }

    const totalPaid = student.payments.reduce((s, p) => s + p.amount, 0);
    const remainingBalance = Math.max(0, student.totalAgreedFee - totalPaid);

    if (remainingBalance <= 0) {
      res.status(400).json({ error: 'Your fees are already 100% cleared! No EMI split needed.' });
      return;
    }

    const risk = computeStudentRisk(student);
    const trustScore = Math.max(35, Math.min(98, 100 - Math.round(risk.riskScore * 0.55) + (student.payments.length > 0 ? 10 : 0)));

    // Generate AI-assisted custom installment schedule
    const parts = parsed.data.requestedParts;
    const perPart = Math.floor(remainingBalance / parts);
    const remainder = remainingBalance - perPart * parts;
    const suggestedPlan = Array.from({ length: parts }).map((_, idx) => {
      const dueDate = new Date();
      dueDate.setDate(dueDate.getDate() + (idx + 1) * 30);
      return {
        title: `Smart EMI Plan – Part ${idx + 1} of ${parts}`,
        amount: idx === 0 ? perPart + remainder : perPart,
        dueDate: dueDate.toISOString(),
      };
    });

    const aiRec = await askGroqFinance(
      `You are an Academic Credit & Fee Underwriting AI. Write a concise 2-sentence recommendation for the Principal about whether to approve this student's ${parts}-part EMI fee split request.`,
      `Student: ${student.firstName} ${student.lastName} (${student.course.code}), Paid so far: INR ${totalPaid.toLocaleString('en-IN')} / INR ${student.totalAgreedFee.toLocaleString('en-IN')}, Trust Score: ${trustScore}/100, Reason: "${parsed.data.reason}".`
    );

    const fallbackRec = `Trust Score ${trustScore}/100 (${student.payments.length} verified prior payment(s)). Recommend approving ${parts}-part split of ₹${perPart.toLocaleString('en-IN')}/month to maintain retention and steady recovery.`;

    const count = await prisma.feeExtensionRequest.count();
    const requestNumber = `CP-EMI-${new Date().getFullYear()}-${String(count + 1).padStart(4, '0')}`;

    const created = await prisma.feeExtensionRequest.create({
      data: {
        requestNumber,
        studentId: student.id,
        reason: parsed.data.reason.trim(),
        requestedParts: parts,
        aiTrustScore: trustScore,
        aiRecommendation: aiRec || fallbackRec,
        aiSuggestedPlan: JSON.stringify(suggestedPlan),
        status: 'PENDING',
      },
    });

    res.status(201).json({ ...created, parsedPlan: suggestedPlan });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create Smart EMI request.' });
  }
});

router.patch('/emi-requests/:id', authenticate, requireAdmin, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const status = req.body?.status === 'APPROVED' ? 'APPROVED' : req.body?.status === 'REJECTED' ? 'REJECTED' : null;
    if (!status) {
      res.status(400).json({ error: 'Status must be APPROVED or REJECTED.' });
      return;
    }

    const reqRecord = await prisma.feeExtensionRequest.findUnique({
      where: { id: String(req.params.id) },
      include: {
        student: { include: { payments: { where: { status: 'SUCCESS' } }, installments: true } },
      },
    });

    if (!reqRecord) {
      res.status(404).json({ error: 'EMI request not found.' });
      return;
    }

    let plan: Array<{ title: string; amount: number; dueDate: string }> = [];
    try {
      plan = JSON.parse(reqRecord.aiSuggestedPlan);
    } catch {}

    const updated = await prisma.$transaction(async (tx) => {
      if (status === 'APPROVED' && plan.length > 0 && reqRecord.status !== 'APPROVED') {
        // Remove unpaid pending/overdue installments and replace with approved Smart EMI schedule
        await tx.feeInstallment.deleteMany({
          where: {
            studentId: reqRecord.studentId,
            status: { in: ['PENDING', 'OVERDUE'] },
            paidAmount: 0,
          },
        });

        for (let i = 0; i < plan.length; i++) {
          const item = plan[i];
          await tx.feeInstallment.create({
            data: {
              studentId: reqRecord.studentId,
              semesterNumber: reqRecord.student.currentSemester || 1,
              installmentNumber: i + 1,
              title: item.title,
              dueDate: new Date(item.dueDate),
              amount: item.amount,
              paidAmount: 0,
              remainingAmount: item.amount,
              status: 'PENDING',
            },
          });
        }
      }

      return tx.feeExtensionRequest.update({
        where: { id: reqRecord.id },
        data: {
          status,
          reviewedBy: req.user?.name || 'Principal Office',
        },
      });
    });

    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: 'Failed to process EMI approval.' });
  }
});

// ─── 5. SCHOLARSHIP / FEE CONCESSION ENGINE ──────────────────────────────────
const concessionSchema = z.object({
  studentId: z.string().min(1),
  amount: z.number().positive('Concession amount must be greater than 0'),
  note: z.string().min(2, 'Please specify scholarship or concession reason'),
});

router.post('/concession', authenticate, requireAdmin, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const parsed = concessionSchema.safeParse({
      ...req.body,
      amount: Number(req.body.amount),
    });
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.errors[0].message });
      return;
    }

    const student = await prisma.student.findUnique({
      where: { id: parsed.data.studentId },
      include: {
        payments: { where: { status: 'SUCCESS' } },
        installments: { where: { status: { not: 'PAID' } }, orderBy: { dueDate: 'asc' } },
      },
    });
    if (!student) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }

    const totalPaid = student.payments.reduce((s, p) => s + p.amount, 0);
    const maxWaivable = Math.max(0, student.totalAgreedFee - totalPaid);
    if (maxWaivable <= 0) {
      res.status(400).json({ error: 'Student fee is already fully paid.' });
      return;
    }

    const actualWaiver = Math.min(parsed.data.amount, maxWaivable);

    await prisma.$transaction(async (tx) => {
      await tx.student.update({
        where: { id: student.id },
        data: {
          totalAgreedFee: student.totalAgreedFee - actualWaiver,
          scholarshipAmount: (student.scholarshipAmount || 0) + actualWaiver,
          scholarshipNote: parsed.data.note.trim(),
        },
      });

      // Reduce pending installments starting from the last/highest remaining
      let remWaiver = actualWaiver;
      const reversed = [...student.installments].reverse();
      for (const inst of reversed) {
        if (remWaiver <= 0) break;
        const cut = Math.min(remWaiver, inst.remainingAmount);
        const newRemaining = Math.max(0, inst.remainingAmount - cut);
        const newAmount = Math.max(inst.paidAmount, inst.amount - cut);
        await tx.feeInstallment.update({
          where: { id: inst.id },
          data: {
            amount: newAmount,
            remainingAmount: newRemaining,
            status: newRemaining === 0 ? 'PAID' : inst.status,
          },
        });
        remWaiver -= cut;
      }
    });

    res.json({
      message: `Applied ₹${actualWaiver.toLocaleString('en-IN')} scholarship/concession (${parsed.data.note.trim()}) successfully!`,
      appliedAmount: actualWaiver,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to apply fee concession.' });
  }
});

// ─── 6. AUDIT CSV EXPORT ──────────────────────────────────────────────────────
router.get('/export-csv', authenticate, requireAdmin, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const allowedCourseIds = await getScopedCourseIds(req.user);
    const students = await prisma.student.findMany({
      where: allowedCourseIds ? { courseId: { in: allowedCourseIds } } : undefined,
      include: {
        course: true,
        payments: { where: { status: 'SUCCESS' } },
        installments: true,
      },
      orderBy: { rollNumber: 'asc' },
    });

    const rows = students.map(computeStudentRisk);
    const header = [
      'Roll Number',
      'Student Name',
      'Email',
      'Course',
      'Agreed Fee (INR)',
      'Scholarship (INR)',
      'Paid (INR)',
      'Remaining Balance (INR)',
      'Overdue (INR)',
      'AI Risk Score',
      'AI Risk Level',
    ].join(',');

    const csvLines = rows.map((r) =>
      [
        `"${r.rollNumber}"`,
        `"${r.name.replace(/"/g, '""')}"`,
        `"${r.email}"`,
        `"${r.courseCode}"`,
        r.totalAgreedFee,
        r.scholarshipAmount,
        r.totalPaid,
        r.balanceRemaining,
        r.overdueAmount,
        r.riskScore,
        `"${r.riskLevel}"`,
      ].join(',')
    );

    const csv = [header, ...csvLines].join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="feeflow-audit-report.csv"');
    res.send(csv);
  } catch {
    res.status(500).json({ error: 'Failed to export CSV report.' });
  }
});

export default router;
