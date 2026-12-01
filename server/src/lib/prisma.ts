import path from 'path';
import fs from 'fs';

let PrismaClient: any;

const possiblePaths = [
  path.resolve(process.cwd(), 'src/generated/client/index.js'),
  path.resolve(process.cwd(), 'dist/generated/client/index.js'),
  path.resolve(__dirname, '../../src/generated/client/index.js'),
  path.resolve(__dirname, '../generated/client/index.js'),
];

let loaded = false;
for (const p of possiblePaths) {
  if (fs.existsSync(p)) {
    try {
      PrismaClient = require(p).PrismaClient;
      loaded = true;
      break;
    } catch {}
  }
}

if (!loaded) {
  PrismaClient = require('@prisma/client').PrismaClient;
}

const globalForPrisma = global as unknown as { prisma: any };

export const prisma =
  globalForPrisma.prisma ||
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;
export { PrismaClient };
