import { Request, Response, NextFunction } from 'express';
import { fromNodeHeaders } from 'better-auth/node';
import { auth } from '../lib/auth.js';

export interface AuthUser {
  userId: string;
  email: string;
  role: 'PRINCIPAL' | 'STAFF' | 'ADMIN' | 'STUDENT';
  name: string;
  studentId?: string | null;
  staffId?: string | null;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

export const authenticate = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });

    if (!session || !session.user) {
      res.status(401).json({ error: 'Access denied. No valid Better Auth session or token provided.' });
      return;
    }

    const u = session.user as any;
    req.user = {
      userId: u.id,
      email: u.email,
      role: (u.role || 'STUDENT') as AuthUser['role'],
      name: u.name,
      studentId: u.studentId ?? null,
      staffId: u.staffId ?? null,
    };
    next();
  } catch (err) {
    res.status(401).json({ error: 'Invalid or expired Better Auth session.' });
  }
};

export const requireAdmin = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
  const role = req.user?.role;
  if (!req.user || (role !== 'ADMIN' && role !== 'PRINCIPAL' && role !== 'STAFF')) {
    res.status(403).json({ error: 'Forbidden. Admin privileges required.' });
    return;
  }
  next();
};

export const requireStudent = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
  if (!req.user || (req.user.role !== 'STUDENT' && req.user.role !== 'ADMIN')) {
    res.status(403).json({ error: 'Forbidden. Student or Admin access required.' });
    return;
  }
  next();
};
