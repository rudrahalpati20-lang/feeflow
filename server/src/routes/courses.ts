import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { authenticate, requireAdmin } from '../middleware/auth.js';

const router = Router();

const courseSchema = z.object({
  code: z.string().min(2, 'Course code is required (e.g. BTECH-CSE)'),
  name: z.string().min(2, 'Course name is required'),
  department: z.string().min(2, 'Department is required'),
  durationYears: z.number().int().positive(),
  totalSemesters: z.number().int().positive(),
  annualTuition: z.number().positive(),
  semesterFee: z.number().positive(),
  admissionFee: z.number().nonnegative().default(5000),
  examFeePerSem: z.number().nonnegative().default(2000),
  libraryFeePerSem: z.number().nonnegative().default(1500),
  hostelFeePerSem: z.number().nonnegative().default(0),
  cautionDeposit: z.number().nonnegative().default(2500),
});

// GET /api/courses
router.get('/', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const courses = await prisma.course.findMany({
      include: {
        _count: {
          select: { students: true },
        },
      },
      orderBy: { code: 'asc' },
    });
    res.json(courses);
  } catch (error: any) {
    res.status(500).json({ error: 'Failed to fetch courses' });
  }
});

// POST /api/courses (Admin only)
router.post('/', authenticate, requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const data = courseSchema.parse(req.body);

    const existing = await prisma.course.findUnique({
      where: { code: data.code.toUpperCase() },
    });
    if (existing) {
      res.status(400).json({ error: `Course with code ${data.code} already exists.` });
      return;
    }

    const course = await prisma.course.create({
      data: {
        ...data,
        code: data.code.toUpperCase(),
      },
    });

    res.status(201).json(course);
  } catch (error: any) {
    if (error.errors) {
      res.status(400).json({ error: error.errors[0].message });
      return;
    }
    res.status(500).json({ error: 'Failed to create course' });
  }
});

// PUT /api/courses/:id
router.put('/:id', authenticate, requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const data = courseSchema.partial().parse(req.body);
    const course = await prisma.course.update({
      where: { id: req.params.id },
      data,
    });
    res.json(course);
  } catch (error: any) {
    res.status(500).json({ error: 'Failed to update course' });
  }
});

// DELETE /api/courses/:id
router.delete('/:id', authenticate, requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const studentCount = await prisma.student.count({
      where: { courseId: req.params.id },
    });

    if (studentCount > 0) {
      res.status(400).json({
        error: `Cannot delete course with ${studentCount} active enrolled students. Move students first.`,
      });
      return;
    }

    await prisma.course.delete({ where: { id: req.params.id } });
    res.json({ message: 'Course deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ error: 'Failed to delete course' });
  }
});

export default router;
