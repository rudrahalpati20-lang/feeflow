import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { authenticate, requireAdmin, AuthenticatedRequest } from '../middleware/auth.js';

const router = Router();

const studentSchema = z.object({
  rollNumber: z.string().min(2, 'Roll number is required'),
  admissionNumber: z.string().min(2, 'Admission number is required'),
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  email: z.string().email('Invalid email address'),
  phone: z.string().min(10, 'Valid phone number is required'),
  gender: z.string().optional(),
  dateOfBirth: z.string().optional(),
  courseId: z.string().uuid('Valid course ID is required'),
  currentSemester: z.number().int().min(1).default(1),
  academicYear: z.string().default('2024-2028'),
  guardianName: z.string().min(1, 'Guardian name is required'),
  guardianPhone: z.string().min(10, 'Guardian phone is required'),
  guardianRelation: z.string().default('Parent'),
  address: z.string().optional(),
  status: z.enum(['ACTIVE', 'INACTIVE', 'GRADUATED']).default('ACTIVE'),
  customTotalFee: z.number().optional(), // If scholarship or discount given
});

// Helper to determine fee status of a student
function computeStudentFeeStatus(totalAgreed: number, totalPaid: number, installments: any[]): string {
  const now = new Date();
  const hasOverdue = installments.some(
    (i) => i.status !== 'PAID' && new Date(i.dueDate) < now
  );

  if (totalPaid >= totalAgreed && totalAgreed > 0) return 'PAID';
  if (hasOverdue) return 'OVERDUE';
  if (totalPaid > 0) return 'PARTIAL';
  return 'PENDING';
}

// GET /api/students
router.get('/', authenticate, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const {
      search = '',
      courseId,
      semester,
      status,
      feeStatus,
      page = '1',
      limit = '10',
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = req.query as Record<string, string>;

    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10)));
    const skip = (pageNum - 1) * limitNum;

    const where: any = {};

    if (search.trim()) {
      where.OR = [
        { firstName: { contains: search.trim() } },
        { lastName: { contains: search.trim() } },
        { rollNumber: { contains: search.trim() } },
        { email: { contains: search.trim() } },
        { admissionNumber: { contains: search.trim() } },
      ];
    }

    if (courseId && courseId !== 'all') {
      where.courseId = courseId;
    }

    if (semester && semester !== 'all') {
      where.currentSemester = parseInt(semester, 10);
    }

    if (status && status !== 'all') {
      where.status = status;
    }

    const [totalCount, rawStudents] = await Promise.all([
      prisma.student.count({ where }),
      prisma.student.findMany({
        where,
        include: {
          course: {
            select: { id: true, code: true, name: true, semesterFee: true },
          },
          installments: {
            select: {
              id: true,
              amount: true,
              paidAmount: true,
              remainingAmount: true,
              status: true,
              dueDate: true,
            },
          },
          payments: {
            where: { status: 'SUCCESS' },
            select: { amount: true },
          },
        },
        orderBy: { [sortBy]: sortOrder === 'asc' ? 'asc' : 'desc' },
        skip,
        take: limitNum,
      }),
    ]);

    // Enhance with computed fee balance and feeStatus
    const students = rawStudents.map((s) => {
      const totalPaid = s.payments.reduce((sum, p) => sum + p.amount, 0);
      const remainingBalance = Math.max(0, s.totalAgreedFee - totalPaid);
      const computedFeeStatus = computeStudentFeeStatus(s.totalAgreedFee, totalPaid, s.installments);

      return {
        ...s,
        totalPaid,
        remainingBalance,
        feeStatus: computedFeeStatus,
      };
    });

    // Optional in-memory filter if feeStatus filter was requested
    const filteredStudents =
      feeStatus && feeStatus !== 'all'
        ? students.filter((s) => s.feeStatus === feeStatus)
        : students;

    res.json({
      data: filteredStudents,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total: totalCount,
        totalPages: Math.ceil(totalCount / limitNum),
      },
    });
  } catch (error: any) {
    console.error('Error fetching students:', error);
    res.status(500).json({ error: 'Failed to fetch students list' });
  }
});

