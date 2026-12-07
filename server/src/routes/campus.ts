import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { authenticate, requireAdmin, AuthenticatedRequest } from '../middleware/auth.js';
import { sendEmail } from '../utils/emailService.js';

const router = Router();

function getBalanceStats(totalAgreedFee: number, payments: Array<{ amount: number }>) {
  const totalPaid = payments.reduce((sum, p) => sum + p.amount, 0);
  const balanceRemaining = Math.max(0, totalAgreedFee - totalPaid);
  return { totalAgreedFee, totalPaid, balanceRemaining };
}

function computeAttendanceSummary(records: Array<{ subjectCode: string; subjectName: string; status: string; date: Date }>) {
  const totalClasses = records.length;
  const presentClasses = records.filter((r) => r.status === 'PRESENT' || r.status === 'LATE').length;
  const absentClasses = records.filter((r) => r.status === 'ABSENT').length;
  const overallPercent = totalClasses > 0 ? Math.round((presentClasses / totalClasses) * 1000) / 10 : 100;

  // Classes needed consecutively to reach 75%: (present + x) / (total + x) >= 0.75 => x >= 3*total - 4*present
  const classesNeededFor75 =
    totalClasses > 0 && overallPercent < 75 ? Math.max(1, 3 * totalClasses - 4 * presentClasses) : 0;

  const subjectMap = new Map<
    string,
    { subjectCode: string; subjectName: string; total: number; present: number; absent: number }
  >();
  for (const r of records) {
    const existing = subjectMap.get(r.subjectCode) || {
      subjectCode: r.subjectCode,
      subjectName: r.subjectName,
      total: 0,
      present: 0,
      absent: 0,
    };
    existing.total += 1;
    if (r.status === 'PRESENT' || r.status === 'LATE') existing.present += 1;
    else existing.absent += 1;
    subjectMap.set(r.subjectCode, existing);
  }

  const subjectBreakdown = Array.from(subjectMap.values()).map((s) => ({
    ...s,
    percent: s.total > 0 ? Math.round((s.present / s.total) * 1000) / 10 : 100,
  }));

  return {
    totalClasses,
    presentClasses,
    absentClasses,
    overallPercent,
    isBelow75: totalClasses > 0 && overallPercent < 75,
    classesNeededFor75,
    subjectBreakdown,
  };
}

// ─── 1. PUBLIC QR VERIFICATION: GET /api/campus/verify/:kind/:code ────────────
router.get('/verify/:kind/:code', async (req: Request, res: Response): Promise<void> => {
  try {
    const kind = String(req.params.kind || '').toLowerCase();
    const code = String(req.params.code || '').trim();

    if (kind === 'student') {
      const student = await prisma.student.findUnique({
        where: { rollNumber: code.toUpperCase() },
        include: {
          course: { select: { code: true, name: true, department: true } },
        },
      });
      if (!student) {
        res.status(404).json({ valid: false, message: 'Student ID record not found.' });
        return;
      }
      res.json({
        valid: student.status === 'ACTIVE',
        kind: 'STUDENT_ID',
        issuedBy: 'CampusPay / FeeFlow Institute of Technology',
        data: {
          name: `${student.firstName} ${student.lastName}`.trim(),
          rollNumber: student.rollNumber,
          admissionNumber: student.admissionNumber,
          course: `${student.course.name} (${student.course.code})`,
          department: student.course.department,
          semester: student.currentSemester,
          academicYear: student.academicYear,
          status: student.status,
        },
      });
      return;
    }

    if (kind === 'cert') {
      const cert = await prisma.certificateRequest.findUnique({
        where: { certificateNo: code.toUpperCase() },
        include: {
          student: {
            include: { course: { select: { code: true, name: true } } },
          },
        },
      });
      if (!cert) {
        res.status(404).json({ valid: false, message: 'Certificate number not found.' });
        return;
      }
      res.json({
        valid: cert.status === 'APPROVED',
        kind: 'CERTIFICATE',
        issuedBy: 'CampusPay / FeeFlow Principal Office',
        data: {
          certificateNo: cert.certificateNo,
          type: cert.type,
          status: cert.status,
          purpose: cert.purpose,
          studentName: `${cert.student.firstName} ${cert.student.lastName}`.trim(),
          rollNumber: cert.student.rollNumber,
          course: `${cert.student.course.name} (${cert.student.course.code})`,
          approvedBy: cert.approvedBy,
          issuedAt: cert.issuedAt,
        },
      });
      return;
    }

    if (kind === 'receipt') {
      const receipt = await prisma.receipt.findUnique({
        where: { receiptNumber: code.toUpperCase() },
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
        kind: 'FEE_RECEIPT',
        issuedBy: 'CampusPay Accounts & Finance Office',
        data: {
          receiptNumber: receipt.receiptNumber,
          studentName: `${receipt.student.firstName} ${receipt.student.lastName}`.trim(),
          rollNumber: receipt.student.rollNumber,
          course: `${receipt.student.course.name} (${receipt.student.course.code})`,
          amountPaid: receipt.amountPaid,
          paymentMethod: receipt.paymentMethod,
          balanceRemaining: receipt.balanceRemaining,
          issuedAt: receipt.issuedAt,
        },
      });
      return;
    }

    res.status(400).json({ valid: false, message: 'Unsupported verification type.' });
  } catch (err) {
    res.status(500).json({ valid: false, message: 'Verification service error.' });
  }
});

