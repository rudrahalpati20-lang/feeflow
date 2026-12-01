# CampusPay – Phased Implementation Roadmap
## Milestone-Driven Execution Plan & Verification Strategy

---

## 1. Roadmap Overview & Timeline

```mermaid
gantt
    title CampusPay Phased Engineering Roadmap
    dateFormat  YYYY-MM-DD
    section Phase 1: Planning
    Project Plan & Docs            :done, p1_1, 2026-11-28, 1d
    Schema & Contracts Design     :done, p1_2, 2026-11-28, 1d
    User Approval Gate             :active, p1_3, 2026-11-28, 1d

    section Phase 2: Core Data Layer
    Prisma Schema & Relational Models :p2_1, after p1_3, 1d
    Seed Data Engine (3 Roles, Courses) :p2_2, after p2_1, 1d

    section Phase 3: Backend & Security
    JWT Dual-Auth & RBAC Middleware  :p3_1, after p2_2, 1d
    Course Scoping Guard Engine    :p3_2, after p3_1, 1d
    Domain REST APIs Implementation :p3_3, after p3_2, 2d

    section Phase 4: Integrations
    Razorpay Test Mode & Webhooks  :p4_1, after p3_3, 1d
    SendGrid Email & PDF Attachment :p4_2, after p4_1, 1d
    AI Fee Assistant & Sentry      :p4_3, after p4_2, 1d

    section Phase 5: SaaS UI/UX
    Design System (Navy/Teal)      :p5_1, after p4_3, 1d
    Principal Executive Dashboard   :p5_2, after p5_1, 1d
    Course Staff Partitioned Portal:p5_3, after p5_2, 1d
    Student Self-Service Portal    :p5_4, after p5_3, 1d

    section Phase 6: QA & Deployment
    Playwright E2E Multi-Role Suite:p6_1, after p5_4, 1d
    Docker & Docker Compose Setup  :p6_2, after p6_1, 1d
    Final Polish & Verification    :p6_3, after p6_2, 1d
```

---

## 2. Milestone Deliverables & Verification Gates

### Milestone 1: Planning & Architectural Foundations (Phase 1)
- **Deliverables**:
  - `docs/PROJECT_PLAN.md`
  - `docs/ARCHITECTURE.md`
  - `docs/DATABASE_SCHEMA.md`
  - `docs/API_DOCUMENTATION.md`
  - `docs/USER_ROLES.md`
  - `docs/IMPLEMENTATION_ROADMAP.md`
- **Verification Gate**: User alignment and approval of architectural specifications before code execution.

### Milestone 2: Data Models & Multi-Role Seed Engine (Phase 2)
- **Deliverables**:
  - Complete PostgreSQL Prisma schema with all 17 models (`User`, `Staff`, `Student`, `StaffCourseAssignment`, `Course`, `Semester`, `FeeStructure`, `FeeComponent`, `Payment`, `Receipt`, `EmailNotification`, `SupportTicket`, `AuditLog`).
  - Realistic seed script provisioning:
    - 1 Principal Super Admin (`principal@campuspay.edu` / `Admin@123`).
    - 2 Course Staff members:
      - BCA Coordinator (`staff.bca@campuspay.edu` / `Staff@123`) strictly assigned to BCA.
      - BBA Coordinator (`staff.bba@campuspay.edu` / `Staff@123`) strictly assigned to BBA.
    - 6 Degree Programs (BCA, BBA, B.Com, B.Sc Computer Science, MCA, MBA).
    - Tiered semester fee structures with component breakdowns.
    - Enrolled students with diverse fee states (Fully Paid, Partial, Overdue).
- **Verification Gate**: `prisma db push` and `prisma db seed` complete with 0 errors.

### Milestone 3: Backend Security, RBAC & Course Scoping Engine (Phase 3)
- **Deliverables**:
  - Express.js TypeScript server with dual-token JWT authentication.
  - `roleMiddleware`: Guarantees Principal-only access on administrative routes.
  - `courseScopeMiddleware`: Queries staff assignments and injects `where: { courseId: { in: assignedIds } }`.
  - Comprehensive REST API endpoints for Courses, Fees, Students, Payments, Receipts, and Notifications.
  - Zod validation on every input payload.
- **Verification Gate**: Automated API probe verifying that BCA staff cannot view or query BBA student records (HTTP 403 / zero-record leak).

### Milestone 4: Payment Engine, SendGrid & AI Assistant (Phase 4)
- **Deliverables**:
  - **Razorpay Integration**: Server-side order creation (`/api/payments/create-order`), cryptographic HMAC-SHA256 signature verification (`/api/payments/verify`), and webhook handler.
  - **SendGrid Email Pipeline**: Verified sender `gepic3287@gmail.com` configured via `SENDGRID_API_KEY` environment variable.
    - Payment confirmation with attached vector PDF receipt.
    - Automated fee due date & overdue warning notices.
  - **AI Fee Support Assistant**: Context-aware queries grounded in authentic database records; automated ticket generation and support email draft.
  - **Sentry Observability**: Sentry error boundaries on frontend and error handling middleware on backend.
- **Verification Gate**: Successful test email dispatch via SendGrid and verified mock gateway test execution.

### Milestone 5: Modern SaaS UI/UX Dashboards (Phase 5)
- **Deliverables**:
  - **Navy & Teal Palette**: Inspired by Stripe Dashboard and Linear with light/dark theme toggle.
  - **Principal Executive Dashboard**: 8 KPI cards, Monthly Revenue chart, Course-wise fee collection bar chart, Payment method donut, Staff management portal, Audit logs viewer.
  - **Course Staff Partitioned Dashboard**: Statistics strictly scoped to assigned program, filtered student rosters, quick offline payment recorder, receipt inspector.
  - **Student Self-Service Portal**: Welcome banner, program details, fee breakdown, interactive online checkout with UPI QR / Cards, printable receipts archive, AI Assistant floating drawer.
- **Verification Gate**: Responsive across desktop, tablet, and mobile with 0 console errors.

### Milestone 6: Quality Assurance, Docker & Final Handover (Phase 6)
- **Deliverables**:
  - **Playwright Test Suite**: Multi-role E2E specs for Principal, Staff isolation, and Student payment flows.
  - **Docker Setup**: `Dockerfile.frontend`, `Dockerfile.backend`, and `docker-compose.yml` linking to a PostgreSQL container.
  - Comprehensive `README.md` with operational guide.
- **Verification Gate**: All Playwright tests pass; application builds and boots cleanly via Docker Compose.
