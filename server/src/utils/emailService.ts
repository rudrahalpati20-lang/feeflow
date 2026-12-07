import { prisma } from '../lib/prisma.js';
import { generateReceiptPdfBuffer } from './receiptGenerator.js';

const SENDGRID_API_KEY = process.env.SENDGRID_API_KEY || '';
const SENDGRID_FROM_EMAIL = process.env.SENDGRID_FROM_EMAIL || 'gepic3287@gmail.com';
const SENDGRID_FROM_NAME = process.env.SENDGRID_FROM_NAME || 'CampusPay Academic ERP';

export interface SendEmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
  studentId?: string;
  type: 'PAYMENT_RECEIPT' | 'FEE_REMINDER' | 'AI_SUPPORT_AUTOREPLY' | 'TICKET_NOTICE';
  hasAttachment?: boolean;
  attachments?: Array<{
    content: string;
    filename: string;
    type: string;
    disposition?: 'attachment' | 'inline';
  }>;
}

export async function sendEmail({
  to,
  subject,
  html,
  text,
  studentId,
  type,
  hasAttachment = false,
  attachments,
}: SendEmailOptions): Promise<{ success: boolean; messageId?: string; error?: string }> {
  try {
    console.log(`📧 Dispatching SendGrid email to ${to} [Type: ${type}, Subject: "${subject}"]`);

    const payload: Record<string, any> = {
      personalizations: [
        {
          to: [{ email: to.trim() }],
          subject,
        },
      ],
      from: {
        email: SENDGRID_FROM_EMAIL,
        name: SENDGRID_FROM_NAME,
      },
      content: [
        {
          type: 'text/html',
          value: html,
        },
      ],
    };

    if (attachments && attachments.length > 0) {
      payload.attachments = attachments.map((a) => ({
        content: a.content,
        filename: a.filename,
        type: a.type,
        disposition: a.disposition || 'attachment',
      }));
    }

    const response = await fetch('https://api.sendgrid.com/v3/mail/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${SENDGRID_API_KEY}`,
      },
      body: JSON.stringify(payload),
    });

    const msgId = response.headers.get('x-message-id') || `SG-${Date.now()}`;

    if (response.status === 200 || response.status === 202) {
      console.log(`✅ SendGrid Email sent successfully to ${to} (Message-ID: ${msgId})`);

      // Record in database
      await prisma.emailNotification.create({
        data: {
          studentId: studentId || null,
          recipientEmail: to,
          subject,
          type,
          status: 'SENT',
          sendgridMsgId: msgId,
          hasAttachment,
          contentPreview: text || subject,
        },
      });

      return { success: true, messageId: msgId };
    } else {
      const errBody = await response.text();
      console.warn(`⚠️ SendGrid API responded with status ${response.status}:`, errBody);

      // Log in DB with status
      await prisma.emailNotification.create({
        data: {
          studentId: studentId || null,
          recipientEmail: to,
          subject,
          type,
          status: 'FAILED',
          sendgridMsgId: msgId,
          contentPreview: text || subject,
        },
      });

      return { success: false, error: `SendGrid error: ${errBody}` };
    }
  } catch (err: any) {
    console.error('❌ Error sending SendGrid email:', err);

    try {
      await prisma.emailNotification.create({
        data: {
          studentId: studentId || null,
          recipientEmail: to,
          subject,
          type,
          status: 'FAILED',
          contentPreview: text || subject,
        },
      });
    } catch {}

    return { success: false, error: err.message };
  }
}

