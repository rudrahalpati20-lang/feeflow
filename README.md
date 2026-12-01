# FeeFlow (CampusPay Academic ERP)

Smart College Fee Management System & Principal Email Enquiry Desk built with **React**, **Express**, **Prisma (SQLite)**, **Better Auth**, **SendGrid**, **Groq AI**, **Sentry**, and **Bun**.

## Features
- **Principal & Staff Console**: Live fee analytics, student directory, course fee structures, payment ledger, PDF fee receipts, and overdue fee reminders.
- **Principal Email Enquiry Desk**: Receives real student emails via Gmail IMAP (`imapflow`) and SendGrid Inbound Parse, polishes queries and drafts ledger-verified replies with Groq AI, and dispatches official responses + PDF receipts via SendGrid.
- **Student Portal**: Personal fee ledger, installment schedule, payment history, and downloadable receipts.
- **Authentication**: Powered by **Better Auth** (`better-auth`) with email/roll-number login, session cookies, and bearer token support.
- **Monitoring & Testing**: Sentry error tracking and Playwright E2E test suite.

## Quick Start with Bun

```bash
# Install dependencies
bun install
cd server && bun install
cd ../client && bun install

# Configure environment variables
cp server/.env.example server/.env

# Push Prisma schema & seed demo data
cd server
bun run prisma:push
bun run prisma:generate
bun run seed

# Build & run
cd ..
bun run build
bun run start
```

## Playwright E2E Tests

```bash
bun run test:e2e
```
