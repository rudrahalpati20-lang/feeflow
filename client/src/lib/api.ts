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
  bulkImportStudents: (rows: any[]) => apiFetch<any>('/students/bulk-import', { method: 'POST', body: JSON.stringify({ rows }) }),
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

  // Non-Email AI Finance & Fee Pro Features
  verifyReceiptPublic: (receiptNumber: string) =>
    apiFetch<any>(`/finance-ai/verify-receipt/${encodeURIComponent(receiptNumber)}`),
  getFinanceRiskInsights: () => apiFetch<any>('/finance-ai/risk-insights'),
  askCfoCopilot: (question: string) =>
    apiFetch<any>('/finance-ai/cfo-copilot', { method: 'POST', body: JSON.stringify({ question }) }),
  getEmiRequests: () => apiFetch<any[]>('/finance-ai/emi-requests'),
  createEmiRequest: (data: { reason: string; requestedParts: number }) =>
    apiFetch<any>('/finance-ai/emi-requests', { method: 'POST', body: JSON.stringify(data) }),
  reviewEmiRequest: (id: string, status: 'APPROVED' | 'REJECTED') =>
    apiFetch<any>(`/finance-ai/emi-requests/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  applyConcession: (data: { studentId: string; amount: number; note: string }) =>
    apiFetch<any>('/finance-ai/concession', { method: 'POST', body: JSON.stringify(data) }),
  getAuditCsvUrl: () => '/api/finance-ai/export-csv',
  applyLateFines: (data?: { perDayFine?: number; maxCap?: number }) =>
    apiFetch<any>('/finance-ai/apply-late-fines', { method: 'POST', body: JSON.stringify(data || {}) }),
  waiveLateFine: (installmentId: string, reason: string) =>
    apiFetch<any>('/finance-ai/waive-late-fine', { method: 'POST', body: JSON.stringify({ installmentId, reason }) }),
  verifyNoDuesPublic: (rollNumber: string) =>
    apiFetch<any>(`/finance-ai/verify-no-dues/${encodeURIComponent(rollNumber)}`),
  getParentPayLink: (studentId?: string) =>
    apiFetch<{ token: string; path: string }>('/finance-ai/parent-pay-link', {
      method: 'POST',
      body: JSON.stringify(studentId ? { studentId } : {}),
    }),
  getParentPayInfo: (token: string) =>
    apiFetch<any>(`/finance-ai/parent-pay/${encodeURIComponent(token)}`),
  submitParentPayCheckout: (
    token: string,
    data: { amount: number; paymentMethod: string; transactionRef?: string; installmentId?: string; paymentPlan?: string }
  ) =>
    apiFetch<any>(`/finance-ai/parent-pay/${encodeURIComponent(token)}/checkout`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  createQrSession: (data: { studentId: string; installmentId?: string; suggestedAmount: number }) =>
    apiFetch<{ session: any; lanIp: string; publicOrigin?: string }>('/finance-ai/qr-session', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  getQrSession: (token: string) =>
    apiFetch<any>(`/finance-ai/qr-session/${encodeURIComponent(token)}`),
  markQrSessionScanned: (token: string) =>
    apiFetch<any>(`/finance-ai/qr-session/${encodeURIComponent(token)}/scanned`, {
      method: 'POST',
    }),
  confirmQrSessionPayment: (token: string, data: { amount: number; appName: string }) =>
    apiFetch<any>(`/finance-ai/qr-session/${encodeURIComponent(token)}/confirm`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
};
