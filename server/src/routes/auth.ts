import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { z } from 'zod';
import { hashPassword } from 'better-auth/crypto';
import { fromNodeHeaders } from 'better-auth/node';
import { prisma } from '../lib/prisma.js';
import { auth } from '../lib/auth.js';
import { authenticate, AuthenticatedRequest } from '../middleware/auth.js';
import { sendWelcomeEmail } from '../utils/emailService.js';

const router = Router();

function forwardAuthCookies(headers: Headers | undefined, res: Response) {
  if (!headers) return;
  const setCookie = headers.get('set-cookie');
  if (setCookie) {
    res.setHeader('set-cookie', setCookie);
  }
}

const loginSchema = z.object({
  identifier: z.string().min(1, 'Email or Roll Number is required'),
  password: z.string().min(1, 'Password is required'),
});

// POST /api/auth/login (Supports Email, Roll Number, Admission Number, or Phone via Better Auth)
router.post('/login', async (req: Request, res: Response): Promise<void> => {
  try {
    const parseResult = loginSchema.safeParse(req.body);
    if (!parseResult.success) {
      res.status(400).json({ error: parseResult.error.errors[0].message });
      return;
    }

    const { identifier, password } = parseResult.data;
    const cleanId = identifier.trim();

    // Resolve identifier (email, rollNumber, admissionNumber, or phone) to a User
    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { email: cleanId.toLowerCase() },
          { student: { rollNumber: cleanId.toUpperCase() } },
          { student: { admissionNumber: cleanId.toUpperCase() } },
          { student: { phone: cleanId } },
        ],
      },
      include: {
        accounts: {
          where: { providerId: 'credential' },
        },
        student: {
          include: {
            course: true,
          },
        },
      },
    });

    if (!user) {
      res.status(401).json({ error: 'Account not found. Please check your email or roll number, or register a new student account.' });
      return;
    }

    // Seamless migration for legacy bcrypt users without a Better Auth credential account yet
    if (user.accounts.length === 0 && user.passwordHash) {
      const isLegacyMatch = await bcrypt.compare(password, user.passwordHash);
      if (!isLegacyMatch) {
        res.status(401).json({ error: 'Invalid password. Please check and try again.' });
        return;
      }
      const betterHash = await hashPassword(password);
      await prisma.account.create({
        data: {
          id: crypto.randomUUID(),
          accountId: user.id,
          providerId: 'credential',
          userId: user.id,
          password: betterHash,
        },
      });
    }

    // Sign in via Better Auth (creates Session + Cookie + Bearer Token)
    let authResult: { headers: Headers; response: any };
    try {
      authResult = await auth.api.signInEmail({
        returnHeaders: true,
        body: {
          email: user.email,
          password,
        },
      });
    } catch (authErr: any) {
      res.status(401).json({ error: authErr?.body?.message || 'Invalid password. Please check and try again.' });
      return;
    }

    forwardAuthCookies(authResult.headers, res);

    res.json({
      message: 'Login successful',
      token: authResult.response.token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        studentId: user.studentId,
        staffId: user.staffId,
        student: user.student,
      },
    });
  } catch (error: any) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Internal server error during login' });
  }
});

// POST /api/auth/logout
router.post('/logout', async (req: Request, res: Response): Promise<void> => {
  try {
    const result = await auth.api.signOut({
      headers: fromNodeHeaders(req.headers),
      returnHeaders: true,
    });
    forwardAuthCookies(result.headers, res);
    res.json({ message: 'Signed out successfully' });
  } catch {
    res.json({ message: 'Signed out' });
  }
});

// GET /api/auth/me
router.get('/me', authenticate, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { id: req.user.userId },
      include: {
        student: {
          include: {
            course: true,
          },
        },
      },
    });

    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    res.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        studentId: user.studentId,
        staffId: user.staffId,
        student: user.student,
      },
    });
  } catch (error: any) {
    res.status(500).json({ error: 'Failed to fetch current user' });
  }
});

// ─── POST /api/auth/register (New student self-registration via Better Auth) ──
const registerSchema = z.object({
  firstName:       z.string().min(1, 'First name is required'),
  lastName:        z.string().optional().default(''),
  email:           z.string().email('Valid email is required'),
  phone:           z.string().optional().default(''),
  rollNumber:      z.string().optional().default(''),
  admissionNumber: z.string().optional().default(''),
  courseId:        z.string().min(1, 'Select a valid course'),
  currentSemester: z.number().int().min(1).default(1),
  academicYear:    z.string().default('2024-2028'),
  guardianName:    z.string().optional().default('Parent / Guardian'),
  guardianPhone:   z.string().optional().default(''),
  password:        z.string().min(6, 'Password must be at least 6 characters'),
});