// ─── 2. DIGITAL STUDENT ID CARD: GET /api/campus/id-card ──────────────────────
router.get('/id-card', authenticate, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    let studentId = req.user?.studentId;
    if (!studentId && req.query.studentId) {
      studentId = String(req.query.studentId);
    }
    if (!studentId) {
      const firstStudent = await prisma.student.findFirst({ orderBy: { createdAt: 'asc' } });
      studentId = firstStudent?.id;
    }
    if (!studentId) {
      res.status(404).json({ error: 'Student profile not found.' });
      return;
    }

    const student = await prisma.student.findUnique({
      where: { id: studentId },
      include: {
        course: true,
        payments: { where: { status: 'SUCCESS' }, select: { amount: true } },
        attendanceRecords: { select: { status: true } },
      },
    });
    if (!student) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }

    const stats = getBalanceStats(student.totalAgreedFee, student.payments);
    const totalAtt = student.attendanceRecords.length;
    const presentAtt = student.attendanceRecords.filter((a) => a.status === 'PRESENT' || a.status === 'LATE').length;
    const attendancePercent = totalAtt > 0 ? Math.round((presentAtt / totalAtt) * 100) : 100;

    res.json({
      student: {
        id: student.id,
        firstName: student.firstName,
        lastName: student.lastName,
        rollNumber: student.rollNumber,
        admissionNumber: student.admissionNumber,
        email: student.email,
        phone: student.phone,
        guardianName: student.guardianName,
        currentSemester: student.currentSemester,
        academicYear: student.academicYear,
        status: student.status,
        course: student.course,
      },
      ledger: stats,
      attendancePercent,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load digital ID card.' });
  }
});

// ─── 3. CERTIFICATES (BONAFIDE / NO-DUES / FEE STRUCTURE) ──────────────────────
router.get('/certificates', authenticate, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const isStudent = req.user?.role === 'STUDENT';
    const where: any = {};

    if (isStudent) {
      if (!req.user?.studentId) {
        res.status(404).json({ error: 'Student record not found.' });
        return;
      }
      where.studentId = req.user.studentId;
    } else if (req.user?.role === 'STAFF' && req.user.staffId) {
      const assignments = await prisma.staffCourseAssignment.findMany({
        where: { staffId: req.user.staffId },
        select: { courseId: true },
      });
      where.student = { courseId: { in: assignments.map((a) => a.courseId) } };
    }

    const certs = await prisma.certificateRequest.findMany({
      where,
      include: {
        student: {
          include: {
            course: { select: { code: true, name: true, department: true } },
            payments: { where: { status: 'SUCCESS' }, select: { amount: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const mapped = certs.map((c) => {
      const stats = getBalanceStats(c.student.totalAgreedFee, c.student.payments);
      return {
        ...c,
        ledger: stats,
      };
    });

    res.json(mapped);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch certificate requests.' });
  }
});

const createCertSchema = z.object({
  type: z.enum(['BONAFIDE', 'NO_DUES', 'FEE_STRUCTURE']),
  purpose: z.string().min(3, 'Please enter a valid purpose (min 3 characters)'),
  studentId: z.string().optional(),
});

router.post('/certificates', authenticate, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const parsed = createCertSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.errors[0].message });
      return;
    }

    const studentId = req.user?.role === 'STUDENT' ? req.user.studentId : parsed.data.studentId || req.user?.studentId;
    if (!studentId) {
      res.status(400).json({ error: 'Student ID is required.' });
      return;
    }

    const student = await prisma.student.findUnique({
      where: { id: studentId },
      include: { payments: { where: { status: 'SUCCESS' }, select: { amount: true } } },
    });
    if (!student) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }

    const { balanceRemaining } = getBalanceStats(student.totalAgreedFee, student.payments);
    if (parsed.data.type === 'NO_DUES' && balanceRemaining > 0) {
      res.status(400).json({
        error: `Cannot request No-Dues Certificate while ₹${balanceRemaining.toLocaleString('en-IN')} fee balance is pending. Please clear dues first.`,
      });
      return;
    }

    const count = await prisma.certificateRequest.count();
    const certNo = `CP-CERT-${new Date().getFullYear()}-${String(count + 1).padStart(4, '0')}-${Math.floor(10 + Math.random() * 89)}`;

    const created = await prisma.certificateRequest.create({
      data: {
        certificateNo: certNo,
        studentId: student.id,
        type: parsed.data.type,
        purpose: parsed.data.purpose.trim(),
        status: 'PENDING',
      },
      include: {
        student: { include: { course: true } },
      },
    });

    res.status(201).json(created);
  } catch (err) {
    res.status(500).json({ error: 'Failed to submit certificate request.' });
  }
});

