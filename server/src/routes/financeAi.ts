import { Router, Request, Response } from 'express';
import os from 'os';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { authenticate, requireAdmin, AuthenticatedRequest } from '../middleware/auth.js';
import { PaymentPolicyError, processStudentPayment } from '../utils/paymentProcessor.js';
import { computeStudentPaymentPolicy } from '../utils/feeScheduleRules.js';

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
    const next60 = new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000);
    const next90 = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);

    let forecast30Day = 0;
    let forecast60Day = 0;
    let forecast90Day = 0;
    let grossDue30 = 0;
    let grossDue60 = 0;
    let grossDue90 = 0;

    for (const s of students) {
      const risk = analyzed.find((x) => x.studentId === s.id);
      const collectionProb = risk?.riskLevel === 'HIGH' ? 0.55 : risk?.riskLevel === 'MEDIUM' ? 0.8 : 0.95;

      for (const inst of s.installments) {
        if (inst.status !== 'PAID') {
          const due = new Date(inst.dueDate);
          const rem = inst.remainingAmount || 0;
          const weighted = Math.round(rem * collectionProb);
          if (due <= next30) {
            grossDue30 += rem;
            forecast30Day += weighted;
          }
          if (due <= next60) {
            grossDue60 += rem;
            forecast60Day += weighted;
          }
          if (due <= next90) {
            grossDue90 += rem;
            forecast90Day += weighted;
          }
        }
      }
    }

    const cashflowSeries = [
      { horizon: '0–30 Days', expectedRecovery: forecast30Day, grossScheduled: grossDue30 },
      { horizon: '0–60 Days', expectedRecovery: forecast60Day, grossScheduled: grossDue60 },
      { horizon: '0–90 Days', expectedRecovery: forecast90Day, grossScheduled: grossDue90 },
    ];

    // AI Anomaly & Duplicate Guard
    const anomalies: Array<{
      id: string;
      type: 'DUPLICATE_UTR' | 'RAPID_DUPLICATE_PAYMENT' | 'HIGH_WAIVER_RATIO' | 'OVERPAYMENT_MISMATCH';
      severity: 'HIGH' | 'MEDIUM';
      title: string;
      detail: string;
      studentName: string;
      rollNumber: string;
    }> = [];

    const utrMap = new Map<string, Array<{ studentName: string; rollNumber: string; amount: number; id: string }>>();
    for (const s of students) {
      const fullName = `${s.firstName} ${s.lastName}`.trim();
      const sortedPays = [...s.payments].sort(
        (a, b) => new Date(a.paymentDate).getTime() - new Date(b.paymentDate).getTime()
      );

      for (let i = 0; i < sortedPays.length; i++) {
        const p = sortedPays[i];
        const ref = (p.transactionRef || '').trim().toUpperCase();
        if (ref && !['CASH-COUNTER', 'N/A', 'NA'].includes(ref)) {
          const list = utrMap.get(ref) || [];
          list.push({ studentName: fullName, rollNumber: s.rollNumber, amount: p.amount, id: p.id });
          utrMap.set(ref, list);
        }

        if (i > 0) {
          const prev = sortedPays[i - 1];
          const diffMs = Math.abs(new Date(p.paymentDate).getTime() - new Date(prev.paymentDate).getTime());
          if (diffMs < 5 * 60 * 1000 && p.amount === prev.amount) {
            anomalies.push({
              id: `rapid-${p.id}`,
              type: 'RAPID_DUPLICATE_PAYMENT',
              severity: 'MEDIUM',
              title: 'Rapid Double-Charge Check',
              detail: `Two identical ₹${p.amount.toLocaleString('en-IN')} payments within 5 minutes`,
              studentName: fullName,
              rollNumber: s.rollNumber,
            });
          }
        }
      }

      const originalFee = s.totalAgreedFee + (s.scholarshipAmount || 0);
      if (originalFee > 0 && (s.scholarshipAmount || 0) / originalFee > 0.35) {
        anomalies.push({
          id: `waiver-${s.id}`,
          type: 'HIGH_WAIVER_RATIO',
          severity: 'MEDIUM',
          title: 'High Fee Waiver Ratio (>35%)',
          detail: `₹${(s.scholarshipAmount || 0).toLocaleString('en-IN')} concession applied (${Math.round(
            ((s.scholarshipAmount || 0) / originalFee) * 100
          )}% of program fee)`,
          studentName: fullName,
          rollNumber: s.rollNumber,
        });
      }

      const totalPaid = s.payments.reduce((acc, p) => acc + p.amount, 0);
      if (totalPaid > s.totalAgreedFee + 1) {
        anomalies.push({
          id: `overpay-${s.id}`,
          type: 'OVERPAYMENT_MISMATCH',
          severity: 'HIGH',
          title: 'Excess Overpayment Detected',
          detail: `Paid ₹${totalPaid.toLocaleString('en-IN')} vs agreed ₹${s.totalAgreedFee.toLocaleString('en-IN')} — check refund`,
          studentName: fullName,
          rollNumber: s.rollNumber,
        });
      }
    }

    for (const [ref, hits] of utrMap.entries()) {
      if (hits.length > 1) {
        anomalies.push({
          id: `utr-${ref}`,
          type: 'DUPLICATE_UTR',
          severity: 'HIGH',
          title: `Duplicate UTR / Ref (${ref})`,
          detail: `Same transaction reference used ${hits.length} times across ${hits.map((h) => h.rollNumber).join(', ')}`,
          studentName: hits.map((h) => h.studentName).join(', '),
          rollNumber: hits[0].rollNumber,
        });
      }
    }

    // AI Scholarship & Fee Concession Recommender
    const scholarshipRecommendations = analyzed
      .filter((s) => s.balanceRemaining >= 5000 && s.overdueAmount === 0 && s.paidPercent >= 25 && s.scholarshipAmount === 0)
      .slice(0, 5)
      .map((s) => {
        const pct = s.paidPercent >= 70 ? 10 : 5;
        const suggestedAmount = Math.min(s.balanceRemaining, Math.round((s.balanceRemaining * pct) / 100 / 500) * 500 || 2000);
        return {
          studentId: s.studentId,
          name: s.name,
          rollNumber: s.rollNumber,
          courseCode: s.courseCode,
          paidPercent: s.paidPercent,
          balanceRemaining: s.balanceRemaining,
          suggestedAmount,
          suggestedNote:
            s.paidPercent >= 70
              ? 'AI Early-Clearance Merit Grant (Zero Overdue)'
              : 'AI Timely-Payer Retention Concession',
          aiRationale: `${s.paidPercent}% fee cleared on schedule with 0 overdue days — eligible for ₹${suggestedAmount.toLocaleString('en-IN')} early-settlement incentive.`,
        };
      });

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
        forecast60Day,
        forecast90Day,
      },
      cashflowSeries,
      anomalies,
      scholarshipRecommendations,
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

    // Payment method totals for Ask Your Ledger
    const methodTotals: Record<string, number> = { UPI: 0, CASH: 0, BANK_TRANSFER: 0, ONLINE: 0 };
    for (const s of students) {
      for (const p of s.payments) {
        methodTotals[p.paymentMethod] = (methodTotals[p.paymentMethod] || 0) + p.amount;
      }
    }

    // Structured Natural-Language Ledger Filter ("Ask Your Ledger")
    const qLower = parsed.data.question.toLowerCase();
    const knownCodes = Array.from(new Set<string>(analyzed.map((s: any) => String(s.courseCode || '').toUpperCase())));
    const matchedCourse = knownCodes.find((code) => qLower.includes(code.toLowerCase()) || (code.includes('BTECH') && qLower.includes('btech')));

    let amountThreshold: number | null = null;
    const numMatch = qLower.match(/(\d[\d,]*)\s*(k)?/);
    if (numMatch) {
      const base = parseInt(numMatch[1].replace(/,/g, ''), 10);
      if (!Number.isNaN(base) && base >= 100) {
        amountThreshold = numMatch[2] === 'k' ? base * 1000 : base;
      } else if (!Number.isNaN(base) && numMatch[2] === 'k') {
        amountThreshold = base * 1000;
      }
    }

    let matchedStudents = analyzed.filter((s) => {
      if (matchedCourse && s.courseCode.toUpperCase() !== matchedCourse) return false;
      if (qLower.includes('overdue') && s.overdueAmount <= 0) return false;
      if ((qLower.includes('high risk') || qLower.includes('defaulter')) && s.riskLevel !== 'HIGH') return false;
      if ((qLower.includes('paid') || qLower.includes('cleared') || qLower.includes('no dues')) && !qLower.includes('pending') && !qLower.includes('due') && s.balanceRemaining > 0) return false;
      if ((qLower.includes('due') || qLower.includes('pending') || qLower.includes('baaki')) && s.balanceRemaining <= 0) return false;
      if (amountThreshold !== null) {
        const targetVal = qLower.includes('overdue') ? s.overdueAmount : qLower.includes('paid') ? s.totalPaid : s.balanceRemaining;
        if (targetVal < amountThreshold) return false;
      }
      return true;
    });

    if (matchedStudents.length === 0 && !matchedCourse && amountThreshold === null) {
      matchedStudents = topOverdue;
    }
    matchedStudents = matchedStudents.slice(0, 12);

    const financeContext = `
Live CampusPay Financial Ledger Snapshot:
- Total Enrolled Students: ${analyzed.length}
- Total Agreed Program Revenue: INR ${totalAgreed.toLocaleString('en-IN')}
- Total Collected to Date: INR ${totalCollected.toLocaleString('en-IN')} (UPI: INR ${methodTotals.UPI.toLocaleString('en-IN')}, Online: INR ${methodTotals.ONLINE.toLocaleString('en-IN')}, Bank Transfer: INR ${methodTotals.BANK_TRANSFER.toLocaleString('en-IN')}, Cash: INR ${methodTotals.CASH.toLocaleString('en-IN')})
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

    const fallbackAnswer = `Based on live college records (${analyzed.length} students): Total Collected is ₹${totalCollected.toLocaleString('en-IN')} (UPI: ₹${methodTotals.UPI.toLocaleString('en-IN')}, Online: ₹${methodTotals.ONLINE.toLocaleString('en-IN')}), Pending Dues stand at ₹${totalPending.toLocaleString('en-IN')}, and Overdue Amount is ₹${totalOverdue.toLocaleString('en-IN')}. Matched ${matchedStudents.length} student record(s) below.`;

    res.json({
      answer: aiAnswer || fallbackAnswer,
      metrics: {
        totalAgreed,
        totalCollected,
        totalPending,
        totalOverdue,
        highRiskCount: highRiskStudents.length,
        methodTotals,
        courseBreakdown,
      },
      topOverdue,
      matchedStudents,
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

// ─── 7. AUTOMATED LATE-FINE ENGINE & PRINCIPAL WAIVER ─────────────────────────
router.post('/apply-late-fines', authenticate, requireAdmin, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const perDayFine = Math.max(10, Math.min(500, Number(req.body?.perDayFine || 50)));
    const maxCap = Math.max(100, Math.min(10000, Number(req.body?.maxCap || 1000)));
    const now = new Date();

    const overdueInstallments = await prisma.feeInstallment.findMany({
      where: {
        status: { not: 'PAID' },
        dueDate: { lt: now },
      },
      include: {
        student: { select: { id: true, firstName: true, lastName: true, rollNumber: true } },
      },
    });

    let updatedCount = 0;
    let totalLateFinesAdded = 0;
    const affectedStudentIds = new Set<string>();

    for (const inst of overdueInstallments) {
      const daysOverdue = Math.max(1, Math.floor((now.getTime() - new Date(inst.dueDate).getTime()) / (1000 * 60 * 60 * 24)));
      const computedFine = Math.min(maxCap, daysOverdue * perDayFine);
      await prisma.feeInstallment.update({
        where: { id: inst.id },
        data: {
          lateFine: computedFine,
          lateFineNote: `Auto late fine (${daysOverdue}d overdue @ ₹${perDayFine}/day, cap ₹${maxCap})`,
          status: inst.paidAmount > 0 ? 'PARTIAL' : 'OVERDUE',
        },
      });
      updatedCount++;
      totalLateFinesAdded += computedFine;
      affectedStudentIds.add(inst.studentId);
    }

    res.json({
      updatedCount,
      affectedStudentsCount: affectedStudentIds.size,
      totalLateFinesAdded,
      message: `Evaluated ${updatedCount} overdue installment(s) across ${affectedStudentIds.size} student(s) (Total active fines: ₹${totalLateFinesAdded.toLocaleString('en-IN')}).`,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to apply automated late fines.' });
  }
});

router.post('/waive-late-fine', authenticate, requireAdmin, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const installmentId = String(req.body?.installmentId || '');
    const reason = String(req.body?.reason || 'Principal Discretionary Waiver').trim();
    if (!installmentId) {
      res.status(400).json({ error: 'Installment ID is required.' });
      return;
    }

    const updated = await prisma.feeInstallment.update({
      where: { id: installmentId },
      data: {
        lateFine: 0,
        lateFineNote: `Waived by ${req.user?.name || 'Admin'}: ${reason}`,
      },
    });

    res.json({
      message: `Late fine waived for ${updated.title}.`,
      installment: updated,
    });
  } catch {
    res.status(500).json({ error: 'Failed to waive late fine.' });
  }
});

// ─── 8. PUBLIC QR "NO-DUES" / EXAM HALL-TICKET CLEARANCE VERIFICATION ──────────
router.get('/verify-no-dues/:rollNumber', async (req: Request, res: Response): Promise<void> => {
  try {
    const roll = String(req.params.rollNumber || '').trim().toUpperCase();
    const student = await prisma.student.findUnique({
      where: { rollNumber: roll },
      include: {
        course: true,
        payments: { where: { status: 'SUCCESS' } },
        installments: true,
      },
    });

    if (!student) {
      res.status(404).json({ valid: false, message: 'Student roll number not found in CampusPay ERP.' });
      return;
    }

    const totalPaid = student.payments.reduce((s, p) => s + p.amount, 0);
    const balanceRemaining = Math.max(0, student.totalAgreedFee - totalPaid);
    const totalLateFine = student.installments
      .filter((i) => i.status !== 'PAID')
      .reduce((s, i) => s + (i.lateFine || 0), 0);
    const clearanceStatus = balanceRemaining <= 0 && totalLateFine <= 0 ? 'CLEARED' : 'PENDING';

    res.json({
      valid: true,
      clearanceStatus,
      studentName: `${student.firstName} ${student.lastName}`.trim(),
      rollNumber: student.rollNumber,
      admissionNumber: student.admissionNumber,
      course: `${student.course.name} (${student.course.code})`,
      currentSemester: student.currentSemester,
      academicYear: student.academicYear,
      totalAgreedFee: student.totalAgreedFee,
      totalPaid,
      balanceRemaining,
      totalLateFine,
      verifiedAt: new Date().toISOString(),
    });
  } catch {
    res.status(500).json({ valid: false, message: 'No-Dues verification service error.' });
  }
});

// ─── 9. SHAREABLE PARENT PAYMENT LINK & PUBLIC CHECKOUT ───────────────────────
async function ensureParentPayToken(studentId: string): Promise<string | null> {
  const s = await prisma.student.findUnique({ where: { id: studentId } });
  if (!s) return null;
  if (s.parentPayToken) return s.parentPayToken;
  const token = `CP-${s.rollNumber.toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  await prisma.student.update({
    where: { id: s.id },
    data: { parentPayToken: token },
  });
  return token;
}