// GET /api/students/:id
router.get('/:id', authenticate, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const student = await prisma.student.findUnique({
      where: { id: req.params.id },
      include: {
        course: true,
        user: { select: { id: true, email: true, role: true } },
        installments: {
          orderBy: [{ semesterNumber: 'asc' }, { installmentNumber: 'asc' }],
        },
        payments: {
          orderBy: { paymentDate: 'desc' },
          include: {
            receipt: true,
          },
        },
        receipts: {
          orderBy: { issuedAt: 'desc' },
        },
        reminders: {
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!student) {
      res.status(404).json({ error: 'Student not found' });
      return;
    }

    const totalPaid = student.payments
      .filter((p) => p.status === 'SUCCESS')
      .reduce((sum, p) => sum + p.amount, 0);
    const balanceRemaining = Math.max(0, student.totalAgreedFee - totalPaid);
    const feeStatus = computeStudentFeeStatus(student.totalAgreedFee, totalPaid, student.installments);

    res.json({
      ...student,
      totalPaid,
      balanceRemaining,
      feeStatus,
    });
  } catch (error: any) {
    console.error('Error fetching student details:', error);
    res.status(500).json({ error: 'Failed to fetch student details' });
  }
});

// POST /api/students (Add student with auto installment plan and portal account)
router.post('/', authenticate, requireAdmin, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const data = studentSchema.parse(req.body);

    // Check unique email and rollNumber
    const existing = await prisma.student.findFirst({
      where: {
        OR: [
          { email: data.email.toLowerCase() },
          { rollNumber: data.rollNumber.toUpperCase() },
          { admissionNumber: data.admissionNumber.toUpperCase() },
        ],
      },
    });

    if (existing) {
      res.status(400).json({
        error: 'A student with this Roll Number, Admission Number, or Email already exists.',
      });
      return;
    }

    const course = await prisma.course.findUnique({
      where: { id: data.courseId },
    });

    if (!course) {
      res.status(404).json({ error: 'Selected course not found.' });
      return;
    }

    // Calculate total agreed fee:
    // If not provided, calculate: admissionFee + (semesterFee + examFeePerSem + libraryFeePerSem) * totalSemesters
    const standardTotalFee =
      course.admissionFee +
      (course.semesterFee + course.examFeePerSem + course.libraryFeePerSem) * course.totalSemesters;
    const finalTotalFee = data.customTotalFee && data.customTotalFee > 0 ? data.customTotalFee : standardTotalFee;

    // Database transaction to create Student + User + Installment Plan
    const result = await prisma.$transaction(async (tx) => {
      // 1. Create Student
      const newStudent = await tx.student.create({
        data: {
          rollNumber: data.rollNumber.toUpperCase(),
          admissionNumber: data.admissionNumber.toUpperCase(),
          firstName: data.firstName,
          lastName: data.lastName,
          email: data.email.toLowerCase(),
          phone: data.phone,
          gender: data.gender,
          dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : null,
          courseId: course.id,
          currentSemester: data.currentSemester,
          academicYear: data.academicYear,
          guardianName: data.guardianName,
          guardianPhone: data.guardianPhone,
          guardianRelation: data.guardianRelation,
          address: data.address,
          status: data.status,
          totalAgreedFee: finalTotalFee,
        },
      });

      // 2. Create Student User Portal Login (Default password: Student@123)
      const passwordHash = await bcrypt.hash('Student@123', 10);
      await tx.user.create({
        data: {
          email: data.email.toLowerCase(),
          name: `${data.firstName} ${data.lastName}`,
          passwordHash,
          role: 'STUDENT',
          studentId: newStudent.id,
        },
      });

      // 3. Generate Installment Plan (e.g., 2 installments per semester or 1 installment per semester)
      // Semester 1 due today/admission, subsequent semesters due at 6-month intervals
      const semFeeAmount = finalTotalFee / course.totalSemesters;
      const today = new Date();

      for (let sem = 1; sem <= course.totalSemesters; sem++) {
        // 2 installments per semester (e.g. 60% and 40%)
        const semStartDate = new Date(today);
        semStartDate.setMonth(semStartDate.getMonth() + (sem - 1) * 6);

        const inst1DueDate = new Date(semStartDate);
        const inst2DueDate = new Date(semStartDate);
        inst2DueDate.setMonth(inst2DueDate.getMonth() + 2); // 2 months after semester start

        const inst1Amount = Math.round(semFeeAmount * 0.6);
        const inst2Amount = Math.round(semFeeAmount * 0.4);

        await tx.feeInstallment.createMany({
          data: [
            {
              studentId: newStudent.id,
              semesterNumber: sem,
              installmentNumber: 1,
              title: `Semester ${sem} - Initial Tuition & Fees (Part 1)`,
              dueDate: inst1DueDate,
              amount: inst1Amount,
              paidAmount: 0,
              remainingAmount: inst1Amount,
              status: 'PENDING',
            },
            {
              studentId: newStudent.id,
              semesterNumber: sem,
              installmentNumber: 2,
              title: `Semester ${sem} - Mid-Term Fee Balance (Part 2)`,
              dueDate: inst2DueDate,
              amount: inst2Amount,
              paidAmount: 0,
              remainingAmount: inst2Amount,
              status: 'PENDING',
            },
          ],
        });
      }

      return newStudent;
    });

    res.status(201).json(result);
  } catch (error: any) {
    console.error('Error creating student:', error);
    if (error.errors) {
      res.status(400).json({ error: error.errors[0].message });
      return;
    }
    res.status(500).json({ error: 'Failed to create student and installment plan.' });
  }
});

// PUT /api/students/:id
router.put('/:id', authenticate, requireAdmin, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const data = studentSchema.partial().parse(req.body);
    const updated = await prisma.student.update({
      where: { id: req.params.id },
      data: {
        ...data,
        dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : undefined,
      },
      include: {
        course: true,
      },
    });
    res.json(updated);
  } catch (error: any) {
    res.status(500).json({ error: 'Failed to update student' });
  }
});

// DELETE /api/students/:id
router.delete('/:id', authenticate, requireAdmin, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    await prisma.student.delete({
      where: { id: req.params.id },
    });
    res.json({ message: 'Student and related records deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ error: 'Failed to delete student' });
  }
});

export default router;