const reviewCertSchema = z.object({
  status: z.enum(['APPROVED', 'REJECTED']),
  remarks: z.string().optional(),
});

router.patch('/certificates/:id', authenticate, requireAdmin, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const parsed = reviewCertSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.errors[0].message });
      return;
    }

    const certId = String(req.params.id);
    const updated = await prisma.certificateRequest.update({
      where: { id: certId },
      data: {
        status: parsed.data.status,
        remarks: parsed.data.remarks?.trim() || (parsed.data.status === 'APPROVED' ? 'Verified and digitally signed by Principal Office.' : 'Request declined.'),
        approvedBy: req.user?.name || 'Principal Office',
        issuedAt: parsed.data.status === 'APPROVED' ? new Date() : null,
      },
      include: {
        student: { include: { course: true } },
      },
    });

    if (parsed.data.status === 'APPROVED' && updated.student?.email) {
      sendEmail({
        to: updated.student.email,
        subject: `[CampusPay] ${updated.type} Certificate Approved – ${updated.certificateNo}`,
        type: 'TICKET_NOTICE',
        studentId: updated.student.id,
        html: `<div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
          <h2 style="margin-top:0;color:#0f172a;">Digital Certificate Approved ✅</h2>
          <p>Dear <strong>${updated.student.firstName}</strong>,</p>
          <p>Your <strong>${updated.type.replace('_', ' ')} Certificate</strong> (Ref: <strong>${updated.certificateNo}</strong>) has been digitally approved by <strong>${updated.approvedBy}</strong>.</p>
          <p>You can view, print, or download the QR-verified certificate anytime from your Student Portal under <em>Digital ID &amp; Certificates</em>.</p>
        </div>`,
      }).catch(() => {});
    }

    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update certificate status.' });
  }
});

// ─── 4. SMART ATTENDANCE TRACKER ──────────────────────────────────────────────
router.get('/attendance', authenticate, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    if (req.user?.role === 'STUDENT') {
      if (!req.user.studentId) {
        res.status(404).json({ error: 'Student profile not found.' });
        return;
      }

      const records = await prisma.attendanceRecord.findMany({
        where: { studentId: req.user.studentId },
        orderBy: { date: 'desc' },
      });

      const summary = computeAttendanceSummary(records);
      res.json({
        summary,
        recentRecords: records.slice(0, 30),
      });
      return;
    }

    // Principal / Staff view
    let allowedCourseIds: string[] | undefined;
    if (req.user?.role === 'STAFF' && req.user.staffId) {
      const assignments = await prisma.staffCourseAssignment.findMany({
        where: { staffId: req.user.staffId },
        select: { courseId: true },
      });
      allowedCourseIds = assignments.map((a) => a.courseId);
    }

    const courses = await prisma.course.findMany({
      where: allowedCourseIds ? { id: { in: allowedCourseIds } } : undefined,
      orderBy: { code: 'asc' },
    });

    const selectedCourseId = req.query.courseId && req.query.courseId !== 'all' ? String(req.query.courseId) : courses[0]?.id;

    const students = await prisma.student.findMany({
      where: selectedCourseId ? { courseId: selectedCourseId } : allowedCourseIds ? { courseId: { in: allowedCourseIds } } : undefined,
      include: {
        course: { select: { code: true, name: true } },
        attendanceRecords: { orderBy: { date: 'desc' } },
      },
      orderBy: { rollNumber: 'asc' },
    });

    const studentSummaries = students.map((s) => ({
      id: s.id,
      rollNumber: s.rollNumber,
      name: `${s.firstName} ${s.lastName}`.trim(),
      courseCode: s.course.code,
      currentSemester: s.currentSemester,
      ...computeAttendanceSummary(s.attendanceRecords),
    }));

    const recentLogs = await prisma.attendanceRecord.findMany({
      where: selectedCourseId ? { courseId: selectedCourseId } : undefined,
      include: {
        student: { select: { firstName: true, lastName: true, rollNumber: true } },
      },
      orderBy: { date: 'desc' },
      take: 30,
    });

    res.json({
      courses,
      selectedCourseId,
      students: studentSummaries,
      recentLogs,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load attendance records.' });
  }
});