// 1. Payment Receipt Email (with Official Stamped PDF Attachment)
export async function sendPaymentReceiptEmail(params: {
  studentEmail: string;
  studentName: string;
  rollNumber: string;
  admissionNumber?: string;
  courseName?: string;
  currentSemester?: number;
  phone?: string;
  guardianName?: string;
  receiptNumber: string;
  amountPaid: number;
  paymentMethod: string;
  transactionRef: string;
  balanceRemaining: number;
  totalAgreedFee?: number;
  totalPaidFee?: number;
  recordedBy?: string;
  issuedAt?: Date | string;
  studentId: string;
}) {
  const subject = `Fee Payment Receipt ${params.receiptNumber} – CampusPay Academic ERP`;

  let pdfAttachments: Array<{ content: string; filename: string; type: string; disposition: 'attachment' }> = [];
  try {
    const pdfBuf = await generateReceiptPdfBuffer({
      receiptNumber: params.receiptNumber,
      issuedAt: params.issuedAt || new Date(),
      student: {
        name: params.studentName,
        rollNumber: params.rollNumber,
        admissionNumber: params.admissionNumber || 'N/A',
        courseName: params.courseName || 'Academic Program',
        currentSemester: params.currentSemester || 1,
        email: params.studentEmail,
        phone: params.phone || 'N/A',
        guardianName: params.guardianName || 'Parent / Guardian',
      },
      payment: {
        amountPaid: params.amountPaid,
        paymentMethod: params.paymentMethod,
        transactionRef: params.transactionRef,
        paymentDate: params.issuedAt || new Date(),
        recordedBy: params.recordedBy || 'CampusPay Gateway',
      },
      balance: {
        totalFee: params.totalAgreedFee ?? params.amountPaid + params.balanceRemaining,
        totalPaid: params.totalPaidFee ?? params.amountPaid,
        remainingBalance: params.balanceRemaining,
      },
    });
    pdfAttachments = [
      {
        content: pdfBuf.toString('base64'),
        filename: `${params.receiptNumber}.pdf`,
        type: 'application/pdf',
        disposition: 'attachment',
      },
    ];
  } catch (pdfErr) {
    console.warn('⚠️ Failed to generate PDF attachment for receipt email:', pdfErr);
  }

  const html = `
    <!DOCTYPE html>
    <html>
    <head><meta charset="utf-8"></head>
    <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 24px; color: #1e293b;">
      <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05);">
        <div style="background: linear-gradient(90deg, #312e81, #4f46e5); padding: 24px; color: #ffffff;">
          <h1 style="margin: 0; font-size: 20px; font-weight: 700; letter-spacing: -0.5px;">CampusPay Academic ERP</h1>
          <p style="margin: 4px 0 0 0; font-size: 13px; color: #c7d2fe;">Official Fee Collection & PDF Receipt Acknowledgment</p>
        </div>
        
        <div style="padding: 24px;">
          <div style="display: inline-block; padding: 4px 12px; background-color: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 9999px; color: #065f46; font-size: 12px; font-weight: 600; margin-bottom: 16px;">
            Payment Completed • Official PDF Receipt Attached
          </div>
          
          <h2 style="font-size: 18px; margin: 0 0 8px 0; color: #0f172a;">Dear ${params.studentName},</h2>
          <p style="font-size: 14px; line-height: 1.5; color: #475569; margin: 0 0 20px 0;">
            We acknowledge receipt of your fee payment of <strong>INR ${params.amountPaid.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong>. Your official stamped PDF receipt (<strong>${params.receiptNumber}.pdf</strong>) is attached directly to this email.
          </p>

          <table style="width: 100%; border-collapse: collapse; font-size: 13px; margin-bottom: 24px;">
            <tr style="border-bottom: 1px solid #f1f5f9;">
              <td style="padding: 10px 0; color: #64748b;">Receipt Number:</td>
              <td style="padding: 10px 0; font-weight: 700; color: #4338ca; text-align: right; font-family: monospace;">${params.receiptNumber}</td>
            </tr>
            <tr style="border-bottom: 1px solid #f1f5f9;">
              <td style="padding: 10px 0; color: #64748b;">Roll Number:</td>
              <td style="padding: 10px 0; font-weight: 600; color: #0f172a; text-align: right;">${params.rollNumber}</td>
            </tr>
            <tr style="border-bottom: 1px solid #f1f5f9;">
              <td style="padding: 10px 0; color: #64748b;">Payment Method:</td>
              <td style="padding: 10px 0; font-weight: 600; color: #0f172a; text-align: right;">${params.paymentMethod}</td>
            </tr>
            <tr style="border-bottom: 1px solid #f1f5f9;">
              <td style="padding: 10px 0; color: #64748b;">Transaction Reference / UTR:</td>
              <td style="padding: 10px 0; font-family: monospace; color: #475569; text-align: right;">${params.transactionRef}</td>
            </tr>
            <tr style="border-bottom: 2px solid #e2e8f0;">
              <td style="padding: 12px 0; font-weight: 700; color: #0f172a;">Amount Paid:</td>
              <td style="padding: 12px 0; font-weight: 700; color: #059669; font-size: 16px; text-align: right;">INR ${params.amountPaid.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
            </tr>
            <tr>
              <td style="padding: 10px 0; color: #64748b;">Remaining Program Balance:</td>
              <td style="padding: 10px 0; font-weight: 700; color: #dc2626; text-align: right;">INR ${params.balanceRemaining.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
            </tr>
          </table>

          <div style="background-color: #eef2ff; border: 1px solid #c7d2fe; border-radius: 8px; padding: 16px; margin-bottom: 20px; font-size: 12px; color: #3730a3;">
            <p style="margin: 0 0 6px 0; font-weight: 700;">Important Instructions:</p>
            <p style="margin: 0;">Please keep the attached PDF receipt (<strong>${params.receiptNumber}.pdf</strong>) for your records, exam hall-ticket clearance, and scholarship verification.</p>
          </div>

          <p style="font-size: 12px; color: #94a3b8; margin: 0; text-align: center;">
            This is an automated verified communication from CampusPay Academic ERP on behalf of the Accounts Office.
          </p>
        </div>
      </div>
    </body>
    </html>
  `;

  return sendEmail({
    to: params.studentEmail,
    subject,
    html,
    text: `Fee Payment Acknowledgment: Received INR ${params.amountPaid} for ${params.studentName} (Receipt: ${params.receiptNumber}). Remaining balance: INR ${params.balanceRemaining}.`,
    studentId: params.studentId,
    type: 'PAYMENT_RECEIPT',
    hasAttachment: pdfAttachments.length > 0,
    attachments: pdfAttachments,
  });
}

