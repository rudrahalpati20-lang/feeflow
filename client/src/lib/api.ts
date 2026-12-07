const API_BASE = '/api';

function getToken(): string | null {
  return localStorage.getItem('campuspay_token') || localStorage.getItem('feeflow_token');
}

export async function apiFetch<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    credentials: 'include',
    headers,
  });

  if (!response.ok) {
    let errorMsg = 'An error occurred during network request';
    try {
      const errorData = await response.json();
      errorMsg = errorData.error || errorData.message || errorMsg;
    } catch {
      errorMsg = response.statusText || errorMsg;
    }
    throw new Error(errorMsg);
  }

  return response.json();
}

export const api = {
  // Auth
  login: (data: any) => apiFetch<{ token: string; user: any }>('/auth/login', { method: 'POST', body: JSON.stringify(data) }),
  register: (data: any) => apiFetch<{ token: string; user: any }>('/auth/register', { method: 'POST', body: JSON.stringify(data) }),
  logout: () => apiFetch<{ message: string }>('/auth/logout', { method: 'POST' }),
  getPublicCourses: () => apiFetch<any[]>('/auth/courses'),
  getMe: () => apiFetch<{ user: any }>('/auth/me'),

  // Dashboard
  getStats: () => apiFetch<any>('/dashboard/stats'),
  getStudentDashboard: () => apiFetch<any>('/dashboard/student'),

  // Courses
  getCourses: () => apiFetch<any[]>('/courses'),
  createCourse: (data: any) => apiFetch<any>('/courses', { method: 'POST', body: JSON.stringify(data) }),
  updateCourse: (id: string, data: any) => apiFetch<any>(`/courses/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteCourse: (id: string) => apiFetch<any>(`/courses/${id}`, { method: 'DELETE' }),

  // Students
  getStudents: (params: Record<string, string> = {}) => {
    const qs = new URLSearchParams(params).toString();
    return apiFetch<{ data: any[]; pagination: any }>(`/students?${qs}`);
  },
  getStudentById: (id: string) => apiFetch<any>(`/students/${id}`),
  createStudent: (data: any) => apiFetch<any>('/students', { method: 'POST', body: JSON.stringify(data) }),
  updateStudent: (id: string, data: any) => apiFetch<any>(`/students/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteStudent: (id: string) => apiFetch<any>(`/students/${id}`, { method: 'DELETE' }),

  // Payments
  getPayments: (params: Record<string, string> = {}) => {
    const qs = new URLSearchParams(params).toString();
    return apiFetch<{ data: any[]; pagination: any }>(`/payments?${qs}`);
  },
  recordPayment: (data: any) => apiFetch<any>('/payments', { method: 'POST', body: JSON.stringify(data) }),

  // Receipts
  getReceipts: (params: Record<string, string> = {}) => {
    const qs = new URLSearchParams(params).toString();
    return apiFetch<{ data: any[]; pagination: any }>(`/receipts?${qs}`);
  },
  getReceiptById: (id: string) => apiFetch<any>(`/receipts/${id}`),
  getReceiptPdfUrl: (id: string) => `/api/receipts/${id}/pdf`,

  // Reminders
  getPendingReminders: (params: Record<string, string> = {}) => {
    const qs = new URLSearchParams(params).toString();
    return apiFetch<any[]>(`/reminders/pending?${qs}`);
  },
  sendReminder: (data: any) => apiFetch<any>('/reminders/send', { method: 'POST', body: JSON.stringify(data) }),
  sendBulkReminders: (data: any) => apiFetch<any>('/reminders/bulk', { method: 'POST', body: JSON.stringify(data) }),
  getReminderHistory: () => apiFetch<any[]>('/reminders/history'),

  // AI Support Assistant
  askAI: (query: string) => apiFetch<any>('/ai/query', { method: 'POST', body: JSON.stringify({ query }) }),
  getTickets: () => apiFetch<any[]>('/ai/tickets'),

  // Email Notifications
  getEmailHistory: () => apiFetch<any[]>('/notifications/history'),
  testSendEmail: (toEmail?: string) => apiFetch<any>('/notifications/test-send', { method: 'POST', body: JSON.stringify({ toEmail }) }),

  // Student Enquiries & Helpdesk
  getEnquiries: (status?: string) => apiFetch<any[]>(`/enquiries${status ? `?status=${status}` : ''}`),
  createInboundEmailTicket: (data: { studentId: string; subject: string; message: string }) =>
    apiFetch<any>('/enquiries/inbound-email', { method: 'POST', body: JSON.stringify(data) }),
  replyEmailTicket: (data: {
    ticketId: string;
    officialAnswer: string;
    attachReceipt: boolean;
    receiptId?: string;
  }) => apiFetch<any>('/enquiries/reply-email', { method: 'POST', body: JSON.stringify(data) }),
  polishEnquiry: (data: { studentId: string; channel: string; rawQuery: string }) =>
    apiFetch<any>('/enquiries/polish', { method: 'POST', body: JSON.stringify(data) }),
  sendEnquiryResponse: (data: {
    studentId: string;
    channel: string;
    studentQuestion: string;
    polishedQuery: string;
    officialAnswer: string;
    attachReceipt: boolean;
    receiptId?: string;
  }) => apiFetch<any>('/enquiries/send', { method: 'POST', body: JSON.stringify(data) }),

  // Campus ERP Modules (ID Card, Certificates, Attendance, Notices, Public QR Verification)
  verifyPublicRecord: (kind: string, code: string) => apiFetch<any>(`/campus/verify/${kind}/${encodeURIComponent(code)}`),
  getDigitalIdCard: (studentId?: string) => apiFetch<any>(`/campus/id-card${studentId ? `?studentId=${studentId}` : ''}`),
  getCertificates: () => apiFetch<any[]>('/campus/certificates'),
  requestCertificate: (data: { type: 'BONAFIDE' | 'NO_DUES' | 'FEE_STRUCTURE'; purpose: string; studentId?: string }) =>
    apiFetch<any>('/campus/certificates', { method: 'POST', body: JSON.stringify(data) }),
  reviewCertificate: (id: string, data: { status: 'APPROVED' | 'REJECTED'; remarks?: string }) =>
    apiFetch<any>(`/campus/certificates/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  getAttendance: (courseId?: string) => apiFetch<any>(`/campus/attendance${courseId ? `?courseId=${courseId}` : ''}`),
  markAttendance: (data: {
    courseId: string;
    subjectCode: string;
    subjectName: string;
    date?: string;
    records: Array<{ studentId: string; status: 'PRESENT' | 'ABSENT' | 'LATE' }>;
  }) => apiFetch<any>('/campus/attendance/mark', { method: 'POST', body: JSON.stringify(data) }),
  getNotices: () => apiFetch<any[]>('/campus/notices'),
  createNotice: (data: {
    title: string;
    content: string;
    category: string;
    priority: string;
    targetCourse: string;
    pinned: boolean;
    sendEmailBlast?: boolean;
  }) => apiFetch<any>('/campus/notices', { method: 'POST', body: JSON.stringify(data) }),
  deleteNotice: (id: string) => apiFetch<any>(`/campus/notices/${id}`, { method: 'DELETE' }),
};
