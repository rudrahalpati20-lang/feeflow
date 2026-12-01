# CampusPay – Application Architecture
## System Architecture, Design Patterns & Communication Flow

---

## 1. High-Level System Architecture

```mermaid
flowchart TD
    subgraph ClientLayer ["Client Presentation Layer (Vite + React 18 + TypeScript)"]
        UI_PRIN["Principal Console\n(Analytics, Staff Mgmt, All Courses)"]
        UI_STAFF["Course Staff Console\n(Scoped to Assigned Course)"]
        UI_STUD["Student Self-Service Portal\n(Ledger, Pay Online, AI Assistant)"]
        REACT_ROUTER["Role-Protected Router & Auth Guard"]
        QUERY_CACHE["TanStack Query Cache & State"]
        SENTRY_FE["Sentry Client Error Boundary"]
    end

    subgraph APIGateway ["API & Middleware Layer (Express.js + TypeScript)"]
        CORS_HELMET["CORS & Helmet Security Headers"]
        AUTH_MW["JWT Authentication Middleware\n(Extracts User, Role, StudentId)"]
        COURSE_GUARD["Course Scoping Guard\n(Enforces Staff Course Restrictions)"]
        VALIDATOR["Zod Request Validation Engine"]
        RATE_LIMITER["API Rate Limiter"]
        SENTRY_BE["Sentry Node Error Tracker"]
    end

    subgraph ServiceLayer ["Core Business Services"]
        AUTH_SVC["Auth & Token Service\n(Bcryptjs, JWT Sign/Verify)"]
        FEE_ENGINE["Fee Structure & Allocation Engine\n(Semester installments, Balance calc)"]
        PAY_ENGINE["Payment & Gateway Engine\n(Razorpay test order & signature verification)"]
        PDF_SVC["PDF Receipt Engine\n(PDFKit streamable vector documents)"]
        EMAIL_SVC["SendGrid Email Dispatcher\n(Templates, PDF attachments, reminders)"]
        AI_SVC["AI Support Assistant Engine\n(Context-aware queries & Ticket creator)"]
        AUDIT_SVC["Audit Log Service\n(Tracks administrative mutations)"]
    end

    subgraph DataLayer ["Data & Storage Layer"]
        PRISMA["Prisma ORM (Type-Safe Client)"]
        POSTGRES[("PostgreSQL Database\n(Relational Schema, Decimal Precision, Indexes)")]
    end

    subgraph ExternalServices ["Third-Party Enterprise Integrations"]
        SENDGRID_API["SendGrid v3 Mail API\n(gepic3287@gmail.com)"]
        RAZORPAY_API["Razorpay Payment Gateway\n(Test Mode API & Webhooks)"]
        SENTRY_CLOUD["Sentry Monitoring Cloud"]
    end

    UI_PRIN --> REACT_ROUTER
    UI_STAFF --> REACT_ROUTER
    UI_STUD --> REACT_ROUTER
    REACT_ROUTER --> QUERY_CACHE
    QUERY_CACHE --> CORS_HELMET

    CORS_HELMET --> AUTH_MW
    AUTH_MW --> COURSE_GUARD
    COURSE_GUARD --> VALIDATOR
    VALIDATOR --> RATE_LIMITER

    RATE_LIMITER --> AUTH_SVC
    RATE_LIMITER --> FEE_ENGINE
    RATE_LIMITER --> PAY_ENGINE
    RATE_LIMITER --> PDF_SVC
    RATE_LIMITER --> EMAIL_SVC
    RATE_LIMITER --> AI_SVC

    FEE_ENGINE --> PRISMA
    PAY_ENGINE --> PRISMA
    AUTH_SVC --> PRISMA
    AI_SVC --> PRISMA
    AUDIT_SVC --> PRISMA
    PRISMA --> POSTGRES

    PAY_ENGINE --> RAZORPAY_API
    EMAIL_SVC --> SENDGRID_API
    SENTRY_FE --> SENTRY_CLOUD
    SENTRY_BE --> SENTRY_CLOUD
```

---

## 2. Directory & Monorepo Structure

