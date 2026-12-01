// AI Service – Groq LLaMA-powered student query polishing & verified ledger auto-reply
// Falls back to deterministic rule-based answers if Groq is unavailable

const GROQ_API_KEY = process.env.GROQ_API_KEY || '';
const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_MODEL   = 'qwen/qwen3.8-27b';

export interface StudentContext {
  id: string;
  name: string;
  rollNumber: string;
  admissionNumber: string;
  courseCode: string;
  courseName: string;
  currentSemester: number;
  totalAgreedFee: number;
  totalPaid: number;
  remainingBalance: number;
  installments: Array<{
    title: string;
    semesterNumber: number;
    amount: number;
    paidAmount: number;
    remainingAmount: number;
    dueDate: Date | string;
    status: string;
  }>;
  recentPayments: Array<{
    amount: number;
    paymentMethod: string;
    paymentDate: Date | string;
    receiptNumber?: string;
  }>;
}

export interface AIAnalysisResult {
  category: 'FEE_INQUIRY' | 'PAYMENT_ISSUE' | 'RECEIPT_REQUEST' | 'DEADLINE_INQUIRY' | 'SCHOLARSHIP_INQUIRY' | 'GENERAL';
  polishedQuery: string;
  autoReply: string;
  requiresEscalation: boolean;
  priority: 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';
}

