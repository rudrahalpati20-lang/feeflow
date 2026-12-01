export interface Course {
  id: string;
  code: string;
  name: string;
  department: string;
  durationYears: number;
  totalSemesters: number;
  annualTuition: number;
  semesterFee: number;
  admissionFee: number;
  examFeePerSem: number;
  libraryFeePerSem: number;
  createdAt?: string;
  _count?: {
    students: number;
  };
}

export interface FeeInstallment {
  id: string;
  studentId: string;
  semesterNumber: number;
  installmentNumber: number;
  title: string;
  dueDate: string;
  amount: number;
  paidAmount: number;
  remainingAmount: number;
  lateFine?: number;
  status: 'PAID' | 'PARTIAL' | 'PENDING' | 'OVERDUE';
  createdAt?: string;
}

export interface Payment {
  id: string;
  studentId: string;
  installmentId?: string | null;
  amount: number;
  paymentMethod: 'CASH' | 'UPI' | 'BANK_TRANSFER' | 'ONLINE';
  transactionRef?: string | null;
  paymentDate: string;
  status: 'SUCCESS' | 'PENDING' | 'FAILED';
  recordedBy: string;
  notes?: string | null;
  student?: {
    id: string;
    firstName: string;
    lastName: string;
    rollNumber: string;
    admissionNumber: string;
    course?: { code: string; name: string };
  };
  installment?: {
    id: string;
    title: string;
    semesterNumber: number;
  };
  receipt?: {
    id: string;
    receiptNumber: string;
    balanceRemaining: number;
    issuedAt: string;
  };
}

export interface Receipt {
  id: string;
  receiptNumber: string;
  paymentId: string;
  studentId: string;
  amountPaid: number;
  paymentMethod: string;
  transactionRef?: string | null;
  totalFeeAtPayment: number;
  totalPaidAtPayment: number;
  balanceRemaining: number;
  issuedAt: string;
  pdfGenerated: boolean;
  notes?: string | null;
  student?: {
    id: string;
    firstName: string;
    lastName: string;
    rollNumber: string;
    admissionNumber: string;
    email?: string;
    phone?: string;
    guardianName?: string;
    currentSemester?: number;
    course?: { code: string; name: string };
  };
  payment?: {
    id: string;
    paymentMethod: string;
    paymentDate: string;
    recordedBy: string;
    installment?: { title: string };
  };
}

export interface FeeReminder {
  id: string;
  studentId: string;
  installmentId?: string | null;
  title: string;
  message: string;
  pendingAmount: number;
  dueDate: string;
  channel: 'EMAIL' | 'SMS' | 'WHATSAPP' | 'PORTAL';
  status: 'PENDING' | 'SENT' | 'DISMISSED';
  sentAt?: string | null;
  createdAt: string;
  student?: {
    firstName: string;
    lastName: string;
    rollNumber: string;
    course: { code: string };
  };
}

export interface Student {
  id: string;
  rollNumber: string;
  admissionNumber: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  gender?: string | null;
  dateOfBirth?: string | null;
  courseId: string;
  course: Course;
  currentSemester: number;
  academicYear: string;
  guardianName: string;
  guardianPhone: string;
  guardianRelation?: string | null;
  address?: string | null;
  status: 'ACTIVE' | 'INACTIVE' | 'GRADUATED';
  totalAgreedFee: number;
  totalPaid?: number;
  remainingBalance?: number;
  feeStatus?: 'PAID' | 'PARTIAL' | 'PENDING' | 'OVERDUE';
  installments?: FeeInstallment[];
  payments?: Payment[];
  receipts?: Receipt[];
  reminders?: FeeReminder[];
  createdAt?: string;
}

export interface DashboardStats {
  totalStudents: number;
  totalCollected: number;
  totalPending: number;
  totalOverdue: number;
  overdueInstallmentsCount: number;
  collectionTrend: { month: string; collected: number }[];
  paymentMethods: { method: string; amount: number }[];
  courseBreakdown: {
    id: string;
    code: string;
    name: string;
    studentsCount: number;
    collected: number;
  }[];
  recentPayments: Payment[];
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: 'PRINCIPAL' | 'STAFF' | 'ADMIN' | 'STUDENT';
  studentId?: string | null;
  staffId?: string | null;
  student?: Student | null;
}

export interface SupportTicket {
  id: string;
  ticketNumber: string;
  studentId: string;
  studentQuery: string;
  aiPolishedQuery: string;
  aiAutoReply: string;
  category: string;
  priority: string;
  status: string;
  createdAt: string;
  student?: {
    firstName: string;
    lastName: string;
    rollNumber: string;
    email: string;
  };
}

export interface EmailNotification {
  id: string;
  studentId?: string;
  recipientEmail: string;
  subject: string;
  type: string;
  status: string;
  sendgridMsgId?: string;
  contentPreview?: string;
  sentAt: string;
  student?: {
    firstName: string;
    lastName: string;
    rollNumber: string;
    email: string;
  };
}
