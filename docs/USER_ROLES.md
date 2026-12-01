# CampusPay – Role-Based Access Control (RBAC) & Course Scoping
## Security Matrix, Operational Boundaries & Authorization Rules

---

## 1. User Roles Overview

CampusPay enforces an enterprise-grade 3-tier Role-Based Access Control model backed by database-level course scoping:

```mermaid
graph TD
    subgraph Roles ["CampusPay User Roles"]
        P["Principal / Super Admin\n(Unrestricted College-Wide Access)"]
        S["Course Staff\n(Strictly Partitioned by Assigned Degree Program)"]
        ST["Student\n(Single-Tenant Access to Personal Records Only)"]
    end

    subgraph DataBoundary ["Data Scoping Boundary"]
        ALL_DATA["College-Wide Master Ledger\n(All Courses, All Students, All Financials)"]
        SCOPED_DATA["Assigned Course Slice\n(e.g., Only BCA Students, Fees & Receipts)"]
        SELF_DATA["Self Ledger Only\n(Personal Dues, Receipts & Tickets)"]
    end

    P --> ALL_DATA
    S --> SCOPED_DATA
    ST --> SELF_DATA
```

---

## 2. Role Specifications

### 1. Principal / Super Admin
- **Persona**: College Principal, Dean, or Chief Finance Officer.
- **Access Boundary**: **Unrestricted application-level administrative access**.
- **Capabilities**:
  - Full CRUD on all academic courses, departments, and semesters.
  - Definition and modification of course-wise fee structures and fee components.
  - Onboarding and credential provisioning for Staff accounts.
  - Assignment and reassignment of Staff members to specific courses.
  - Full visibility into all students across every degree program.
  - College-wide financial analytics, revenue charts, and overdue tracking.
  - Authorization of student scholarships, fee waivers, and late fee adjustments.
  - Execution of bulk fee reminders via SendGrid.
  - Audit log inspection to track all user activities and system mutations.

### 2. Course Staff (Strictly Scoped)
- **Persona**: Departmental Fee Coordinator, Assistant Professor, or Department Administrator.
- **Access Boundary**: **Strictly confined to assigned courses** (stored in `StaffCourseAssignment`).
- **Isolation Rules**:
  - If a staff member is assigned to **BCA**:
    - Can only view, search, and filter BCA students.
    - Can only view BCA semester fee structures and collection totals.
    - Can only record offline payments for BCA students.
    - Can only inspect and print BCA student receipts.
    - Can only export BCA fee reports.
    - Can only dispatch reminders to BCA students.
  - **Absolute Prohibition**: Must **NEVER** view, query, or mutate BBA, B.Com, B.Sc, or MBA records.
  - **Backend Enforcement**:
    ```typescript
    // middleware/courseScope.ts
    const userAssignments = await prisma.staffCourseAssignment.findMany({
      where: { staff: { userId: req.user.userId } },
      select: { courseId: true }
    });
    const allowedCourseIds = userAssignments.map(a => a.courseId);
    
    // Injected into every database query:
    whereClause.courseId = { in: allowedCourseIds };
    ```
    If an HTTP request explicitly attempts to access an unauthorized `courseId` or `studentId`, the backend halts with `403 Forbidden` and writes an entry to `AuditLog`.

### 3. Student
- **Persona**: Enrolled undergraduate or postgraduate student.
- **Access Boundary**: **Single-tenant personal records only**.
- **Capabilities**:
  - View personal enrollment profile and academic status.
  - Inspect semester-wise fee breakdown and historical payment ledger.
  - View remaining balances and upcoming installment due dates.
  - Execute online fee payment via Razorpay test gateway (UPI / Cards / NetBanking).
  - Download and print official PDF fee receipts anytime.
  - Interact with the AI Fee Support Assistant to get answers directly from their verified ledger.
  - Raise categorized support tickets for administrative disputes.
- **Restriction**: Cannot view other students' records, department-wide financials, or system audit logs under any circumstances.

---

## 3. Comprehensive Permission Matrix

| Module / Operation | Principal | Course Staff | Student | Backend Enforcement Mechanism |
|---|:---:|:---:|:---:|---|
| **View Executive College Analytics** | Yes | No | No | `requireRole('PRINCIPAL')` |
| **View Department Financials** | Yes | Yes (Assigned only) | No | `courseScopeMiddleware` |
| **Create / Edit Courses** | Yes | No | No | `requireRole('PRINCIPAL')` |
| **Configure Fee Structures** | Yes | No | No | `requireRole('PRINCIPAL')` |
| **Manage Staff Accounts** | Yes | No | No | `requireRole('PRINCIPAL')` |
| **Assign Staff to Courses** | Yes | No | No | `requireRole('PRINCIPAL')` |
| **Enroll New Students** | Yes | No | No | `requireRole('PRINCIPAL')` |
| **View Students Directory** | Yes | Yes (Assigned only) | No | `courseScopeMiddleware` |
| **View Student Profile & Ledger** | Yes | Yes (Assigned only) | Yes (Self only) | `studentSelfOrStaffGuard` |
| **Record Cash / NEFT Payment** | Yes | Yes (Assigned only) | No | `courseScopeMiddleware` |
| **Execute Online Fee Payment** | Yes | No | Yes (Self only) | Razorpay HMAC Signature Verification |
| **View / Download PDF Receipts** | Yes | Yes (Assigned only) | Yes (Self only) | Ownership verification in `/api/receipts/:id` |
| **Send Single Fee Reminder** | Yes | Yes (Assigned only) | No | `courseScopeMiddleware` |
| **Send Bulk Overdue Reminders** | Yes | No | No | `requireRole('PRINCIPAL')` |
| **Grant Scholarships / Discounts** | Yes | No | No | `requireRole('PRINCIPAL')` + `AuditLog` entry |
| **Inspect System Audit Logs** | Yes | No | No | `requireRole('PRINCIPAL')` |
| **Interact with AI Fee Assistant** | No | No | Yes (Self only) | Session user profile context injection |
| **Submit / View Support Tickets** | Yes | Yes (Assigned only) | Yes (Self only) | Filtered by `studentId` or `courseId` |