// ─── Groq LLM call helper ────────────────────────────────────────────────────
async function callGroq(systemPrompt: string, userMessage: string): Promise<string> {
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
      max_tokens: 512,
      temperature: 0.3,
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Groq API error ${response.status}: ${err}`);
  }

  const data: any = await response.json();
  return data.choices?.[0]?.message?.content?.trim() || '';
}

// ─── Main exported function ───────────────────────────────────────────────────
export async function analyzeAndReplyStudentQuery(
  rawQuery: string,
  context: StudentContext
): Promise<AIAnalysisResult> {
  const nextDue = context.installments.find((i) => i.status !== 'PAID');
  const nextDueDateStr = nextDue
    ? new Date(nextDue.dueDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
    : 'No pending installments';

  const ledgerSummary = `
Student: ${context.name} (${context.rollNumber})
Course: ${context.courseName} (Semester ${context.currentSemester})
Total Fee Agreed: ₹${context.totalAgreedFee.toLocaleString('en-IN')}
Total Paid: ₹${context.totalPaid.toLocaleString('en-IN')}
Remaining Balance: ₹${context.remainingBalance.toLocaleString('en-IN')}
Next Pending Installment: ${nextDue ? `${nextDue.title} – ₹${nextDue.remainingAmount.toLocaleString('en-IN')} due ${nextDueDateStr}` : 'None'}
Recent Payments: ${context.recentPayments.length > 0
    ? context.recentPayments.slice(0, 3).map(p => `₹${p.amount.toLocaleString('en-IN')} via ${p.paymentMethod} on ${new Date(p.paymentDate).toLocaleDateString('en-IN')}`).join('; ')
    : 'No payments yet'}`.trim();

  try {
    // Step 1: Polish the query using Groq
    const polishSystemPrompt = `You are an AI assistant for CampusPay, an Indian college fee management system.
Your task: Convert the student's raw query (which may be in Hindi, Hinglish, or informal English) into a clear, formal, one-sentence English inquiry.
Rules: Output ONLY the polished one sentence. No explanation. No extra text.`;

    const polishedQuery = await callGroq(polishSystemPrompt, rawQuery);

    // Step 2: Generate a verified, accurate auto-reply using Groq + real ledger data
    const replySystemPrompt = `You are CampusPay's AI Fee Support Assistant for an Indian college.
You have access to the student's verified fee ledger. Provide a helpful, accurate, empathetic reply.
Always use the exact figures from the ledger. Format amounts as ₹X,XX,XXX.
Reply in professional but friendly English. 3-5 sentences max.
If the student reports a failed payment or dispute, say the matter has been escalated to the Accounts Office.`;

    const userMessage = `Student query: "${polishedQuery}"\n\nVerified Ledger:\n${ledgerSummary}`;
    const autoReply = await callGroq(replySystemPrompt, userMessage);

    // Classify category from query
    const q = rawQuery.toLowerCase();
    let category: AIAnalysisResult['category'] = 'GENERAL';
    let requiresEscalation = false;
    let priority: AIAnalysisResult['priority'] = 'NORMAL';

    if (q.includes('balance') || q.includes('kitna') || q.includes('pending') || q.includes('dues') || q.includes('remaining')) {
      category = 'FEE_INQUIRY';
    } else if (q.includes('receipt') || q.includes('rasid') || q.includes('download') || q.includes('slip')) {
      category = 'RECEIPT_REQUEST'; priority = 'LOW';
    } else if (q.includes('date') || q.includes('deadline') || q.includes('kab')) {
      category = 'DEADLINE_INQUIRY';
    } else if (q.includes('fail') || q.includes('cut gaya') || q.includes('deduct') || q.includes('refund') || q.includes('issue') || q.includes('problem')) {
      category = 'PAYMENT_ISSUE'; requiresEscalation = true; priority = 'URGENT';
    } else if (q.includes('scholarship') || q.includes('discount') || q.includes('waiver')) {
      category = 'SCHOLARSHIP_INQUIRY';
    }

    console.log(`✅ Groq AI processed query for ${context.name}: category=${category}`);

    return {
      category,
      polishedQuery: polishedQuery || `Inquiry regarding fee and academic account for ${context.courseCode}.`,
      autoReply:     autoReply     || getFallbackReply(context, nextDue, nextDueDateStr),
      requiresEscalation,
      priority,
    };
  } catch (err: any) {
    // Groq unavailable → deterministic fallback
    console.warn('⚠️ Groq API unavailable, using deterministic fallback:', err.message);
    return analyzeAndReplyFallback(rawQuery, context, nextDue, nextDueDateStr);
  }
}

// ─── Deterministic fallback (if Groq is down) ────────────────────────────────
function getFallbackReply(context: StudentContext, nextDue: any, nextDueDateStr: string): string {
  const isCleared = context.remainingBalance <= 0;
  if (isCleared) {
    return `Dear ${context.name}, congratulations! Your total program fee of ₹${context.totalAgreedFee.toLocaleString('en-IN')} is completely cleared. You have zero outstanding balance.`;
  }
  return `Dear ${context.name}, based on your verified records for ${context.courseName} (Semester ${context.currentSemester}):
• Total Fee: ₹${context.totalAgreedFee.toLocaleString('en-IN')}
• Total Paid: ₹${context.totalPaid.toLocaleString('en-IN')}
• Outstanding Balance: ₹${context.remainingBalance.toLocaleString('en-IN')}
${nextDue ? `• Next Due: ${nextDue.title} — ₹${nextDue.remainingAmount.toLocaleString('en-IN')} by ${nextDueDateStr}` : ''}
Please pay via the "Pay Fee Online" button on your dashboard.`;
}

function analyzeAndReplyFallback(
  rawQuery: string,
  context: StudentContext,
  nextDue: any,
  nextDueDateStr: string
): AIAnalysisResult {
  const q = rawQuery.toLowerCase();
  const nextDueTitle = nextDue?.title || '';

  if (q.includes('fail') || q.includes('cut gaya') || q.includes('deduct') || q.includes('refund') || q.includes('issue') || q.includes('problem')) {
    return {
      category: 'PAYMENT_ISSUE',
      polishedQuery: `Urgent: Payment discrepancy / deduction without ledger update reported by ${context.courseCode} student.`,
      autoReply: `Dear ${context.name}, we understand there is an issue with your payment. This has been escalated to the Accounts Office with high priority. If money was deducted from your bank, please keep your bank UTR / Reference ID ready. Resolution typically takes 2-4 hours for banking gateways.`,
      requiresEscalation: true,
      priority: 'URGENT',
    };
  }

  if (q.includes('receipt') || q.includes('download') || q.includes('slip')) {
    const latest = context.recentPayments[0];
    return {
      category: 'RECEIPT_REQUEST',
      polishedQuery: `Request for official fee payment receipt download for ${context.courseCode}.`,
      autoReply: latest
        ? `Dear ${context.name}, your latest payment of ₹${latest.amount.toLocaleString('en-IN')} (${latest.paymentMethod}) is confirmed. Receipt ${latest.receiptNumber} is available under "My Receipts" in the left sidebar. Click "Download PDF" for the official stamped certificate.`
        : `Dear ${context.name}, no payment receipts are on file yet. After your first payment, official receipts are generated instantly and available under "My Receipts".`,
      requiresEscalation: false,
      priority: 'LOW',
    };
  }

  if (q.includes('date') || q.includes('deadline') || q.includes('kab')) {
    return {
      category: 'DEADLINE_INQUIRY',
      polishedQuery: `Inquiry regarding semester fee payment deadline for ${context.courseCode}.`,
      autoReply: nextDue
        ? `Dear ${context.name}, your next installment "${nextDueTitle}" of ₹${nextDue.remainingAmount.toLocaleString('en-IN')} is due on ${nextDueDateStr}. Please clear this before the due date to avoid late fee penalties and exam registration hold.`
        : `Dear ${context.name}, all your installments are currently up to date. No immediate due dates are pending.`,
      requiresEscalation: false,
      priority: 'NORMAL',
    };
  }

  // Default: balance inquiry
  return {
    category: 'FEE_INQUIRY',
    polishedQuery: `Inquiry regarding outstanding fee balance and payment schedule for ${context.courseCode}.`,
    autoReply: getFallbackReply(context, nextDue, nextDueDateStr),
    requiresEscalation: false,
    priority: 'NORMAL',
  };
}
