# CampusPay – Relational Database Schema & Data Models
## Comprehensive PostgreSQL & Prisma Schema Specification

---

## 1. Entity-Relationship Overview

```mermaid
erDiagram
    User ||--o| Student : "has profile (STUDENT)"
    User ||--o| Staff : "has profile (STAFF)"
    Staff ||--o{ StaffCourseAssignment : "assigned to"
    Course ||--o{ StaffCourseAssignment : "supervised by"
    Course ||--o{ Semester : "contains"
    Course ||--o{ Student : "enrolled in"
    Course ||--o{ FeeStructure : "has template"
    FeeStructure ||--o{ FeeComponent : "composed of"
    Student ||--o{ StudentFeeAssignment : "assigned ledger"
    Student ||--o{ Scholarship : "receives discount"
    Student ||--o{ Payment : "executes"
    Student ||--o{ Receipt : "issued to"
    Student ||--o{ EmailNotification : "notified via"
    Student ||--o{ SupportTicket : "opens"
    Payment ||--o{ PaymentTransaction : "gateway logs"
    Payment ||--o| Receipt : "generates"
    User ||--o{ AuditLog : "initiates"
```

---

## 2. PostgreSQL Prisma Schema (`server/prisma/schema.prisma`)

```prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

generator client {
  provider = "prisma-client-js"
}

// ==========================================
// 1. AUTHENTICATION & ACCESS CONTROL
// ==========================================

enum RoleType {
  PRINCIPAL
  STAFF
  STUDENT
}

model User {
  id            String       @id @default(uuid())
  email         String       @unique
  passwordHash  String
  fullName      String
  role          RoleType     @default(STUDENT)
  isActive      Boolean      @default(true)
  lastLoginAt   DateTime?
  createdAt     DateTime     @default(now())
  updatedAt     DateTime     @updatedAt

  student       Student?
  staff         Staff?
  auditLogs     AuditLog[]

  @@index([email])
  @@index([role])
}

model Staff {
  id            String                  @id @default(uuid())
  userId        String                  @unique
  user          User                    @relation(fields: [userId], references: [id], onDelete: Cascade)
  employeeId    String                  @unique // e.g. "EMP-2024-042"
  department    String                  // e.g. "School of Computer Applications"
  designation   String                  // e.g. "Assistant Professor & Fee Coordinator"
  phone         String
  createdAt     DateTime                @default(now())
  updatedAt     DateTime                @updatedAt

  assignments   StaffCourseAssignment[]
}

model StaffCourseAssignment {
  id          String   @id @default(uuid())
  staffId     String
  staff       Staff    @relation(fields: [staffId], references: [id], onDelete: Cascade)
  courseId    String
  course      Course   @relation(fields: [courseId], references: [id], onDelete: Cascade)
  assignedAt  DateTime @default(now())

  @@unique([staffId, courseId])
  @@index([staffId])
  @@index([courseId])
}

// ==========================================
// 2. ACADEMIC STRUCTURE & PROGRAMS
// ==========================================

model AcademicYear {
  id          String    @id @default(uuid())
  yearName    String    @unique // e.g. "2024-2025", "2025-2026"
  isCurrent   Boolean   @default(false)
  startDate   DateTime
  endDate     DateTime
  createdAt   DateTime  @default(now())

  feeStructures FeeStructure[]
}

model Course {
  id              String                  @id @default(uuid())
  code            String                  @unique // e.g. "BCA", "BBA", "BCOM", "BSC-CS", "MCA"
  name            String                  // e.g. "Bachelor of Computer Applications"
  department      String
  durationYears   Int                     @default(3)
  totalSemesters  Int                     @default(6)
  description     String?
  isActive        Boolean                 @default(true)
  createdAt       DateTime                @default(now())
  updatedAt       DateTime                @updatedAt

  semesters       Semester[]
  students        Student[]
  feeStructures   FeeStructure[]
  staffAssignments StaffCourseAssignment[]

  @@index([code])
}

model Semester {
  id              String      @id @default(uuid())
  courseId        String
  course          Course      @relation(fields: [courseId], references: [id], onDelete: Cascade)
  semesterNumber  Int         // 1 through 8
  title           String      // e.g. "Semester 1 (Autumn)"
  createdAt       DateTime    @default(now())

  feeStructures   FeeStructure[]

  @@unique([courseId, semesterNumber])
}

// ==========================================
// 3. FEE TEMPLATES & COMPONENTS
// ==========================================

enum FeeCategory {
  TUITION
  ADMISSION
  EXAMINATION
  LABORATORY
  LIBRARY
  DEVELOPMENT
  LATE_FEE
  MISCELLANEOUS
}

model FeeStructure {
  id              String         @id @default(uuid())
  courseId        String
  course          Course         @relation(fields: [courseId], references: [id], onDelete: Cascade)
  semesterId      String
  semester        Semester       @relation(fields: [semesterId], references: [id], onDelete: Cascade)
  academicYearId  String
  academicYear    AcademicYear   @relation(fields: [academicYearId], references: [id], onDelete: Cascade)
  totalAmount     Decimal        @db.Decimal(12, 2)
  dueDate         DateTime
  isActive        Boolean        @default(true)
  createdAt       DateTime       @default(now())
  updatedAt       DateTime       @updatedAt

  components      FeeComponent[]
  studentAssignments StudentFeeAssignment[]

  @@unique([courseId, semesterId, academicYearId])
  @@index([courseId])
  @@index([semesterId])
}

model FeeComponent {
  id              String         @id @default(uuid())
  feeStructureId  String
  feeStructure    FeeStructure   @relation(fields: [feeStructureId], references: [id], onDelete: Cascade)
  name            String         // e.g. "Tuition Fee", "Lab & Computing Charges"
  category        FeeCategory
  amount          Decimal        @db.Decimal(12, 2)

  @@index([feeStructureId])
}

// ==========================================
// 4. STUDENT PROFILES & FINANCIAL LEDGERS
// ==========================================

enum StudentStatus {
  ACTIVE
  INACTIVE
  GRADUATED
  SUSPENDED
}

model Student {
  id              String                 @id @default(uuid())
  userId          String                 @unique
  user            User                   @relation(fields: [userId], references: [id], onDelete: Cascade)
  studentId       String                 @unique // Unique College Roll ID e.g. "BCA-2024-001"
  admissionNumber String                 @unique // e.g. "ADM-2024-890"
  firstName       String
  lastName        String
  email           String                 @unique
  phone           String
  gender          String?
  dateOfBirth     DateTime?
  address         String?
  profileImage    String?
  courseId        String
  course          Course                 @relation(fields: [courseId], references: [id])
  currentSemester Int                    @default(1)
  academicBatch   String                 @default("2024-2027")
  guardianName    String
  guardianPhone   String
  admissionDate   DateTime               @default(now())
  status          StudentStatus          @default(ACTIVE)
  createdAt       DateTime               @default(now())
  updatedAt       DateTime               @updatedAt

  feeAssignments  StudentFeeAssignment[]
  scholarships    Scholarship[]
  payments        Payment[]
  receipts        Receipt[]
  notifications   EmailNotification[]
  supportTickets  SupportTicket[]

  @@index([studentId])
  @@index([courseId])
  @@index([status])
}

enum AssignmentStatus {
  PENDING
  PARTIAL
  PAID
  OVERDUE
}

model StudentFeeAssignment {
  id              String            @id @default(uuid())
  studentId       String
  student         Student           @relation(fields: [studentId], references: [id], onDelete: Cascade)
  feeStructureId  String
  feeStructure    FeeStructure      @relation(fields: [feeStructureId], references: [id])
  semesterNumber  Int
  baseAmount      Decimal           @db.Decimal(12, 2)
  scholarshipAmt  Decimal           @default(0) @db.Decimal(12, 2)
  lateFeeApplied  Decimal           @default(0) @db.Decimal(12, 2)
  netPayable      Decimal           @db.Decimal(12, 2) // baseAmount - scholarshipAmt + lateFeeApplied
  paidAmount      Decimal           @default(0) @db.Decimal(12, 2)
  balanceDue      Decimal           @db.Decimal(12, 2) // netPayable - paidAmount
  dueDate         DateTime
  status          AssignmentStatus  @default(PENDING)
  createdAt       DateTime          @default(now())
  updatedAt       DateTime          @updatedAt

  payments        Payment[]

  @@unique([studentId, semesterNumber])
  @@index([studentId])
  @@index([status])
  @@index([dueDate])
}

model Scholarship {
  id              String    @id @default(uuid())
  studentId       String
  student         Student   @relation(fields: [studentId], references: [id], onDelete: Cascade)
  title           String    // e.g. "Merit Academic Scholarship (Semester 1)"
  discountAmount  Decimal   @db.Decimal(12, 2)
  authorizedBy    String    // Principal Name
  notes           String?
  appliedAt       DateTime  @default(now())

  @@index([studentId])
}

// ==========================================
// 5. PAYMENT TRANSACTIONS & RECEIPTS
// ==========================================

enum PaymentMethod {
  RAZORPAY_ONLINE
  UPI
  CARD
  NET_BANKING
  CASH_COUNTER
  BANK_TRANSFER_NEFT
}

enum PaymentStatus {
  SUCCESS
  PENDING
  FAILED
  REFUNDED
}

model Payment {
  id                 String                @id @default(uuid())
  studentId          String
  student            Student               @relation(fields: [studentId], references: [id], onDelete: Cascade)
  feeAssignmentId    String?
  feeAssignment      StudentFeeAssignment? @relation(fields: [feeAssignmentId], references: [id])
  amount             Decimal               @db.Decimal(12, 2)
  paymentMethod      PaymentMethod
  paymentStatus      PaymentStatus         @default(SUCCESS)
  transactionRef     String                @unique // Bank Ref, UTR, or Razorpay Payment ID
  gatewayOrderId     String?               // Razorpay Order ID if online
  paymentDate        DateTime              @default(now())
  recordedBy         String                // "Student Online" or "Staff / Principal Name"
  notes              String?
  createdAt          DateTime              @default(now())
  updatedAt          DateTime              @updatedAt

  receipt            Receipt?
  gatewayLogs        PaymentTransaction[]

  @@index([studentId])
  @@index([paymentStatus])
  @@index([paymentDate])
  @@index([transactionRef])
}

model PaymentTransaction {
  id                 String       @id @default(uuid())
  paymentId          String
  payment            Payment      @relation(fields: [paymentId], references: [id], onDelete: Cascade)
  gatewayName        String       @default("RAZORPAY")
  orderId            String
  rawPayload         String       // JSON payload received from webhook/verify
  signatureVerified  Boolean      @default(false)
  ipAddress          String?
  createdAt          DateTime     @default(now())

  @@index([orderId])
}

model Receipt {
  id                 String       @id @default(uuid())
  receiptNumber      String       @unique // Sequential e.g. "CP-REC-2026-0001"
  paymentId          String       @unique
  payment            Payment      @relation(fields: [paymentId], references: [id], onDelete: Cascade)
  studentId          String
  student            Student      @relation(fields: [studentId], references: [id], onDelete: Cascade)
  amountPaid         Decimal      @db.Decimal(12, 2)
  paymentMethod      PaymentMethod
  transactionRef     String
  totalCourseFee     Decimal      @db.Decimal(12, 2)
  cumulativePaid     Decimal      @db.Decimal(12, 2)
  remainingBalance   Decimal      @db.Decimal(12, 2)
  issuedAt           DateTime     @default(now())
  pdfGenerated       Boolean      @default(true)
  pdfPath            String?

  @@index([receiptNumber])
  @@index([studentId])
}

// ==========================================
// 6. NOTIFICATIONS, SUPPORT & AUDIT LOGS
// ==========================================

enum NotificationType {
  PAYMENT_CONFIRMATION
  FEE_REMINDER
  OVERDUE_ALERT
  SCHOLARSHIP_AWARDED
  SUPPORT_TICKET_UPDATE
}

enum NotificationStatus {
  PENDING
  SENT
  FAILED
}

model EmailNotification {
  id             String             @id @default(uuid())
  studentId      String
  student        Student            @relation(fields: [studentId], references: [id], onDelete: Cascade)
  recipientEmail String
  subject        String
  type           NotificationType
  channel        String             @default("SENDGRID")
  status         NotificationStatus @default(PENDING)
  sendgridMsgId  String?
  errorMessage   String?
  hasAttachment  Boolean            @default(false)
  sentAt         DateTime?
  createdAt      DateTime           @default(now())

  @@index([studentId])
  @@index([status])
}

enum TicketStatus {
  OPEN
  IN_PROGRESS
  RESOLVED
  CLOSED
}

model SupportTicket {
  id             String       @id @default(uuid())
  studentId      String
  student        Student      @relation(fields: [studentId], references: [id], onDelete: Cascade)
  ticketNumber   String       @unique // e.g. "TKT-2026-012"
  category       String       // e.g. "Payment Verification", "Scholarship", "Receipt Issue"
  subject        String
  description    String
  aiDrafted      Boolean      @default(false)
  status         TicketStatus @default(OPEN)
  priority       String       @default("NORMAL") // LOW, NORMAL, HIGH, URGENT
  resolutionNote String?
  resolvedAt     DateTime?
  createdAt      DateTime     @default(now())
  updatedAt      DateTime     @updatedAt

  @@index([studentId])
  @@index([status])
}

model AuditLog {
  id          String   @id @default(uuid())
  userId      String?
  user        User?    @relation(fields: [userId], references: [id], onDelete: SetNull)
  action      String   // e.g. "CREATE_FEE_STRUCTURE", "RECORD_OFFLINE_PAYMENT", "APPLY_SCHOLARSHIP"
  entityType  String   // "PAYMENT", "FEE_STRUCTURE", "STUDENT", "STAFF"
  entityId    String
  metadata    String?  // JSON stringified diff or audit parameters
  ipAddress   String?
  createdAt   DateTime @default(now())

  @@index([action])
  @@index([entityType])
  @@index([createdAt])
}
```

---

## 3. Data Integrity & Financial Guarantee Rules

1. **Immutable Payments & Receipts**: `Payment` and `Receipt` records have no DELETE endpoints exposed in the API. Any adjustment or refund generates a compensating counter-entry and an audit record.
2. **Deterministic Monetary Totals**: All monetary computations utilize standard banking round-half-even precision via `Decimal` types.
3. **Atomic Installment Settlement**: Sequential fee allocations happen in Prisma `$transaction` blocks:
   $$\text{RemainingBalance}_{new} = \text{RemainingBalance}_{prev} - \text{AmountPaid}$$
4. **Foreign Key Restraints**: Deleting a course is blocked if active students or fee collections exist.