// 2. Fee Reminder Email
export async function sendFeeReminderEmail(params: {
  studentEmail: string;
  studentName: string;
  courseCode: string;
  pendingAmount: number;
  dueDate: Date | string;
  installmentTitle: string;
  studentId: string;
}) {
  const subject = `Fee Payment Reminder: Pending Dues for ${params.courseCode} - CampusPay`;
  const formattedDueDate = new Date(params.dueDate).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const html = `
    <!DOCTYPE html>
    <html>
    <head><meta charset="utf-8"></head>
    <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 24px; color: #1e293b;">
      <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05);">
        <div style="background-color: #0f172a; padding: 24px; color: #ffffff;">
          <h1 style="margin: 0; font-size: 20px; font-weight: 700;">CampusPay Academic ERP</h1>
          <p style="margin: 4px 0 0 0; font-size: 13px; color: #94a3b8;">Notice of Upcoming / Pending Fee Installment</p>
        </div>
        
        <div style="padding: 24px;">
          <h2 style="font-size: 18px; margin: 0 0 8px 0; color: #0f172a;">Dear ${params.studentName},</h2>
          <p style="font-size: 14px; line-height: 1.5; color: #475569; margin: 0 0 20px 0;">
            This is an official reminder that academic fees for your program (<strong>${params.courseCode}</strong>) are outstanding. Please review the details below and remit the dues before the deadline to avoid late fine penalties.
          </p>

          <div style="background-color: #fff1f2; border: 1px solid #fecdd3; border-radius: 8px; padding: 16px; margin-bottom: 24px;">
            <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
              <span style="font-size: 13px; color: #881337;">Installment:</span>
              <span style="font-size: 13px; font-weight: 700; color: #881337;">${params.installmentTitle}</span>
            </div>
            <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
              <span style="font-size: 13px; color: #881337;">Due Date:</span>
              <span style="font-size: 13px; font-weight: 700; color: #881337;">${formattedDueDate}</span>
            </div>
            <div style="display: flex; justify-content: space-between; padding-top: 8px; border-top: 1px dashed #fda4af;">
              <span style="font-size: 14px; font-weight: 700; color: #9f1239;">Pending Amount:</span>
              <span style="font-size: 16px; font-weight: 800; color: #9f1239;">INR ${params.pendingAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
            </div>
          </div>

          <p style="font-size: 13px; color: #475569; margin: 0 0 16px 0;">
            You can pay directly via UPI QR, Debit/Credit Card, or NetBanking through the online Student Portal.
          </p>
        </div>
      </div>
    </body>
    </html>
  `;

  return sendEmail({
    to: params.studentEmail,
    subject,
    html,
    text: `Fee Reminder: INR ${params.pendingAmount} is due on ${formattedDueDate} for ${params.installmentTitle}. Please pay online via CampusPay.`,
    studentId: params.studentId,
    type: 'FEE_REMINDER',
  });
}

