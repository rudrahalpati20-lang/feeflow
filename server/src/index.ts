import * as Sentry from '@sentry/node';
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

dotenv.config();

// Initialize Sentry error logging
const SENTRY_DSN = process.env.SENTRY_DSN || 'https://5ebb7984d9836864a0b6672e42d09469@o4512490870341632.ingest.us.sentry.io/4512507855044608';
Sentry.init({
  dsn: SENTRY_DSN,
  environment: process.env.NODE_ENV || 'development',
  tracesSampleRate: 1.0,
});
console.log('🛡️ Sentry Error Logging initialized for FeeFlow backend.');

import authRoutes from './routes/auth.js';
import dashboardRoutes from './routes/dashboard.js';
import courseRoutes from './routes/courses.js';
import studentRoutes from './routes/students.js';
import paymentRoutes from './routes/payments.js';
import receiptRoutes from './routes/receipts.js';
import reminderRoutes from './routes/reminders.js';
import aiRoutes from './routes/ai.js';
import notificationRoutes from './routes/notifications.js';
import enquiryRoutes from './routes/enquiries.js';
import financeAiRoutes from './routes/financeAi.js';
import { errorHandler } from './middleware/errorHandler.js';
import { startGmailListener } from './utils/gmailListener.js';
import { toNodeHandler } from 'better-auth/node';
import { auth } from './lib/auth.js';
import { renderQrMobilePayPage } from './utils/qrMobilePage.js';

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors({
  origin: true,
  credentials: true,
}));

// Mount Better Auth handler BEFORE express.json(), letting custom FeeFlow /api/auth helpers pass through
app.all('/api/auth/*', (req, res, next) => {
  const customPaths = ['/courses', '/login', '/register', '/me', '/logout'];
  const subPath = req.path.replace(/^\/api\/auth/, '');
  if (customPaths.includes(subPath)) {
    return next();
  }
  return toNodeHandler(auth)(req, res);
});

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'FeeFlow API Server', timestamp: new Date() });
});

// Sentry Debug / Test endpoint
app.get('/api/debug-sentry', (req, res) => {
  console.log('🚨 Triggering Sentry test exception...');
  throw new Error('FeeFlow Sentry Test Error – Live Verification from FeeFlow Backend!');
});

// Mount API Routes
app.use('/api/auth', authRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/students', studentRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/receipts', receiptRoutes);
app.use('/api/reminders', reminderRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/enquiries', enquiryRoutes);
app.use('/api/finance-ai', financeAiRoutes);

// Instant zero-bundle mobile page for QR scan-to-pay (< 7 KB, works fast over slow mobile/tunnel connections)
app.get('/qr-pay/:token', renderQrMobilePayPage);

// Static client assets serving
const clientDistPath = fs.existsSync(path.resolve(process.cwd(), 'client/dist'))
  ? path.resolve(process.cwd(), 'client/dist')
  : path.resolve(process.cwd(), '../client/dist');

if (fs.existsSync(clientDistPath)) {
  app.use(express.static(clientDistPath, {
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('.html')) {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      }
    },
  }));

  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) {
      return next();
    }
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.sendFile(path.join(clientDistPath, 'index.html'));
  });
}

// Sentry Express error handler (must be before any other error middleware)
Sentry.setupExpressErrorHandler(app);

// Error handling middleware
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`🚀 FeeFlow Server running securely at http://localhost:${PORT}`);
  console.log(`📧 SendGrid Email Engine Active:`);
  console.log(`   • Outbound: SendGrid v3 API (Sender: ${process.env.SENDGRID_FROM_EMAIL || 'gepic3287@gmail.com'})`);
  console.log(`   • Inbound: SendGrid Webhook mounted at /api/enquiries/sendgrid-inbound`);

  // Start Gmail IMAP Listener for direct phone/mobile emails to gepic3287@gmail.com
  startGmailListener().catch((err) => {
    console.error('❌ Failed to start Gmail Listener:', err);
  });
});