router.post('/register', async (req: Request, res: Response): Promise<void> => {
  try {
    const parseResult = registerSchema.safeParse({
      ...req.body,
      currentSemester: req.body.currentSemester ? Number(req.body.currentSemester) : 1,
    });
    if (!parseResult.success) {
      res.status(400).json({ error: parseResult.error.errors[0].message });
      return;
    }

    const data = parseResult.data;
    const cleanEmail = data.email.trim().toLowerCase();

    // 1. Check duplicates
    const existingUser = await prisma.user.findFirst({ where: { email: cleanEmail } });
    if (existingUser) {
      res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
      return;
    }

    // 2. Verify course exists
    const course = await prisma.course.findUnique({ where: { id: data.courseId } });
    if (!course) {
      res.status(404).json({ error: 'Selected course not found. Please choose a valid course.' });
      return;
    }

    const randSuffix = Math.floor(1000 + Math.random() * 9000);
    const assignedRoll = (data.rollNumber && data.rollNumber.trim())
      ? data.rollNumber.trim().toUpperCase()
      : `${course.code}${new Date().getFullYear().toString().slice(-2)}${randSuffix}`;

    const assignedAdm = (data.admissionNumber && data.admissionNumber.trim())
      ? data.admissionNumber.trim().toUpperCase()
      : `ADM-${new Date().getFullYear()}-${randSuffix}`;

    const assignedPhone = (data.phone && data.phone.trim()) ? data.phone.trim() : '9876543210';
    const assignedGuardianName = (data.guardianName && data.guardianName.trim()) ? data.guardianName.trim() : 'Parent / Guardian';
    const assignedGuardianPhone = (data.guardianPhone && data.guardianPhone.trim()) ? data.guardianPhone.trim() : assignedPhone;

    const existingStudent = await prisma.student.findFirst({
      where: {
        OR: [
          { email: cleanEmail },
          { rollNumber: assignedRoll },
          { admissionNumber: assignedAdm },
        ],
      },
    });
    if (existingStudent) {
      res.status(409).json({
        error: 'A student record with this Roll Number, Admission Number, or Email already exists.',
      });
      return;
    }

    const standardTotalFee =
      course.admissionFee +
      (course.semesterFee + course.examFeePerSem + course.libraryFeePerSem) * course.totalSemesters;

    const fullName = data.lastName && data.lastName.trim()
      ? `${data.firstName.trim()} ${data.lastName.trim()}`
      : data.firstName.trim();

    const betterHash = await hashPassword(data.password);

    const result = await prisma.$transaction(async (tx) => {
      const newStudent = await tx.student.create({
        data: {
          rollNumber:      assignedRoll,
          admissionNumber: assignedAdm,
          firstName:       data.firstName.trim(),
          lastName:        data.lastName ? data.lastName.trim() : '',
          email:           cleanEmail,
          phone:           assignedPhone,
          courseId:        course.id,
          currentSemester: data.currentSemester,
          academicYear:    data.academicYear,
          guardianName:    assignedGuardianName,
          guardianPhone:   assignedGuardianPhone,
          status:          'ACTIVE',
          totalAgreedFee:  standardTotalFee,
        },
      });

      const newUser = await tx.user.create({
        data: {
          email:         cleanEmail,
          emailVerified: true,
          name:          fullName,
          role:          'STUDENT',
          studentId:     newStudent.id,
        },
      });

      await tx.account.create({
        data: {
          id:         crypto.randomUUID(),
          accountId:  newUser.id,
          providerId: 'credential',
          userId:     newUser.id,
          password:   betterHash,
        },
      });

      const semFeeAmount = standardTotalFee / course.totalSemesters;
      const today = new Date();
      for (let sem = 1; sem <= course.totalSemesters; sem++) {
        const semStart = new Date(today);
        semStart.setMonth(semStart.getMonth() + (sem - 1) * 6);
        const inst2Due = new Date(semStart);
        inst2Due.setMonth(inst2Due.getMonth() + 3);

        const inst1Amount = Math.round(semFeeAmount * 0.6);
        const inst2Amount = Math.round(semFeeAmount * 0.4);

        await tx.feeInstallment.createMany({
          data: [
            {
              studentId:         newStudent.id,
              semesterNumber:    sem,
              installmentNumber: 1,
              title:             `Semester ${sem} – Initial Tuition & Fees (Part 1)`,
              dueDate:           semStart,
              amount:            inst1Amount,
              paidAmount:        0,
              remainingAmount:   inst1Amount,
              status:            'PENDING',
            },
            {
              studentId:         newStudent.id,
              semesterNumber:    sem,
              installmentNumber: 2,
              title:             `Semester ${sem} – Mid-Term Fee Balance (Part 2)`,
              dueDate:           inst2Due,
              amount:            inst2Amount,
              paidAmount:        0,
              remainingAmount:   inst2Amount,
              status:            'PENDING',
            },
          ],
        });
      }

      return { newStudent, newUser };
    });

    // Send welcome email via SendGrid
    sendWelcomeEmail({
      studentEmail: cleanEmail,
      studentName:  fullName,
      rollNumber:   assignedRoll,
      courseName:   course.name,
      totalFee:     standardTotalFee,
      studentId:    result.newStudent.id,
    }).catch((err) => console.error('SendGrid welcome email error:', err));

    // Create Better Auth session immediately
    const authResult = await auth.api.signInEmail({
      returnHeaders: true,
      body: {
        email: cleanEmail,
        password: data.password,
      },
    });
    forwardAuthCookies(authResult.headers, res);

    res.status(201).json({
      message: 'Registration successful! Welcome to CampusPay.',
      token: authResult.response.token,
      user: {
        id:        result.newUser.id,
        email:     result.newUser.email,
        name:      result.newUser.name,
        role:      'STUDENT',
        studentId: result.newStudent.id,
        student: {
          ...result.newStudent,
          course: {
            id: course.id,
            code: course.code,
            name: course.name,
          },
        },
      },
    });
  } catch (error: any) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Registration failed. Please try again.' });
  }
});

// GET /api/auth/courses (Public – for registration form)
router.get('/courses', async (_req: Request, res: Response): Promise<void> => {
  try {
    const courses = await prisma.course.findMany({
      select: { id: true, code: true, name: true, totalSemesters: true, durationYears: true },
      orderBy: { name: 'asc' },
    });
    res.json(courses);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch courses' });
  }
});

export default router;