```
campuspay/
├── docs/                               # Formal architectural & engineering documentation
│   ├── PROJECT_PLAN.md                 # Project scope, requirements, business logic
│   ├── ARCHITECTURE.md                 # System diagrams, service layers, patterns
│   ├── DATABASE_SCHEMA.md              # Relational models, constraints, Prisma schema
│   ├── API_DOCUMENTATION.md            # REST API endpoint contracts
│   ├── USER_ROLES.md                   # RBAC & Course Scoping authorization rules
│   └── IMPLEMENTATION_ROADMAP.md       # Phased milestone delivery plan
│
├── client/                             # Frontend SPA (React 18, TypeScript, Tailwind)
│   ├── public/                         # Static assets, favicon, college logo
│   ├── src/
│   │   ├── assets/                     # Images, brand vectors
│   │   ├── components/                 # Reusable UI component library
│   │   │   ├── ui/                     # Badges, Buttons, Cards, Inputs, Modals, Tables
│   │   │   ├── layout/                 # Navbar, Sidebar, Breadcrumbs, RoleIndicator
│   │   │   ├── charts/                 # MonthlyRevenueChart, PaymentModeDonut, CourseFeeBar
│   │   │   ├── receipts/               # PrintableReceiptViewer, ReceiptDownloadButton
│   │   │   ├── ai/                     # AIAssistantWidget, TicketModal
│   │   │   └── skeletons/              # TableSkeleton, CardSkeleton, FormSkeleton
│   │   ├── context/                    # AuthContext, ThemeContext (Light/Dark)
│   │   ├── hooks/                      # Custom hooks (useCourseAuth, usePayment, useDebounce)
│   │   ├── lib/                        # API fetch client, Sentry setup, formatters
│   │   ├── pages/                      # Page components partitioned by role
│   │   │   ├── auth/                   # Login, ForgotPassword, ResetPassword
│   │   │   ├── principal/              # PrincipalDashboard, Courses, StaffMgmt, AuditLogs, AllStudents
│   │   │   ├── staff/                  # StaffDashboard, ScopedStudents, ScopedPayments, ScopedReports
│   │   │   └── student/                # StudentDashboard, InstallmentLedger, PayOnlineModal, ReceiptsArchive
│   │   ├── types/                      # Comprehensive TypeScript interfaces
│   │   ├── App.tsx                     # Route definitions & Role Guards
│   │   ├── main.tsx                    # React DOM root & Sentry bootstrap
│   │   └── index.css                   # Tailwind directives & print media rules
│   ├── index.html
│   ├── package.json
│   ├── tsconfig.json
│   ├── vite.config.ts
│   └── tailwind.config.js
│
├── server/                             # Backend Service (Node.js, Express, TypeScript, Prisma)
│   ├── prisma/
│   │   ├── schema.prisma               # PostgreSQL models & indexes
│   │   ├── migrations/                 # Versioned SQL migrations
│   │   └── seed.ts                     # Production-like realistic seed data
│   ├── src/
│   │   ├── config/                     # Environment variables, SendGrid & Razorpay setup
│   │   ├── controllers/                # Request handlers partitioned by domain
│   │   │   ├── auth.controller.ts
│   │   │   ├── principal.controller.ts
│   │   │   ├── staff.controller.ts
│   │   │   ├── student.controller.ts
│   │   │   ├── course.controller.ts
│   │   │   ├── fee.controller.ts
│   │   │   ├── payment.controller.ts
│   │   │   ├── receipt.controller.ts
│   │   │   ├── notification.controller.ts
│   │   │   └── ai.controller.ts
│   │   ├── middleware/                 # Interceptors & Security guards
│   │   │   ├── auth.middleware.ts      # JWT extraction & signature verification
│   │   │   ├── role.middleware.ts      # Principal vs Staff vs Student RBAC
│   │   │   ├── courseScope.middleware.ts # Course-level data isolation for Staff
│   │   │   ├── validate.middleware.ts  # Zod schema validation
│   │   │   └── error.middleware.ts     # Sentry & global error response handler
│   │   ├── services/                   # Core business logic services
│   │   │   ├── feeEngine.service.ts    # Installment scheduling, running balance math
│   │   │   ├── payment.service.ts      # Razorpay order generation & HMAC verification
│   │   │   ├── receiptPdf.service.ts   # PDFKit vector document compiler
│   │   │   ├── sendgrid.service.ts     # Transactional email dispatcher & template engine
│   │   │   ├── aiAssistant.service.ts  # Verified RAG fee responder & ticket generator
│   │   │   └── audit.service.ts        # Immutable financial mutation logger
│   │   ├── routes/                     # REST API route binders
│   │   ├── utils/                      # Currency helpers, sequential code generators
│   │   └── index.ts                    # Express server entry point
│   ├── package.json
│   ├── tsconfig.json
│   └── .env.example
│
├── e2e/                                # Playwright automated end-to-end tests
│   ├── principal-flow.spec.ts          # Principal full lifecycle tests
│   ├── staff-isolation.spec.ts         # Course scoping isolation tests
│   ├── student-payment.spec.ts         # Payment & receipt verification tests
│   └── auth-guard.spec.ts              # Unauthorized route protection tests
│
├── docker/                             # Containerization configs
│   ├── Dockerfile.frontend
│   ├── Dockerfile.backend
│   └── docker-compose.yml
│
├── playwright.config.ts                # Playwright test harness configuration
├── package.json                        # Monorepo root workspace orchestrator
└── README.md                           # Documentation, setup & deployment manual
```