// 3. Support Ticket Notification (Sends to College Admin & Auto-replies to Student)
export async function sendSupportTicketNotification(params: {
  ticketNumber: string;
  studentName: string;
  studentEmail: string;
  rollNumber: string;
  studentQuery: string;
  aiPolishedQuery: string;
  aiAutoReply: string;
  studentId: string;
}) {
  // A. Auto-reply to student
  const studentSubject = `CampusPay Support: Your Inquiry [${params.ticketNumber}] has been logged`;
  const studentHtml = `
    <!DOCTYPE html>
    <html>
    <head><meta charset="utf-8"></head>
    <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 24px; color: #1e293b;">
      <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05);">
        <div style="background-color: #0f172a; padding: 24px; color: #ffffff;">
          <h1 style="margin: 0; font-size: 20px; font-weight: 700;">CampusPay AI Support Desk</h1>
          <p style="margin: 4px 0 0 0; font-size: 13px; color: #94a3b8;">Inquiry Confirmation & Automated Resolution</p>
        </div>
        
        <div style="padding: 24px;">
          <h2 style="font-size: 16px; margin: 0 0 12px 0; color: #0f172a;">Hello ${params.studentName},</h2>
          <p style="font-size: 13px; color: #475569; margin: 0 0 16px 0;">
            Thank you for reaching out. We have logged your request under Ticket <strong>#${params.ticketNumber}</strong>. Here is the automated response based on your current fee records:
          </p>

          <div style="background-color: #f8fafc; border-left: 4px solid #0f172a; padding: 16px; margin-bottom: 20px; font-size: 13px;">
            <p style="margin: 0 0 8px 0; font-weight: 600; color: #334155;">Your Question:</p>
            <p style="margin: 0 0 16px 0; color: #475569; font-style: italic;">"${params.studentQuery}"</p>
            <p style="margin: 0 0 8px 0; font-weight: 600; color: #059669;">AI Verified Answer:</p>
            <p style="margin: 0; color: #1e293b; line-height: 1.5; white-space: pre-line;">${params.aiAutoReply}</p>
          </div>

          <p style="font-size: 12px; color: #64748b;">
            If this issue requires administrative adjustments (such as offline payment reconciliation or scholarship reviews), our Accounts Officer will follow up directly on this ticket.
          </p>
        </div>
      </div>
    </body>
    </html>
  `;

  await sendEmail({
    to: params.studentEmail,
    subject: studentSubject,
    html: studentHtml,
    text: `CampusPay Support Ticket ${params.ticketNumber}: ${params.aiAutoReply}`,
    studentId: params.studentId,
    type: 'AI_SUPPORT_AUTOREPLY',
  });

  // B. Notification to College Admin Email
  const adminSubject = `[New Support Ticket] ${params.ticketNumber} - ${params.studentName} (${params.rollNumber})`;
  const adminHtml = `
    <!DOCTYPE html>
    <html>
    <body style="font-family: sans-serif; padding: 20px; color: #1e293b;">
      <h2>New Student Fee Support Inquiry</h2>
      <p><strong>Ticket Number:</strong> ${params.ticketNumber}</p>
      <p><strong>Student:</strong> ${params.studentName} (${params.rollNumber})</p>
      <p><strong>Email:</strong> ${params.studentEmail}</p>
      <hr/>
      <p><strong>Original Query:</strong> ${params.studentQuery}</p>
      <p><strong>AI Polished Query:</strong> ${params.aiPolishedQuery}</p>
      <p><strong>AI Auto-Reply Provided:</strong> ${params.aiAutoReply}</p>
      <hr/>
      <p style="font-size: 12px; color: #64748b;">Logged via CampusPay Academic ERP</p>
    </body>
    </html>
  `;

  await sendEmail({
    to: SENDGRID_FROM_EMAIL, // college administration inbox
    subject: adminSubject,
    html: adminHtml,
    text: `New support ticket ${params.ticketNumber} from ${params.studentName}: ${params.studentQuery}`,
    studentId: params.studentId,
    type: 'TICKET_NOTICE',
  });
}

