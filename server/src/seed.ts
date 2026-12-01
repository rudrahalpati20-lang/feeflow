import { PrismaClient } from './generated/client/index.js';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting CampusPay Database Seed...');

  // Clean existing data
  await prisma.supportTicket.deleteMany();
  await prisma.emailNotification.deleteMany();
  await prisma.feeReminder.deleteMany();
  await prisma.receipt.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.feeInstallment.deleteMany();
  await prisma.staffCourseAssignment.deleteMany();
  await prisma.staff.deleteMany();
  await prisma.user.deleteMany();
  await prisma.student.deleteMany();
  await prisma.course.deleteMany();

  console.log('🧹 Cleaned existing tables.');

  // 1. Create Principal / Super Admin User
  const adminPasswordHash = await bcrypt.hash('Admin@123', 10);
  await prisma.user.create({
    data: {
      email: 'principal@campuspay.edu',
      name: 'Dr. Rajesh Khanna (Principal & CFO)',
      passwordHash: adminPasswordHash,
      role: 'PRINCIPAL',
    },
  });

  // Legacy admin alias for easy login
  await prisma.user.create({
    data: {
      email: 'admin@feeflow.edu',
      name: 'Dr. Rajesh Khanna (Administrator)',
      passwordHash: adminPasswordHash,
      role: 'PRINCIPAL',
    },
  });
  console.log('✅ Principal accounts created: principal@campuspay.edu / Admin@123');

  // 2. Create Academic Degree Courses
  const bcaCourse = await prisma.course.create({
    data: {
      code: 'BCA',
      name: 'Bachelor of Computer Applications',
      department: 'Department of Computing & Information Tech',
      durationYears: 3,
      totalSemesters: 6,
      annualTuition: 80000,
      semesterFee: 40000,
      admissionFee: 4000,
      examFeePerSem: 1500,
      libraryFeePerSem: 1000,
    },
  });

  const bbaCourse = await prisma.course.create({
    data: {
      code: 'BBA',
      name: 'Bachelor of Business Administration',
      department: 'School of Commerce & Business',
      durationYears: 3,
      totalSemesters: 6,
      annualTuition: 90000,
      semesterFee: 45000,
      admissionFee: 4000,
      examFeePerSem: 2000,
      libraryFeePerSem: 1500,
    },
  });

  const bcomCourse = await prisma.course.create({
    data: {
      code: 'BCOM',
      name: 'Bachelor of Commerce (Honours)',
      department: 'Department of Accounting & Finance',
      durationYears: 3,
      totalSemesters: 6,
      annualTuition: 70000,
      semesterFee: 35000,
      admissionFee: 3000,
      examFeePerSem: 1500,
      libraryFeePerSem: 1000,
    },
  });

  const cseCourse = await prisma.course.create({
    data: {
      code: 'BTECH-CSE',
      name: 'B.Tech Computer Science & Engineering',
      department: 'School of Engineering & AI',
      durationYears: 4,
      totalSemesters: 8,
      annualTuition: 130000,
      semesterFee: 65000,
      admissionFee: 5000,
      examFeePerSem: 2500,
      libraryFeePerSem: 1500,
    },
  });

  console.log('✅ Created 4 Degree Courses (BCA, BBA, B.Com, B.Tech CSE).');

  // 3. Create Course Staff Accounts (Scoped to specific courses)
  const staffPasswordHash = await bcrypt.hash('Staff@123', 10);

  const bcaStaff = await prisma.staff.create({
    data: {
      employeeId: 'EMP-BCA-01',
      department: 'Department of Computing',
      phone: '+91 98111 22334',
    },
  });

  await prisma.user.create({
    data: {
      email: 'staff.bca@campuspay.edu',
      name: 'Prof. Anjali Saxena (BCA Coordinator)',
      passwordHash: staffPasswordHash,
      role: 'STAFF',
      staffId: bcaStaff.id,
    },
  });

  await prisma.staffCourseAssignment.create({
    data: {
      staffId: bcaStaff.id,
      courseId: bcaCourse.id,
    },
  });

  console.log('✅ Staff Account created: staff.bca@campuspay.edu / Staff@123 (Scoped to BCA)');

  // 4. Students
  const studentPasswordHash = await bcrypt.hash('Student@123', 10);

  // Student 1: Aarav Sharma (BCA) - Paid Sem 1 part 1
  const aaravTotalFee = 4000 + (40000 + 1500 + 1000) * 6; // 259,000
  const aarav = await prisma.student.create({
    data: {
      rollNumber: 'BCA2024001',
      admissionNumber: 'ADM-2024-101',
      firstName: 'Aarav',
      lastName: 'Sharma',
      email: 'aarav.sharma@campuspay.edu',
      phone: '+91 98765 43210',
      gender: 'Male',
      dateOfBirth: new Date('2005-04-12'),
      courseId: bcaCourse.id,
      currentSemester: 1,
      academicYear: '2024-2027',
      guardianName: 'Suresh Sharma',
      guardianPhone: '+91 98765 11223',
      guardianRelation: 'Father',
      address: 'Plot 44, Green Glen Layout, Bengaluru, Karnataka',
      status: 'ACTIVE',
      totalAgreedFee: aaravTotalFee,
    },
  });

  await prisma.user.create({
    data: {
      email: aarav.email,
      name: 'Aarav Sharma',
      passwordHash: studentPasswordHash,
      role: 'STUDENT',
      studentId: aarav.id,
    },
  });

  const sem1Inst1 = await prisma.feeInstallment.create({
    data: {
      studentId: aarav.id,
      semesterNumber: 1,
      installmentNumber: 1,
      title: 'Semester 1 - Admission & Tuition Fee',
      dueDate: new Date(Date.now() - 25 * 24 * 60 * 60 * 1000),
      amount: 25000,
      paidAmount: 25000,
      remainingAmount: 0,
      status: 'PAID',
    },
  });

  const sem1Inst2 = await prisma.feeInstallment.create({
    data: {
      studentId: aarav.id,
      semesterNumber: 1,
      installmentNumber: 2,
      title: 'Semester 1 - Lab & Exam Fee Balance',
      dueDate: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000),
      amount: 17500,
      paidAmount: 0,
      remainingAmount: 17500,
      status: 'PENDING',
    },
  });

  const aaravPayment = await prisma.payment.create({
    data: {
      studentId: aarav.id,
      installmentId: sem1Inst1.id,
      amount: 25000,
      paymentMethod: 'UPI',
      transactionRef: 'UPI-UTR-908234871234',
      paymentDate: new Date(Date.now() - 25 * 24 * 60 * 60 * 1000),
      status: 'SUCCESS',
      recordedBy: 'Online Student Checkout',
      notes: 'Initial admission fee paid via UPI Gateway',
    },
  });

  await prisma.receipt.create({
    data: {
      receiptNumber: 'CP-REC-2026-0001',
      paymentId: aaravPayment.id,
      studentId: aarav.id,
      amountPaid: 25000,
      paymentMethod: 'UPI',
      transactionRef: 'UPI-UTR-908234871234',
      totalFeeAtPayment: aaravTotalFee,
      totalPaidAtPayment: 25000,
      balanceRemaining: aaravTotalFee - 25000,
      notes: 'Verified electronic payment receipt',
    },
  });

  // Student 2: Rohan Verma (BBA) - OVERDUE fee!
  const rohanTotalFee = 4000 + (45000 + 2000 + 1500) * 6; // 295,000
  const rohan = await prisma.student.create({
    data: {
      rollNumber: 'BBA2024003',
      admissionNumber: 'ADM-2024-203',
      firstName: 'Rohan',
      lastName: 'Verma',
      email: 'rohan.verma@campuspay.edu',
      phone: '+91 91234 56789',
      gender: 'Male',
      dateOfBirth: new Date('2004-09-18'),
      courseId: bbaCourse.id,
      currentSemester: 1,
      academicYear: '2024-2027',
      guardianName: 'Mahesh Verma',
      guardianPhone: '+91 91234 99887',
      guardianRelation: 'Father',
      address: 'Flat 12B, Lakeview Towers, Cyber City, Gurugram',
      status: 'ACTIVE',
      totalAgreedFee: rohanTotalFee,
    },
  });

  await prisma.user.create({
    data: {
      email: rohan.email,
      name: 'Rohan Verma',
      passwordHash: studentPasswordHash,
      role: 'STUDENT',
      studentId: rohan.id,
    },
  });

  const rohanOverdueDate = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
  const rohanInst1 = await prisma.feeInstallment.create({
    data: {
      studentId: rohan.id,
      semesterNumber: 1,
      installmentNumber: 1,
      title: 'Semester 1 - Registration & Tuition',
      dueDate: rohanOverdueDate,
      amount: 35000,
      paidAmount: 0,
      remainingAmount: 35000,
      lateFine: 1200,
      status: 'OVERDUE',
    },
  });

  await prisma.feeReminder.create({
    data: {
      studentId: rohan.id,
      installmentId: rohanInst1.id,
      title: 'URGENT: Overdue Fee Notice - BBA Semester 1',
      message: 'Dear Rohan, your installment of INR 35,000 is 14 days overdue. Please clear it immediately to prevent late penalty escalation.',
      pendingAmount: 35000,
      dueDate: rohanOverdueDate,
      channel: 'EMAIL',
      status: 'SENT',
      sentAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
    },
  });

  // Student 3: Priya Patel (BCA)
  const priyaTotalFee = aaravTotalFee;
  const priya = await prisma.student.create({
    data: {
      rollNumber: 'BCA2024015',
      admissionNumber: 'ADM-2024-315',
      firstName: 'Priya',
      lastName: 'Patel',
      email: 'priya.patel@campuspay.edu',
      phone: '+91 97654 32109',
      gender: 'Female',
      dateOfBirth: new Date('2005-11-25'),
      courseId: bcaCourse.id,
      currentSemester: 1,
      academicYear: '2024-2027',
      guardianName: 'Kishore Patel',
      guardianPhone: '+91 97654 77665',
      guardianRelation: 'Father',
      address: '24, Silver Crest Apts, Vastrapur, Ahmedabad',
      status: 'ACTIVE',
      totalAgreedFee: priyaTotalFee,
    },
  });

  await prisma.user.create({
    data: {
      email: priya.email,
      name: 'Priya Patel',
      passwordHash: studentPasswordHash,
      role: 'STUDENT',
      studentId: priya.id,
    },
  });

  const priyaInst1 = await prisma.feeInstallment.create({
    data: {
      studentId: priya.id,
      semesterNumber: 1,
      installmentNumber: 1,
      title: 'Semester 1 - Tuition & Lab Fee',
      dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      amount: 25000,
      paidAmount: 15000,
      remainingAmount: 10000,
      status: 'PARTIAL',
    },
  });

  const priyaPayment = await prisma.payment.create({
    data: {
      studentId: priya.id,
      installmentId: priyaInst1.id,
      amount: 15000,
      paymentMethod: 'CARD',
      transactionRef: 'CARD-TXN-778899',
      paymentDate: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000),
      status: 'SUCCESS',
      recordedBy: 'Student Card Checkout',
      notes: 'Partial payment paid via Visa Debit Card',
    },
  });

  await prisma.receipt.create({
    data: {
      receiptNumber: 'CP-REC-2026-0002',
      paymentId: priyaPayment.id,
      studentId: priya.id,
      amountPaid: 15000,
      paymentMethod: 'CARD',
      transactionRef: 'CARD-TXN-778899',
      totalFeeAtPayment: priyaTotalFee,
      totalPaidAtPayment: 15000,
      balanceRemaining: priyaTotalFee - 15000,
      notes: 'Partial installment payment acknowledged',
    },
  });

  // Seed an AI Support Ticket
  await prisma.supportTicket.create({
    data: {
      ticketNumber: 'CP-TKT-2026-0001',
      studentId: aarav.id,
      studentQuery: 'bhai mera sem 1 ka receipt kahan milega?',
      aiPolishedQuery: 'Request for fee payment receipt verification and electronic download assistance for Semester 1.',
      aiAutoReply: 'Dear Aarav, your latest payment of INR 25,000 (UPI) was confirmed on 03 Nov 2026. Receipt Number: CP-REC-2026-0001. You can view or download it under "My Receipts" tab.',
      category: 'RECEIPT_REQUEST',
      priority: 'LOW',
      status: 'AUTO_ANSWERED',
    },
  });

  console.log('✅ Seeded Principal, Course Staff, Students, Installments, Payments, Receipts, Reminders & AI Tickets.');
  console.log('🎉 CampusPay Database seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Error during seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