const markAttendanceSchema = z.object({
  courseId: z.string().min(1),
  subjectCode: z.string().min(2),
  subjectName: z.string().min(2),
  date: z.string().optional(),
  records: z.array(
    z.object({
      studentId: z.string().min(1),
      status: z.enum(['PRESENT', 'ABSENT', 'LATE']),
    })
  ).min(1),
});

router.post('/attendance/mark', authenticate, requireAdmin, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const parsed = markAttendanceSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.errors[0].message });
      return;
    }

    const markDate = parsed.data.date ? new Date(parsed.data.date) : new Date();
    const created = await prisma.attendanceRecord.createMany({
      data: parsed.data.records.map((r) => ({
        studentId: r.studentId,
        courseId: parsed.data.courseId,
        subjectCode: parsed.data.subjectCode.trim().toUpperCase(),
        subjectName: parsed.data.subjectName.trim(),
        date: markDate,
        status: r.status,
        markedBy: req.user?.name || 'Faculty',
      })),
    });

    res.status(201).json({
      message: `Marked attendance for ${created.count} students in ${parsed.data.subjectCode}.`,
      count: created.count,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to mark attendance.' });
  }
});

// ─── 5. DIGITAL NOTICE BOARD & CIRCULARS ──────────────────────────────────────
router.get('/notices', authenticate, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    let studentCourseCode: string | null = null;
    if (req.user?.role === 'STUDENT' && req.user.studentId) {
      const st = await prisma.student.findUnique({
        where: { id: req.user.studentId },
        include: { course: { select: { code: true } } },
      });
      studentCourseCode = st?.course?.code || null;
    }

    const notices = await prisma.notice.findMany({
      where: studentCourseCode
        ? { targetCourse: { in: ['ALL', studentCourseCode] } }
        : undefined,
      orderBy: [{ pinned: 'desc' }, { createdAt: 'desc' }],
    });

    res.json(notices);
  } catch (err) {
    res.status(500).json({ error: 'Failed to load campus notices.' });
  }
});

const createNoticeSchema = z.object({
  title: z.string().min(4, 'Title must be at least 4 characters'),
  content: z.string().min(10, 'Content must be at least 10 characters'),
  category: z.enum(['EXAM', 'FEES', 'SCHOLARSHIP', 'EVENT', 'GENERAL']).default('GENERAL'),
  priority: z.enum(['URGENT', 'HIGH', 'NORMAL']).default('NORMAL'),
  targetCourse: z.string().default('ALL'),
  pinned: z.boolean().default(false),
  sendEmailBlast: z.boolean().optional().default(false),
});

router.post('/notices', authenticate, requireAdmin, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const parsed = createNoticeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.errors[0].message });
      return;
    }

    const notice = await prisma.notice.create({
      data: {
        title: parsed.data.title.trim(),
        content: parsed.data.content.trim(),
        category: parsed.data.category,
        priority: parsed.data.priority,
        targetCourse: parsed.data.targetCourse.trim().toUpperCase(),
        pinned: parsed.data.pinned,
        publishedBy: req.user?.name || 'Principal Office',
      },
    });

    if (parsed.data.sendEmailBlast) {
      const targetStudents = await prisma.student.findMany({
        where:
          notice.targetCourse !== 'ALL'
            ? { status: 'ACTIVE', course: { code: notice.targetCourse } }
            : { status: 'ACTIVE' },
        select: { id: true, email: true, firstName: true },
        take: 25,
      });

      for (const st of targetStudents) {
        sendEmail({
          to: st.email,
          subject: `[CampusPay Notice – ${notice.category}] ${notice.title}`,
          type: 'TICKET_NOTICE',
          studentId: st.id,
          html: `<div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
            <span style="display:inline-block;padding:4px 10px;background:#0f172a;color:#fff;font-size:11px;border-radius:6px;font-weight:bold;">${notice.category} CIRCULAR</span>
            <h2 style="color:#0f172a;margin:12px 0 8px 0;">${notice.title}</h2>
            <p style="color:#334155;font-size:14px;line-height:1.6;">${notice.content}</p>
            <p style="color:#64748b;font-size:12px;margin-top:20px;">Published by: <strong>${notice.publishedBy}</strong></p>
          </div>`,
        }).catch(() => {});
      }
    }

    res.status(201).json(notice);
  } catch (err) {
    res.status(500).json({ error: 'Failed to publish notice.' });
  }
});

router.delete('/notices/:id', authenticate, requireAdmin, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    await prisma.notice.delete({ where: { id: String(req.params.id) } });
    res.json({ message: 'Notice deleted.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete notice.' });
  }
});

export default router;