---

## 3. Core Architectural Patterns

### A. Staff Course-Level Authorization Guard
To guarantee that a Staff member assigned to Course A cannot view or manipulate Course B data:
1. **JWT Payload**: Contains `{ userId, role: 'STAFF' }`.
2. **Middleware**: Queries `StaffCourseAssignment` table to find all active assigned `courseId`s for this user.
3. **Database Query Scoping**: Every student, payment, receipt, and fee query automatically injects `where: { courseId: { in: staffAssignedCourseIds } }`.
4. If a staff member attempts to pass a foreign `studentId` or `courseId` via URL params or request body, the guard halts execution immediately with an HTTP `403 Forbidden` response and records a security incident in `AuditLog`.

### B. Payment Anti-Tamper & Webhook Lifecycle
```mermaid
sequenceDiagram
    autonumber
    actor Student
    participant Client as Frontend SPA
    participant Server as Express Backend
    participant Gateway as Razorpay Gateway
    participant DB as PostgreSQL
    participant SendGrid as SendGrid API

    Student->>Client: Clicks "Pay Fees Online"
    Client->>Server: POST /api/payments/create-order { studentId, amount, installmentId }
    Server->>Server: Verify pending installment balance in DB
    Server->>Gateway: Create Order (amount, currency: INR, receiptId)
    Gateway-->>Server: Return order_id
    Server-->>Client: Return { orderId, amount, key, studentInfo }
    Client->>Gateway: Opens Razorpay Checkout Modal
    Student->>Gateway: Enters UPI / Card / NetBanking & Authorizes
    Gateway-->>Client: Returns { razorpay_order_id, razorpay_payment_id, razorpay_signature }
    Client->>Server: POST /api/payments/verify { ...payload }
    Server->>Server: Compute HMAC-SHA256(order_id + "|" + payment_id, SECRET)
    alt Signature Matches & Unused
        Server->>DB: Atomic Prisma $transaction:
        Note over Server,DB: 1. Record Payment (SUCCESS)<br/>2. Allocate installment amounts<br/>3. Generate unique Receipt (REC-YYYY-XXXX)<br/>4. Recalculate remaining balance
        Server->>SendGrid: Dispatch Email with PDF receipt attached
        Server-->>Client: Return { success: true, receipt }
        Client->>Student: Confetti celebration & Display printable receipt
    else Signature Invalid
        Server->>DB: Log Payment Failed
        Server-->>Client: Return 400 Bad Request: Verification Failed
    end
```

### C. SendGrid Transactional Notification Worker
- Emails sent via SendGrid v3 API using verified sender `gepic3287@gmail.com`.
- In-memory retry queue with exponential backoff if SendGrid API returns rate limit or transient network error.
- Every notification recorded in `EmailNotification` table with timestamp, recipient email, subject, channel, and status (`SENT`, `FAILED`, `BOUNCED`).
