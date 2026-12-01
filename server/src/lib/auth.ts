import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { bearer } from 'better-auth/plugins';
import { prisma } from './prisma.js';

const dbUrl = process.env.DATABASE_URL || '';
const dbProvider = dbUrl.startsWith('postgres') ? 'postgresql' : 'sqlite';
const appUrl =
  process.env.BETTER_AUTH_URL ||
  process.env.RENDER_EXTERNAL_URL ||
  `http://localhost:${process.env.PORT || 5001}`;

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: dbProvider,
  }),
  secret:
    process.env.BETTER_AUTH_SECRET ||
    process.env.JWT_SECRET ||
    'feeflow_better_auth_secret_key_2026_production_ready',
  baseURL: appUrl,
  basePath: '/api/auth',
  trustedOrigins: [
    'http://localhost:5173',
    'http://localhost:5001',
    ...(process.env.CLIENT_ORIGIN ? [process.env.CLIENT_ORIGIN] : []),
    ...(process.env.BETTER_AUTH_URL ? [process.env.BETTER_AUTH_URL] : []),
    ...(process.env.RENDER_EXTERNAL_URL ? [process.env.RENDER_EXTERNAL_URL] : []),
  ],
  emailAndPassword: {
    enabled: true,
    autoSignIn: true,
  },
  user: {
    additionalFields: {
      role: {
        type: 'string',
        required: false,
        defaultValue: 'STUDENT',
        input: false,
      },
      studentId: {
        type: 'string',
        required: false,
        input: false,
      },
      staffId: {
        type: 'string',
        required: false,
        input: false,
      },
    },
  },
  plugins: [bearer()],
});

export type BetterAuthSession = typeof auth.$Infer.Session;