router.post('/parent-pay-link', authenticate, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const targetStudentId =
      req.user?.role === 'STUDENT'
        ? req.user.studentId
        : String(req.body?.studentId || '');
    if (!targetStudentId) {
      res.status(400).json({ error: 'Student ID is required.' });
      return;
    }
    const token = await ensureParentPayToken(targetStudentId);
    if (!token) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }
    res.json({ token, path: `/parent-pay/${token}` });
  } catch {
    res.status(500).json({ error: 'Failed to generate Parent Pay Link.' });
  }
});

router.get('/parent-pay/:token', async (req: Request, res: Response): Promise<void> => {
  try {
    const token = String(req.params.token || '').trim().toUpperCase();
    const student = await prisma.student.findUnique({
      where: { parentPayToken: token },
      include: {
        course: true,
        payments: { where: { status: 'SUCCESS' } },
        installments: { orderBy: [{ semesterNumber: 'asc' }, { installmentNumber: 'asc' }] },
      },
    });
    if (!student) {
      res.status(404).json({ error: 'Invalid or expired Parent Payment Link.' });
      return;
    }

    const totalPaid = student.payments.reduce((s, p) => s + p.amount, 0);
    const balanceRemaining = Math.max(0, student.totalAgreedFee - totalPaid);
    const pendingInstallments = student.installments.filter((i) => i.status !== 'PAID');

    res.json({
      token,
      studentId: student.id,
      studentName: `${student.firstName} ${student.lastName}`.trim(),
      rollNumber: student.rollNumber,
      guardianName: student.guardianName,
      courseCode: student.course.code,
      courseName: student.course.name,
      currentSemester: student.currentSemester,
      academicYear: student.academicYear,
      totalAgreedFee: student.totalAgreedFee,
      totalPaid,
      balanceRemaining,
      feeHeadsBreakdown: {
        tuitionPerSem: student.course.semesterFee,
        examFeePerSem: student.course.examFeePerSem,
        libraryFeePerSem: student.course.libraryFeePerSem,
        hostelFeePerSem: student.hostelOpted ? student.course.hostelFeePerSem || 18000 : 0,
        busFeePerSem: student.transportOpted ? student.busFeePerSem : 0,
        admissionFee: student.course.admissionFee,
        cautionDeposit: student.course.cautionDeposit ?? 2500,
      },
      pendingInstallments,
      paymentPolicy: computeStudentPaymentPolicy(student),
    });
  } catch {
    res.status(500).json({ error: 'Failed to load Parent Pay Link details.' });
  }
});

