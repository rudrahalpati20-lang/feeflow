# CampusPay – REST API Specification & Endpoint Contracts
## Complete API Surface for Principal, Course Staff, and Student Portals

All API endpoints reside under the `/api` root. Every request (except public authentication) requires an HTTP Authorization header:
```http
Authorization: Bearer <JWT_ACCESS_TOKEN>
```

---

## 1. Authentication & Session Endpoints (`/api/auth`)

| Method | Endpoint | Allowed Roles | Description | Request Body | Response (200/201) |
|---|---|---|---|---|---|
| `POST` | `/api/auth/login` | Public | Authenticates Principal, Staff, or Student | `{ identifier, password }` | `{ token, refreshToken, user: { id, email, role, fullName, student?, staff? } }` |
| `POST` | `/api/auth/refresh` | Public | Exchanges refresh token for new access token | `{ refreshToken }` | `{ token }` |
| `GET` | `/api/auth/me` | Authenticated | Fetches current user session profile & permissions | None | `{ user }` |
| `POST` | `/api/auth/logout` | Authenticated | Invalidates active user session | None | `{ message: "Logged out" }` |

---

## 2. Principal / Super Admin Endpoints (`/api/principal`)

| Method | Endpoint | Description | Query / Body Params |
|---|---|---|---|
| `GET` | `/api/principal/analytics` | College-wide executive dashboard metrics (Total revenue, pending, overdue, course breakdown, monthly trends) | `?academicYearId=&dateRange=` |
| `GET` | `/api/principal/staff` | List all staff members with their assigned courses | `?department=&search=&page=&limit=` |
| `POST` | `/api/principal/staff` | Create new staff account & provision credentials | `{ fullName, email, password, employeeId, department, designation, phone, assignedCourseIds: [] }` |
| `PUT` | `/api/principal/staff/:id` | Update staff details & course assignments | `{ fullName, department, designation, phone, assignedCourseIds: [] }` |
| `DELETE` | `/api/principal/staff/:id` | Deactivate staff account | None |
| `GET` | `/api/principal/audit-logs` | Retrieve immutable system activity & financial mutation logs | `?action=&entityType=&page=&limit=` |
| `POST` | `/api/principal/scholarships` | Grant student scholarship/discount | `{ studentId, title, discountAmount, notes }` |

---

## 3. Course Management Endpoints (`/api/courses`)

| Method | Endpoint | Allowed Roles | Description |
|---|---|---|---|
| `GET` | `/api/courses` | Authenticated | Lists degree programs (Principal sees all; Staff sees assigned only; Student sees their own) |
| `POST` | `/api/courses` | `PRINCIPAL` | Create a new academic degree course |
| `GET` | `/api/courses/:id` | `PRINCIPAL`, `STAFF` (Scoped) | Get single course details with semester list |
| `PUT` | `/api/courses/:id` | `PRINCIPAL` | Update course details |
| `DELETE` | `/api/courses/:id` | `PRINCIPAL` | Delete course (only if 0 active enrollments) |

---

## 4. Fee Structures & Components (`/api/fee-structures`)

| Method | Endpoint | Allowed Roles | Description |
|---|---|---|---|
| `GET` | `/api/fee-structures` | Authenticated | List semester-wise fee structures (filtered by course) |
| `POST` | `/api/fee-structures` | `PRINCIPAL` | Define semester fee structure with itemized components (Tuition, Lab, Exam, Library, etc.) |
| `PUT` | `/api/fee-structures/:id` | `PRINCIPAL` | Modify upcoming fee structure |
| `GET` | `/api/fee-structures/:id` | Authenticated | View itemized fee component breakdown |

---

## 5. Student Management Endpoints (`/api/students`)

| Method | Endpoint | Allowed Roles | Description |
|---|---|---|---|
| `GET` | `/api/students` | `PRINCIPAL`, `STAFF` (Scoped) | Query student directory with multi-term search, course filter, fee status filter, pagination |
| `POST` | `/api/students` | `PRINCIPAL` | Enroll student, auto-bind fee plan, auto-provision student portal user |
| `GET` | `/api/students/:id` | `PRINCIPAL`, `STAFF` (Scoped), `STUDENT` (Self) | Full student profile, semester ledger, installments, payments, receipts |
| `PUT` | `/api/students/:id` | `PRINCIPAL` | Update student profile information |
| `DELETE` | `/api/students/:id` | `PRINCIPAL` | Deactivate or archive student |
| `POST` | `/api/students/import-csv` | `PRINCIPAL` | Bulk upload student enrollment CSV |
| `GET` | `/api/students/export-csv` | `PRINCIPAL`, `STAFF` (Scoped) | Export student directory with fee collection summaries |

---

## 6. Payment Processing & Gateways (`/api/payments`)

| Method | Endpoint | Allowed Roles | Description |
|---|---|---|---|
| `POST` | `/api/payments/create-order` | `STUDENT`, `PRINCIPAL` | Creates verified Razorpay Gateway Order for student fees |
| `POST` | `/api/payments/verify` | `STUDENT`, `PRINCIPAL` | Verifies cryptographic HMAC-SHA256 signature, records payment, updates ledger, generates receipt |
| `POST` | `/api/payments/webhook` | Public (Signed by Gateway) | Asynchronous webhook listener confirming gateway payments |
| `POST` | `/api/payments/offline` | `PRINCIPAL`, `STAFF` (Scoped) | Records Cash Counter or Bank NEFT manual collection |
| `GET` | `/api/payments` | Authenticated | Search & filter payment transaction register |
| `GET` | `/api/payments/:id` | Authenticated | Get detailed transaction audit record |

---

## 7. Receipt Engine (`/api/receipts`)

| Method | Endpoint | Allowed Roles | Description |
|---|---|---|---|
| `GET` | `/api/receipts` | Authenticated | Archive of generated receipts (Scoped by role) |
| `GET` | `/api/receipts/:id` | Authenticated | JSON representation of official receipt |
| `GET` | `/api/receipts/:id/pdf` | Authenticated | Streams official vector PDF document (`PDFKit`) |

---

## 8. SendGrid Email Notifications (`/api/notifications`)

| Method | Endpoint | Allowed Roles | Description |
|---|---|---|---|
| `POST` | `/api/notifications/remind-student` | `PRINCIPAL`, `STAFF` (Scoped) | Sends single fee reminder email via SendGrid |
| `POST` | `/api/notifications/remind-bulk-overdue` | `PRINCIPAL` | Sends automated overdue warning emails to all overdue students |
| `GET` | `/api/notifications/history` | `PRINCIPAL`, `STAFF` (Scoped) | Log of dispatched SendGrid emails with delivery status |

---

## 9. AI Fee Support & Escalation (`/api/ai`)

| Method | Endpoint | Allowed Roles | Description |
|---|---|---|---|
| `POST` | `/api/ai/query` | `STUDENT` | Submits natural language query; answers using verified ledger records |
| `POST` | `/api/ai/create-ticket` | `STUDENT` | Automatically files categorized support ticket and drafts college email |
| `GET` | `/api/ai/tickets` | Authenticated | List support tickets (Students view own; Staff/Principal manage all) |
| `PUT` | `/api/ai/tickets/:id` | `PRINCIPAL`, `STAFF` | Update ticket status (`RESOLVED`, `CLOSED`) and attach resolution note |
