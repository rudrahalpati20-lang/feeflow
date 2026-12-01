# CampusPay – College Fee Management System
## Comprehensive Project Plan & Requirements Analysis

---

## 1. Executive Summary & Vision

**CampusPay** is a production-grade, enterprise SaaS College Fee Management and Student Financial Portal engineered for higher educational institutions (universities, autonomous colleges, and polytechnics). Unlike generic toy projects or basic CRUD demos, CampusPay provides an auditable financial operating system that automates:
- Course-level and semester-wise tiered fee structures with itemized components (Tuition, Lab, Exam, Library, Admission, Late fines).
- Multi-role governance with strict boundary enforcement:
  - **Principal / Super Admin**: Unrestricted macro-financial oversight, course setup, fee policy creation, staff course assignments, and college-wide ledger audits.
  - **Course Staff**: Strictly partitioned operational access restricted only to their assigned degree programs (e.g., a BCA coordinator cannot inspect or modify BBA or B.Com financials).
  - **Student**: Autonomous self-service portal for viewing verified fee schedules, semester dues, online checkout (Razorpay test mode / UPI / NetBanking / Cards), downloadable PDF receipts, and AI-driven fee assistance.
- **Enterprise Integrations**:
  - **SendGrid**: Automated transactional delivery of fee payment confirmations with PDF receipt attachments, automated due date reminders, and overdue notices.
  - **Razorpay**: Webhook-verified, cryptographically verified signature handling preventing double-spending and client-tampered payments.
  - **AI Fee Support Assistant**: Context-aware assistant providing answers based exclusively on verified student ledgers with automated support ticket generation.
  - **Sentry Error Tracking**: Full-stack observability tracking backend API exceptions, payment pipeline failures, and frontend runtime issues without leaking PII.
  - **Docker & Compose**: Production containerization bundling Node.js Express, React Vite, and PostgreSQL.
  - **Playwright E2E**: End-to-end multi-role test automation ensuring no regressions across administrative, staff, and student workflows.

---

## 2. Business Problem & Objectives

| Traditional Problem in Colleges | CampusPay Solution |
|---|---|
| **Manual reconciliation delays** between bank accounts, cash counters, and accounts departments. | **Single unified financial ledger** updating immediately upon verified cash, UPI, bank transfer, or gateway payment. |
| **Data leakage across departments** (staff inspecting unauthorized student records). | **Cryptographic Course Scoping Guard** enforcing course-level row isolation at the database query level. |
| **Lost paper receipts** causing exam hall ticket issuance bottlenecks. | **Immutable digitally stamped PDF receipts** with sequential IDs, verifiable online anytime. |
| **Fee overdue notices slipping through cracks**, resulting in late recovery. | **Automated SendGrid reminder worker** dispatching targeted alerts with one-click payment links. |
| **Support lines flooded** during admission and semester registration weeks. | **AI-powered Support Assistant** handling 80%+ of routine fee inquiries instantly from authentic records. |

---

## 3. Scope of Modules & System Boundaries

### Module 1: Authentication, Authorization & Session Management
- Dual-token architecture (Short-lived JWT Access Token + HttpOnly Refresh Token).
- Role-Based Access Control (`PRINCIPAL`, `STAFF`, `STUDENT`) with backend middleware verification.
- Staff Course Scoping: Dynamic resolution of staff member's active course assignments on every protected endpoint.

### Module 2: Course & Semester Structure Engine
- Management of Degree Programs: Code, Full Name, Department, Duration, Total Semesters, Academic Years.
- Component-wise semester fee templates:
  - Base Tuition Fee
  - Laboratory / Practical Charges
  - Library & Digital Resource Fee
  - University Examination Fee
  - One-time Registration & Admission Charges
  - Dynamic Late Fee Fines & Scholarship deductions.
- Historical snapshot retention: Modifying a fee structure for 2026-2027 does **not** corrupt historical 2024 or 2025 student agreements.

### Module 3: Student Management & Enrollment Lifecycle
- Student Dossier: Unique Roll Number, Admission Number, Personal, Guardian, Academic, and Status (`ACTIVE`, `INACTIVE`, `GRADUATED`).
- CSV Bulk Import with validation & CSV export for university accreditation audits.
- Automatic Student Fee Plan Generation: Automatically binds the student to the active course fee structure and creates an initial student portal login account upon enrollment.

### Module 4: Multi-Mode Payment Processing & Auto-Allocation Engine
- Supported Modes: Razorpay Gateway (Test Mode for Cards, NetBanking, UPI), Manual Cash Desk, and Bank NEFT/RTGS Transfer.
- Payment Reconciliation & Anti-Tamper:
  - Order creation on server with verified amounts.
  - Backend HMAC-SHA256 signature verification before marking `SUCCESS`.
  - Webhook listener for asynchronous gateway status confirmation.
  - Sequential installment allocation: Partial or lump-sum payments auto-clear earliest unpaid installments first.

### Module 5: Official Printable & Downloadable PDF Receipts
- Built with server-side `PDFKit` vector layout.
- Contains official college crest, serial receipt number (`REC-YYYY-XXXX`), student metadata, itemized breakdown, cumulative balance audit, and digital verification seal.
- Client-side quick print preview (`window.print()`) with print-optimized stylesheets.

### Module 6: SendGrid Transactional Notification Pipeline
- Configured using verified credentials (`gepic3287@gmail.com`).
- Instant Payment Acknowledgment Email with PDF receipt attached.
- Automated Due Date & Overdue Reminder Emails with clear financial summaries.
- Delivery audit logging (`PENDING`, `SENT`, `FAILED`) and retry queue.

### Module 7: AI-Powered Fee Support & Ticket Escalation
- Context-aware virtual assistant powered by authenticated session state.
- Accurately answers questions on remaining balances, upcoming due dates, and fee breakdown without hallucinating numbers.
- Automated Ticket Escalation: If a student reports an uncredited payment or scholarship dispute, automatically files a support ticket and generates an email draft for the Accounts Office.

### Module 8: Sentry Observability & Audit Logging
- Integration of `@sentry/node` and `@sentry/react` for real-time error reporting.
- Immutable audit trail table logging critical administrative operations (fee adjustments, discounts applied, refunds, staff assignments).

### Module 9: Quality Assurance & Containerization
- Automated Playwright E2E test suites validating all 3 user roles, payment flows, and permissions boundaries.
- Dockerfile for backend, Dockerfile for frontend, and `docker-compose.yml` linking to a managed PostgreSQL service.

---

## 4. Non-Functional & Enterprise Quality Standards

1. **Precision Financial Decimal Math**: All currency figures stored as high-precision decimals (`Decimal(12, 2)`) to avoid IEEE-754 floating-point rounding errors.
2. **Idempotent Transactions**: All payment allocations wrapped in Prisma `$transaction` blocks with row locks.
3. **Defense-in-Depth Security**: Passwords hashed with `bcryptjs` (salt rounds: 10), SQL injection eliminated via Prisma parameterized queries, strict CORS origin controls, and helmet security headers.
4. **Responsive SaaS UI Design**: Polished Navy (`#0f172a`), Slate, and Teal (`#0d9488` / `#14b8a6`) aesthetic inspired by Stripe and Linear with full light/dark mode support.