const parentPayCheckoutSchema = z.object({
  amount: z.number().positive('Amount must be greater than 0'),
  paymentMethod: z.enum(['UPI', 'ONLINE', 'BANK_TRANSFER']).default('UPI'),
  transactionRef: z.string().optional(),
  installmentId: z.string().uuid().optional(),
  paymentPlan: z.enum(['INSTALLMENT', 'ANNUAL_1_YEAR']).optional(),
});

router.post('/parent-pay/:token/checkout', async (req: Request, res: Response): Promise<void> => {
  try {
    const token = String(req.params.token || '').trim().toUpperCase();
    const student = await prisma.student.findUnique({ where: { parentPayToken: token } });
    if (!student) {
      res.status(404).json({ error: 'Invalid or expired Parent Payment Link.' });
      return;
    }

    const parsed = parentPayCheckoutSchema.safeParse({
      ...req.body,
      amount: Number(req.body?.amount),
    });
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.errors[0].message });
      return;
    }

    const result = await processStudentPayment({
      studentId: student.id,
      amount: parsed.data.amount,
      paymentMethod: parsed.data.paymentMethod,
      transactionRef: parsed.data.transactionRef,
      installmentId: parsed.data.installmentId,
      paymentPlan: parsed.data.paymentPlan,
      enforceStudentPolicy: true,
      notes:
        parsed.data.paymentPlan === 'ANNUAL_1_YEAR'
          ? '1-Year Annual Fee Paid via Shareable Parent Quick-Pay Link'
          : 'Paid via Shareable Parent Quick-Pay Link',
      recordedBy: `Parent Quick-Pay (${student.guardianName})`,
    });

    res.status(201).json(result);
  } catch (err: any) {
    if (err instanceof PaymentPolicyError) {
      res.status(400).json({ error: err.message });
      return;
    }
    res.status(500).json({ error: 'Parent payment checkout failed.' });
  }
});