// 4. Welcome Email for newly self-registered students
export async function sendWelcomeEmail(params: {
  studentEmail: string;
  studentName: string;
  rollNumber: string;
  courseName: string;
  totalFee: number;
  studentId: string;
}): Promise<void> {
  const subject = `Welcome to CampusPay – Your Account is Ready, ${params.studentName.split(' ')[0]}!`;

  const html = `
    <!DOCTYPE html>
    <html>
    <head><meta charset="utf-8"></head>
    <body style="font-family: 'Segoe UI', Arial, sans-serif; background:#f8fafc; margin:0; padding:0;">
      <div style="max-width:600px;margin:30px auto;background:#ffffff;border-radius:12px;border:1px solid #e2e8f0;overflow:hidden;">
        <div style="background:#0f172a;padding:28px 32px;text-align:center;">
          <h1 style="color:#ffffff;margin:0;font-size:22px;font-weight:800;letter-spacing:-0.5px;">🎓 CampusPay Academic ERP</h1>
          <p style="color:#94a3b8;margin:6px 0 0;font-size:13px;">Official College Fee Management Portal</p>
        </div>

        <div style="padding:32px;">
          <h2 style="color:#0f172a;font-size:18px;margin:0 0 8px;">Welcome, ${params.studentName}! 👋</h2>
          <p style="color:#475569;font-size:14px;margin:0 0 24px;">Your student account has been created successfully. You can now login to the student portal using your registered email and password.</p>

          <div style="background:#f1f5f9;border-radius:10px;padding:20px;margin:0 0 24px;">
            <h3 style="color:#0f172a;font-size:13px;font-weight:700;margin:0 0 12px;text-transform:uppercase;letter-spacing:0.5px;">Your Account Details</h3>
            <table style="width:100%;border-collapse:collapse;">
              <tr><td style="color:#64748b;font-size:13px;padding:4px 0;width:40%;">Name</td><td style="color:#0f172a;font-size:13px;font-weight:600;">${params.studentName}</td></tr>
              <tr><td style="color:#64748b;font-size:13px;padding:4px 0;">Roll Number</td><td style="color:#0f172a;font-size:13px;font-weight:600;">${params.rollNumber}</td></tr>
              <tr><td style="color:#64748b;font-size:13px;padding:4px 0;">Course</td><td style="color:#0f172a;font-size:13px;font-weight:600;">${params.courseName}</td></tr>
              <tr><td style="color:#64748b;font-size:13px;padding:4px 0;">Total Fee</td><td style="color:#0f172a;font-size:13px;font-weight:600;">₹${params.totalFee.toLocaleString('en-IN')}</td></tr>
              <tr><td style="color:#64748b;font-size:13px;padding:4px 0;">Login Email</td><td style="color:#0f172a;font-size:13px;font-weight:600;">${params.studentEmail}</td></tr>
            </table>
          </div>

          <div style="background:#ecfdf5;border:1px solid #bbf7d0;border-radius:10px;padding:16px;margin:0 0 24px;">
            <p style="color:#166534;font-size:13px;margin:0;font-weight:600;">✅ What you can do in the Student Portal:</p>
            <ul style="color:#166534;font-size:13px;margin:8px 0 0;padding-left:20px;line-height:1.8;">
              <li>View your complete fee schedule and installment plan</li>
              <li>Pay fees online (UPI, Card, Net Banking)</li>
              <li>Download official stamped fee receipts (PDF)</li>
              <li>Get instant answers via our AI Fee Assistant</li>
              <li>Receive email notifications for all transactions</li>
            </ul>
          </div>

          <div style="text-align:center;margin:0 0 24px;">
            <a href="http://localhost:5001/login" style="display:inline-block;background:#0f172a;color:#ffffff;padding:12px 32px;border-radius:8px;text-decoration:none;font-size:14px;font-weight:700;">Login to Your Portal →</a>
          </div>

          <p style="color:#94a3b8;font-size:12px;margin:0;border-top:1px solid #e2e8f0;padding-top:16px;">If you did not register on CampusPay, please contact your college administration immediately.</p>
        </div>
      </div>
    </body>
    </html>
  `;

  await sendEmail({
    to: params.studentEmail,
    subject,
    html,
    text: `Welcome to CampusPay, ${params.studentName}! Your student account for ${params.courseName} is ready. Login at http://localhost:5001/login`,
    studentId: params.studentId,
    type: 'PAYMENT_RECEIPT', // reuse closest type; schema allows this
  });
}

