import { prisma } from './lib/prisma.js';

export async function seedCampusModulesIfEmpty() {
  const students = await prisma.student.findMany({
    include: { course: true },
    take: 10,
  });

  if (students.length === 0) return;

  // 1. Seed Digital Notice Board & Circulars if empty
  const noticeCount = await prisma.notice.count();
  if (noticeCount === 0) {
    await prisma.notice.createMany({
      data: [
        {
          title: 'Semester End Examination Fee & Hall Ticket Schedule – Dec 2026',
          content:
            'All students of BCA, BBA, B.Com, and B.Tech CSE are notified that Semester End Examinations commence from 18 Dec 2026. Students with 75%+ attendance and cleared current semester dues can download their QR-verified No-Dues Certificate from the Student Portal.',
          category: 'EXAM',
          priority: 'URGENT',
          targetCourse: 'ALL',
          pinned: true,
          publishedBy: 'Rudra Halpati (Principal & Admin)',
        },
        {
          title: 'Merit-cum-Means Scholarship & Fee Concession Applications Open',
          content:
            'Students securing above 8.5 CGPA or eligible under state scholarship schemes may apply for up to 25% tuition fee concession. Submit your Bonafide Certificate request through the Digital ID & Certificates tab before 25 Dec 2026.',
          category: 'SCHOLARSHIP',
          priority: 'HIGH',
          targetCourse: 'ALL',
          pinned: true,
          publishedBy: 'Scholarship & Accounts Cell',
        },
        {
          title: 'BCA Practical Lab Viva & Internal Project Submission Notice',
          content:
            'Department of Computing & IT practical viva and FeeFlow / Web ERP project demonstrations are scheduled for next Monday at Lab 2. Minimum 75% lab attendance is mandatory.',
          category: 'EVENT',
          priority: 'NORMAL',
          targetCourse: 'BCA',
          pinned: false,
          publishedBy: 'Prof. Anjali Verma (BCA Coordinator)',
        },
        {
          title: 'Online UPI / QR Fee Payment & Instant Digital Receipt Facility Live',
          content:
            'Students and parents can now remit fees directly via the Student Portal using UPI QR Code, Cards, or Net Banking and receive instant official PDF receipts.',
          category: 'FEES',
          priority: 'NORMAL',
          targetCourse: 'ALL',
          pinned: false,
          publishedBy: 'Accounts & Finance Office',
        },
      ],
    });
    console.log('✅ Seeded Campus Notices & Circulars.');
  }

  // 2. Seed Smart Attendance Records if empty
  const attendanceCount = await prisma.attendanceRecord.count();
  if (attendanceCount === 0) {
    const subjectsByCourse: Record<string, Array<{ code: string; name: string }>> = {
      BCA: [
        { code: 'BCA-101', name: 'Data Structures & Algorithms' },
        { code: 'BCA-102', name: 'Database Management Systems' },
        { code: 'BCA-103', name: 'Full-Stack Web Engineering' },
        { code: 'BCA-104', name: 'Operating Systems & Linux' },
      ],
      BBA: [
        { code: 'BBA-101', name: 'Financial Accounting & Audit' },
        { code: 'BBA-102', name: 'Principles of Management' },
        { code: 'BBA-103', name: 'Business Economics' },
      ],
      BCOM: [
        { code: 'BCOM-101', name: 'Corporate Accounting' },
        { code: 'BCOM-102', name: 'Business Law & Taxation' },
      ],
      'BTECH-CSE': [
        { code: 'CSE-101', name: 'Computer Networks & Security' },
        { code: 'CSE-102', name: 'Artificial Intelligence & ML' },
      ],
    };

    const recordsToCreate: any[] = [];
    const now = Date.now();

    for (let sIdx = 0; sIdx < students.length; sIdx++) {
      const student = students[sIdx];
      const courseCode = student.course?.code || 'BCA';
      const subjects = subjectsByCourse[courseCode] || subjectsByCourse.BCA;

      // Give some students >80% attendance and one/two <75% so the 75% warning demo is realistic
      const absentRate = sIdx % 3 === 1 ? 0.35 : 0.12;

      for (const subj of subjects) {
        for (let dayOffset = 1; dayOffset <= 8; dayOffset++) {
          const isAbsent = ((dayOffset + sIdx) % 10) / 10 < absentRate;
          recordsToCreate.push({
            studentId: student.id,
            courseId: student.courseId,
            subjectCode: subj.code,
            subjectName: subj.name,
            date: new Date(now - dayOffset * 24 * 60 * 60 * 1000),
            status: isAbsent ? 'ABSENT' : 'PRESENT',
            markedBy: 'Course Faculty',
          });
        }
      }
    }

    if (recordsToCreate.length > 0) {
      await prisma.attendanceRecord.createMany({ data: recordsToCreate });
      console.log(`✅ Seeded ${recordsToCreate.length} Attendance records.`);
    }
  }

  // 3. Seed Certificate Requests (Bonafide / No-Dues) if empty
  const certCount = await prisma.certificateRequest.count();
  if (certCount === 0 && students[0]) {
    const first = students[0];
    const second = students[1] || students[0];

    await prisma.certificateRequest.create({
      data: {
        certificateNo: 'CP-CERT-2026-0001',
        studentId: first.id,
        type: 'BONAFIDE',
        purpose: 'Education Loan & Scholarship Verification',
        status: 'APPROVED',
        remarks: 'Verified active academic enrollment for 2026.',
        approvedBy: 'Rudra Halpati (Principal & Admin)',
        issuedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      },
    });

    await prisma.certificateRequest.create({
      data: {
        certificateNo: 'CP-CERT-2026-0002',
        studentId: second.id,
        type: 'FEE_STRUCTURE',
        purpose: 'Bank Education Loan Submission',
        status: 'PENDING',
      },
    });
    console.log('✅ Seeded Sample Bonafide & Fee Structure Certificates.');
  }
}