// ─── 10. QR SCAN-TO-PAY MOBILE SIMULATION SESSIONS (NON-REAL PAYMENT) ─────────
function readPublicQrOrigin(): string {
  if (process.env.PUBLIC_QR_ORIGIN) return process.env.PUBLIC_QR_ORIGIN.trim().replace(/\/$/, '');
  try {
    const originFile = path.resolve(process.cwd(), '.public-qr-origin');
    if (fs.existsSync(originFile)) {
      const val = fs.readFileSync(originFile, 'utf-8').trim().replace(/\/$/, '');
      if (val.startsWith('http')) return val;
    }
  } catch {}
  return '';
}

function getLanIpv4(): string {
  const nets = os.networkInterfaces();
  const candidates: Array<{ name: string; address: string }> = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        candidates.push({ name, address: net.address });
      }
    }
  }
  const wifi = candidates.find((c) => /wi-fi|wlan|wireless/i.test(c.name));
  if (wifi) return wifi.address;
  const lan = candidates.find((c) => c.address.startsWith('192.168.') || c.address.startsWith('10.'));
  return lan?.address || candidates[0]?.address || 'localhost';
}

const createQrSessionSchema = z.object({
  studentId: z.string().uuid(),
  installmentId: z.string().uuid().optional(),
  suggestedAmount: z.number().positive(),
});