// 5. Official Student Enquiry Response Email (with optional attached Fee Receipt)
export async function sendEnquiryResponseEmail(params: {
  studentEmail: string;
  studentName: string;
  rollNumber: string;
  courseName: string;
  ticketNumber: string;
  channel: string;
  studentQuestion: string;
  polishedQuery: string;
  officialAnswer: string;
  receiptData?: {
    id?: string;
    receiptNumber: string;
    amountPaid: number;
    paymentMethod: string;
    paymentDate: string;
    balanceRemaining: number;
    transactionRef?: string;
  } | null;
  studentId?: string;
}): Promise<{ success: boolean; messageId?: string }> {
  const subject = params.receiptData
    ? `CampusPay Helpdesk: Fee Receipt [${params.receiptData.receiptNumber}] & Response to Your Inquiry [${params.ticketNumber}]`
    : `CampusPay Helpdesk: Official Response to Your Inquiry [${params.ticketNumber}]`;

  const receiptBox = params.receiptData ? `
    <div style="margin: 24px 0; border: 2px dashed #0f172a; border-radius: 12px; padding: 20px; background: #fafafa;">
      <div style="display:flex; justify-content:space-between; border-bottom: 1px solid #e2e8f0; padding-bottom: 12px; margin-bottom: 14px;">
        <div>
          <span style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; color: #64748b; font-weight: 700;">Official E-Receipt Certificate</span>
          <h3 style="margin: 2px 0 0; color: #0f172a; font-size: 18px; font-weight: 800;">${params.receiptData.receiptNumber}</h3>
        </div>
        <div style="text-align: right;">
          <span style="display: inline-block; background: #ecfdf5; color: #166534; font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 20px;">VERIFIED & STAMPED</span>
        </div>
      </div>

      <table style="width: 100%; border-collapse: collapse; font-size: 13px; color: #334155; margin-bottom: 16px;">
        <tr>
          <td style="padding: 6px 0; color: #64748b;">Student Name:</td>
          <td style="padding: 6px 0; font-weight: 600; color: #0f172a;">${params.studentName}</td>
          <td style="padding: 6px 0; color: #64748b;">Roll Number:</td>
          <td style="padding: 6px 0; font-weight: 600; color: #0f172a;">${params.rollNumber}</td>
        </tr>
        <tr>
          <td style="padding: 6px 0; color: #64748b;">Course / Program:</td>
          <td style="padding: 6px 0; font-weight: 600; color: #0f172a;">${params.courseName}</td>
          <td style="padding: 6px 0; color: #64748b;">Payment Date:</td>
          <td style="padding: 6px 0; font-weight: 600; color: #0f172a;">${params.receiptData.paymentDate}</td>
        </tr>
        <tr>
          <td style="padding: 6px 0; color: #64748b;">Payment Mode:</td>
          <td style="padding: 6px 0; font-weight: 600; color: #0f172a;">${params.receiptData.paymentMethod}</td>
          <td style="padding: 6px 0; color: #64748b;">Txn Reference:</td>
          <td style="padding: 6px 0; font-weight: 600; font-family: monospace; color: #0f172a;">${params.receiptData.transactionRef || 'N/A'}</td>
        </tr>
      </table>

      <div style="background: #0f172a; color: #ffffff; border-radius: 8px; padding: 14px 18px; display: flex; justify-content: space-between; align-items: center;">
        <div>
          <span style="font-size: 11px; color: #94a3b8; text-transform: uppercase;">Amount Acknowledged</span>
          <div style="font-size: 20px; font-weight: 800; color: #ffffff;">INR ${params.receiptData.amountPaid.toLocaleString('en-IN')}</div>
        </div>
        <div style="text-align: right;">
          <span style="font-size: 11px; color: #94a3b8; text-transform: uppercase;">Remaining Dues</span>
          <div style="font-size: 14px; font-weight: 700; color: #cbd5e1;">INR ${params.receiptData.balanceRemaining.toLocaleString('en-IN')}</div>
        </div>
      </div>

      <div style="text-align: center; margin-top: 16px;">
        <a href="http://localhost:5001/student/receipts" style="display: inline-block; background: #0f172a; color: #ffffff; font-size: 12px; font-weight: 700; padding: 8px 20px; border-radius: 6px; text-decoration: none;">View & Print PDF in Student Portal →</a>
      </div>
    </div>
  ` : '';

  const html = `
    <!DOCTYPE html>
    <html>
    <head><meta charset="utf-8"></head>
    <body style="font-family: 'Segoe UI', Arial, sans-serif; background: #f8fafc; margin: 0; padding: 0;">
      <div style="max-width: 620px; margin: 30px auto; background: #ffffff; border-radius: 12px; border: 1px solid #e2e8f0; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);">
        <!-- Header -->
        <div style="background: #0f172a; padding: 24px 30px; text-align: center;">
          <h1 style="color: #ffffff; margin: 0; font-size: 20px; font-weight: 800;">🎓 CampusPay Academic Helpdesk</h1>
          <p style="color: #94a3b8; margin: 4px 0 0; font-size: 12px;">Official Student Accounts & Finance Inquiry Desk</p>
        </div>

        <div style="padding: 28px 30px;">
          <p style="color: #0f172a; font-size: 15px; margin: 0 0 12px; font-weight: 600;">Dear ${params.studentName},</p>
          <p style="color: #475569; font-size: 13px; line-height: 1.6; margin: 0 0 16px;">
            Thank you for reaching out to the College Accounts Office regarding your inquiry (via <strong>${params.channel}</strong>). Below is the official verified response and resolution for your query (Reference: <strong>${params.ticketNumber}</strong>):
          </p>

          <!-- Inquiry Summary Card -->
          <div style="background: #f1f5f9; border-left: 4px solid #0f172a; padding: 14px 18px; border-radius: 0 8px 8px 0; margin-bottom: 20px;">
            <div style="font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: 700; margin-bottom: 4px;">Student Inquiry Summary:</div>
            <div style="font-size: 13px; font-style: italic; color: #1e293b; margin-bottom: 6px;">"${params.studentQuestion}"</div>
            <div style="font-size: 12px; color: #475569;"><strong>Polished Reference:</strong> ${params.polishedQuery}</div>
          </div>

          <!-- Official Resolution / Answer -->
          <div style="background: #ffffff; border: 1px solid #cbd5e1; border-radius: 10px; padding: 18px; margin-bottom: 20px;">
            <div style="font-size: 12px; text-transform: uppercase; color: #0f172a; font-weight: 800; letter-spacing: 0.5px; margin-bottom: 8px;">Official Response & Ledger Status:</div>
            <div style="font-size: 13px; color: #1e293b; line-height: 1.7; white-space: pre-line;">${params.officialAnswer}</div>
          </div>

          ${receiptBox}

          <div style="border-top: 1px solid #e2e8f0; padding-top: 16px; margin-top: 24px; font-size: 11px; color: #94a3b8; text-align: center;">
            <p style="margin: 0 0 4px;">Need additional assistance? You can ask our AI Assistant 24/7 on your <a href="http://localhost:5001/student/dashboard" style="color: #0f172a; font-weight: 600;">Student Portal</a>.</p>
            <p style="margin: 0;">CampusPay Academic ERP • College Accounts & Finance Division</p>
          </div>
        </div>
      </div>
    </body>
    </html>
  `;

  return await sendEmail({
    to: params.studentEmail,
    subject,
    html,
    text: `CampusPay Helpdesk [${params.ticketNumber}]: ${params.officialAnswer}`,
    studentId: params.studentId,
    type: 'AI_SUPPORT_AUTOREPLY',
    hasAttachment: !!params.receiptData,
  });
}
