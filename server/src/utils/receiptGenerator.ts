import PDFDocument from 'pdfkit';

export interface ReceiptData {
  receiptNumber: string;
  issuedAt: Date | string;
  student: {
    name: string;
    rollNumber: string;
    admissionNumber: string;
    courseName: string;
    currentSemester: number;
    email: string;
    phone: string;
    guardianName: string;
  };
  payment: {
    amountPaid: number;
    paymentMethod: string;
    transactionRef?: string | null;
    paymentDate: Date | string;
    recordedBy: string;
    installmentTitle?: string;
  };
  balance: {
    totalFee: number;
    totalPaid: number;
    remainingBalance: number;
  };
  notes?: string | null;
}

export function generateReceiptPdfStream(receipt: ReceiptData): PDFKit.PDFDocument {
  const doc = new PDFDocument({
    size: 'A4',
    margin: 40,
  });

  const primaryColor = '#4338CA'; // Indigo 700
  const secondaryColor = '#374151'; // Slate 700
  const lightBg = '#F3F4F6';
  const greenColor = '#15803D';

  // --- HEADER BANNER ---
  doc
    .rect(40, 40, 515, 75)
    .fill(primaryColor);

  doc
    .fontSize(20)
    .font('Helvetica-Bold')
    .fillColor('#FFFFFF')
    .text('FEEFLOW ACADEMY & TECHNOLOGY', 55, 52);

  doc
    .fontSize(10)
    .font('Helvetica')
    .fillColor('#E0E7FF')
    .text('Official Fee Collection & Acknowledgment Receipt', 55, 78)
    .text('Affiliated to State Technical Board | ISO 9001:2015 Certified Campus', 55, 92);

  // --- RECEIPT META BOX ---
  doc
    .rect(40, 125, 515, 45)
    .fill(lightBg);

  doc
    .fontSize(10)
    .font('Helvetica-Bold')
    .fillColor(primaryColor)
    .text(`RECEIPT NO: ${receipt.receiptNumber}`, 55, 135)
    .font('Helvetica')
    .fillColor(secondaryColor)
    .text(`Date of Issue: ${new Date(receipt.issuedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}`, 55, 150)
    .font('Helvetica-Bold')
    .text(`Payment Status: `, 360, 135)
    .fillColor(greenColor)
    .text('COMPLETED / SUCCESS', 445, 135)
    .fillColor(secondaryColor)
    .font('Helvetica')
    .text(`Payment Mode: ${receipt.payment.paymentMethod}`, 360, 150);

  // --- STUDENT DETAILS SECTION ---
  doc
    .fontSize(12)
    .font('Helvetica-Bold')
    .fillColor(primaryColor)
    .text('STUDENT INFORMATION', 40, 190);

  doc
    .moveTo(40, 205)
    .lineTo(555, 205)
    .strokeColor('#E5E7EB')
    .stroke();

  let y = 215;
  const col1 = 55;
  const col2 = 320;

  doc.fontSize(9.5).font('Helvetica-Bold').fillColor('#6B7280');
  doc.text('Student Name:', col1, y);
  doc.font('Helvetica').fillColor('#111827').text(receipt.student.name, col1 + 90, y);

  doc.font('Helvetica-Bold').fillColor('#6B7280').text('Roll Number:', col2, y);
  doc.font('Helvetica').fillColor('#111827').text(receipt.student.rollNumber, col2 + 90, y);

  y += 20;
  doc.font('Helvetica-Bold').fillColor('#6B7280').text('Course Enrolled:', col1, y);
  doc.font('Helvetica').fillColor('#111827').text(receipt.student.courseName, col1 + 90, y);

  doc.font('Helvetica-Bold').fillColor('#6B7280').text('Admission No:', col2, y);
  doc.font('Helvetica').fillColor('#111827').text(receipt.student.admissionNumber, col2 + 90, y);

  y += 20;
  doc.font('Helvetica-Bold').fillColor('#6B7280').text('Current Semester:', col1, y);
  doc.font('Helvetica').fillColor('#111827').text(`Semester ${receipt.student.currentSemester}`, col1 + 90, y);

  doc.font('Helvetica-Bold').fillColor('#6B7280').text('Guardian Name:', col2, y);
  doc.font('Helvetica').fillColor('#111827').text(receipt.student.guardianName, col2 + 90, y);

  // --- PAYMENT BREAKDOWN TABLE ---
  y += 35;
  doc
    .fontSize(12)
    .font('Helvetica-Bold')
    .fillColor(primaryColor)
    .text('PAYMENT PARTICULARS', 40, y);

  y += 18;
  doc
    .rect(40, y, 515, 25)
    .fill('#EEF2FF');

  doc
    .fontSize(10)
    .font('Helvetica-Bold')
    .fillColor(primaryColor)
    .text('Description / Installment', 55, y + 7)
    .text('Reference No / Txn', 280, y + 7)
    .text('Amount (INR)', 455, y + 7);

  y += 30;
  doc
    .fontSize(10)
    .font('Helvetica')
    .fillColor('#1F2937')
    .text(receipt.payment.installmentTitle || 'Tuition & Academic Semester Fees', 55, y)
    .text(receipt.payment.transactionRef || 'N/A (Cash/Direct)', 280, y)
    .font('Helvetica-Bold')
    .text(`INR ${receipt.payment.amountPaid.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 450, y);

  y += 25;
  doc
    .moveTo(40, y)
    .lineTo(555, y)
    .strokeColor('#E5E7EB')
    .stroke();

  // --- FINANCIAL LEDGER SUMMARY ---
  y += 20;
  const ledgerX = 300;
  const valX = 450;

  doc.rect(290, y, 265, 105).fill('#F9FAFB').strokeColor('#E5E7EB').stroke();

  doc.fontSize(9.5).font('Helvetica').fillColor('#4B5563');
  doc.text('Total Course / Annual Fee:', ledgerX, y + 12);
  doc.font('Helvetica-Bold').fillColor('#111827').text(`INR ${receipt.balance.totalFee.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, valX, y + 12);

  doc.font('Helvetica').fillColor('#4B5563').text('Cumulative Paid Till Date:', ledgerX, y + 32);
  doc.font('Helvetica-Bold').fillColor(greenColor).text(`INR ${receipt.balance.totalPaid.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, valX, y + 32);

  doc.font('Helvetica-Bold').fillColor(primaryColor).text('This Payment Amount:', ledgerX, y + 54);
  doc.font('Helvetica-Bold').fillColor(primaryColor).text(`INR ${receipt.payment.amountPaid.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, valX, y + 54);

  doc.moveTo(300, y + 74).lineTo(545, y + 74).strokeColor('#D1D5DB').stroke();

  doc.font('Helvetica-Bold').fillColor('#DC2626').text('Outstanding Balance:', ledgerX, y + 84);
  doc.font('Helvetica-Bold').fillColor('#DC2626').text(`INR ${receipt.balance.remainingBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, valX, y + 84);

  // Left Note Box
  doc.rect(40, y, 235, 105).fill('#F8FAFC').strokeColor('#E2E8F0').stroke();
  doc.fontSize(8.5).font('Helvetica-Bold').fillColor('#475569').text('IMPORTANT NOTICE:', 50, y + 12);
  doc.font('Helvetica').fillColor('#64748B')
    .text('1. Fees once deposited are non-refundable & non-transferable under any circumstances.', 50, y + 26, { width: 215, lineGap: 2 })
    .text('2. Please preserve this receipt for semester exams, no-dues clearance, and scholarship verification.', 50, y + 58, { width: 215, lineGap: 2 });

  // --- FOOTER AND AUTHENTICATION STAMP ---
  y += 135;
  doc
    .fontSize(9)
    .font('Helvetica-Bold')
    .fillColor('#6B7280')
    .text(`Recorded By: ${receipt.payment.recordedBy}`, 40, y)
    .text('Authorized Signature & Stamp', 380, y);

  doc
    .moveTo(380, y + 38)
    .lineTo(540, y + 38)
    .strokeColor('#9CA3AF')
    .stroke();

  doc
    .fontSize(8)
    .font('Helvetica-Oblique')
    .fillColor('#9CA3AF')
    .text('Accounts Officer / Registrar Signature', 390, y + 43);

  // Page Bottom Note
  doc
    .fontSize(8)
    .font('Helvetica')
    .fillColor('#9CA3AF')
    .text(
      'System Generated Document by FeeFlow ERP – Verified Electronic Acknowledgment',
      40,
      770,
      { align: 'center', width: 515 }
    );

  doc.end();
  return doc;
}

/**
 * Generates an official Fee Receipt PDF as an in-memory Buffer (for email attachments).
 */
export function generateReceiptPdfBuffer(receipt: ReceiptData): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = generateReceiptPdfStream(receipt);
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer | Uint8Array) => chunks.push(Buffer.from(chunk)));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });
}