router.post('/qr-session', authenticate, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const parsed = createQrSessionSchema.safeParse({
      ...req.body,
      suggestedAmount: Number(req.body?.suggestedAmount || 0),
    });
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.errors[0].message });
      return;
    }

    if (req.user?.role === 'STUDENT' && req.user.studentId !== parsed.data.studentId) {
      res.status(403).json({ error: 'Unauthorized student QR session.' });
      return;
    }

    const token = `QR-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    const session = await prisma.qrPaySession.create({
      data: {
        token,
        studentId: parsed.data.studentId,
        installmentId: parsed.data.installmentId || null,
        suggestedAmount: parsed.data.suggestedAmount,
        status: 'WAITING',
        expiresAt,
      },
    });

    res.status(201).json({
      session,
      lanIp: getLanIpv4(),
      publicOrigin: readPublicQrOrigin(),
    });
  } catch {
    res.status(500).json({ error: 'Failed to initialize QR payment session.' });
  }
});

router.get('/qr-session/:token', async (req: Request, res: Response): Promise<void> => {
  try {
    const token = String(req.params.token || '').trim().toUpperCase();
    const session = await prisma.qrPaySession.findUnique({ where: { token } });
    if (!session) {
      res.status(404).json({ error: 'QR session not found.' });
      return;
    }

    const student = await prisma.student.findUnique({
      where: { id: session.studentId },
      include: {
        course: { select: { code: true, name: true } },
        payments: { where: { status: 'SUCCESS' }, select: { amount: true } },
      },
    });
    if (!student) {
      res.status(404).json({ error: 'Student not found for QR session.' });
      return;
    }

    const totalPaid = student.payments.reduce((s, p) => s + p.amount, 0);
    const balanceRemaining = Math.max(0, student.totalAgreedFee - totalPaid);
    const isExpired = session.status !== 'PAID' && new Date(session.expiresAt) < new Date();

    let receipt = null;
    if (session.receiptId) {
      receipt = await prisma.receipt.findUnique({ where: { id: session.receiptId } });
    }

    res.json({
      token: session.token,
      publicOrigin: readPublicQrOrigin(),
      status: isExpired ? 'EXPIRED' : session.status,
      suggestedAmount: session.suggestedAmount,
      paidAmount: session.paidAmount,
      appName: session.appName,
      receiptId: session.receiptId,
      receiptNumber: session.receiptNumber,
      receipt,
      expiresAt: session.expiresAt,
      student: {
        id: student.id,
        name: `${student.firstName} ${student.lastName}`.trim(),
        rollNumber: student.rollNumber,
        email: student.email,
        courseCode: student.course.code,
        courseName: student.course.name,
        currentSemester: student.currentSemester,
        totalAgreedFee: student.totalAgreedFee,
        totalPaid,
        balanceRemaining,
      },
    });
  } catch {
    res.status(500).json({ error: 'Failed to load QR session.' });
  }
});

router.post('/qr-session/:token/scanned', async (req: Request, res: Response): Promise<void> => {
  try {
    const token = String(req.params.token || '').trim().toUpperCase();
    const session = await prisma.qrPaySession.findUnique({ where: { token } });
    if (!session) {
      res.status(404).json({ error: 'QR session not found.' });
      return;
    }
    if (session.status === 'WAITING') {
      const updated = await prisma.qrPaySession.update({
        where: { token },
        data: { status: 'SCANNED', scannedAt: new Date() },
      });
      res.json(updated);
      return;
    }
    res.json(session);
  } catch {
    res.status(500).json({ error: 'Failed to mark QR session scanned.' });
  }
});

const qrConfirmSchema = z.object({
  amount: z.number().positive('Please enter a valid payment amount greater than 0'),
  appName: z.string().default('UPI Demo'),
  paymentPlan: z.enum(['INSTALLMENT', 'ANNUAL_1_YEAR']).optional(),
});

router.post('/qr-session/:token/confirm', async (req: Request, res: Response): Promise<void> => {
  try {
    const token = String(req.params.token || '').trim().toUpperCase();
    const session = await prisma.qrPaySession.findUnique({ where: { token } });
    if (!session) {
      res.status(404).json({ error: 'QR payment session not found.' });
      return;
    }
    if (session.status === 'PAID') {
      res.status(400).json({ error: 'This QR payment session has already been completed.' });
      return;
    }
    if (new Date(session.expiresAt) < new Date()) {
      res.status(400).json({ error: 'QR session expired. Please generate a fresh QR code on screen.' });
      return;
    }

    const parsed = qrConfirmSchema.safeParse({
      ...req.body,
      amount: Number(req.body?.amount),
    });
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.errors[0].message });
      return;
    }

    const student = await prisma.student.findUnique({
      where: { id: session.studentId },
      include: { payments: { where: { status: 'SUCCESS' }, select: { amount: true } } },
    });
    if (!student) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }

    const totalPaid = student.payments.reduce((s, p) => s + p.amount, 0);
    const balanceRemaining = Math.max(0, student.totalAgreedFee - totalPaid);
    if (balanceRemaining <= 0) {
      res.status(400).json({ error: 'Student fee is already 100% cleared.' });
      return;
    }
    if (parsed.data.amount > balanceRemaining) {
      res.status(400).json({
        error: `Entered amount ₹${parsed.data.amount.toLocaleString('en-IN')} exceeds remaining balance ₹${balanceRemaining.toLocaleString('en-IN')}.`,
      });
      return;
    }

    const simRef = `QR-DEMO-${Date.now().toString().slice(-8)}`;
    const result = await processStudentPayment({
      studentId: session.studentId,
      amount: parsed.data.amount,
      paymentMethod: 'UPI',
      transactionRef: simRef,
      installmentId: session.installmentId || undefined,
      paymentPlan: parsed.data.paymentPlan,
      enforceStudentPolicy: true,
      notes:
        parsed.data.paymentPlan === 'ANNUAL_1_YEAR'
          ? `1-Year Annual Fee via Simulated Mobile QR (${parsed.data.appName} - No Real Money)`
          : `Simulated Mobile QR Payment (${parsed.data.appName} - No Real Money)`,
      recordedBy: `Mobile QR Scan Demo (${parsed.data.appName})`,
    });

    if (!result) {
      res.status(500).json({ error: 'Failed to process simulated QR payment.' });
      return;
    }

    await prisma.qrPaySession.update({
      where: { token },
      data: {
        status: 'PAID',
        paidAmount: parsed.data.amount,
        appName: parsed.data.appName,
        receiptId: result.receipt.id,
        receiptNumber: result.receipt.receiptNumber,
        paidAt: new Date(),
      },
    });

    res.status(201).json(result);
  } catch (err: any) {
    if (err instanceof PaymentPolicyError) {
      res.status(400).json({ error: err.message });
      return;
    }
    res.status(500).json({ error: 'Failed to confirm simulated QR payment.' });
  }
});

export default router;
