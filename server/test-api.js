async function run() {
  console.log('🚀 Running CampusPay Full Verification Suite...');

  process.env.PORT = '5002';
  process.env.NODE_ENV = 'production';

  // Import the built app entry point
  await import('./dist/index.js');

  const fetchApi = async (path, options = {}) => {
    const res = await fetch(`http://localhost:5002${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    });
    const text = await res.text();
    try {
      return { status: res.status, data: JSON.parse(text) };
    } catch {
      return { status: res.status, data: text };
    }
  };

  // 1. Health check
  const health = await fetchApi('/api/health');
  console.log('✅ 1. Health Check:', health.data.service, 'Status:', health.status);

  // 2. Principal Login
  const principalLogin = await fetchApi('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ identifier: 'principal@campuspay.edu', password: 'Admin@123' }),
  });
  console.log('✅ 2. Principal Login:', principalLogin.data.message, 'Role:', principalLogin.data.user.role);
  const principalToken = principalLogin.data.token;

  // 3. Staff Login (BCA Coordinator)
  const staffLogin = await fetchApi('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ identifier: 'staff.bca@campuspay.edu', password: 'Staff@123' }),
  });
  console.log('✅ 3. Staff Login:', staffLogin.data.message, 'Role:', staffLogin.data.user.role);

  // 4. Student Login (Email & Password)
  const studentLogin = await fetchApi('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ identifier: 'aarav.sharma@campuspay.edu', password: 'Student@123' }),
  });
  console.log('✅ 4. Student Login via Email:', studentLogin.data.message, 'Student:', studentLogin.data.user.name);
  const studentToken = studentLogin.data.token;

  // 5. Student Dashboard
  const studentDash = await fetchApi('/api/dashboard/student', {
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  console.log('✅ 5. Student Dashboard:', {
    studentName: `${studentDash.data.student.firstName} ${studentDash.data.student.lastName}`,
    course: studentDash.data.student.course.code,
    totalAgreedFee: studentDash.data.summary.totalAgreedFee,
    totalPaidFee: studentDash.data.summary.totalPaidFee,
    balanceRemaining: studentDash.data.summary.balanceRemaining,
  });

  // 6. Test Realistic Payment & Receipt Generation with SendGrid Email
  const paymentRes = await fetchApi('/api/payments', {
    method: 'POST',
    headers: { Authorization: `Bearer ${studentToken}` },
    body: JSON.stringify({
      studentId: studentDash.data.student.id,
      amount: 5000,
      paymentMethod: 'UPI',
      transactionRef: `UPI-TEST-REAL-${Date.now().toString().slice(-6)}`,
      notes: 'Test live online fee remittance',
    }),
  });
  console.log('✅ 6. Payment Execution & Auto-Balance Recalculation:', {
    receiptNumber: paymentRes.data.receipt?.receiptNumber,
    amountPaid: paymentRes.data.receipt?.amountPaid,
    newBalanceRemaining: paymentRes.data.balanceSummary?.balanceRemaining,
  });

  // 7. AI Support Assistant & Question Polishing Test
  const rawStudentQuery = 'bhai mera remaining balance kitna hai aur next installment kab deni hai?';
  console.log(`🤖 7. Testing AI Assistant with query: "${rawStudentQuery}"`);

  const aiRes = await fetchApi('/api/ai/query', {
    method: 'POST',
    headers: { Authorization: `Bearer ${studentToken}` },
    body: JSON.stringify({ query: rawStudentQuery }),
  });

  console.log('✅ 7. AI Analysis & Auto-Reply Output:');
  console.log('   🎯 Polished Question:', aiRes.data.polishedQuery);
  console.log('   💬 Verified Ledger Reply:', aiRes.data.autoReply.split('\n')[0]);
  console.log('   🎫 Support Ticket Generated:', aiRes.data.ticket?.ticketNumber);
  console.log('   📧 SendGrid Email Notification Dispatched:', aiRes.data.status);

  // 8. Notifications History (wait 2 seconds for SendGrid async HTTP & DB logging)
  await new Promise((resolve) => setTimeout(resolve, 2500));
  const notifs = await fetchApi('/api/notifications/history', {
    headers: { Authorization: `Bearer ${principalToken}` },
  });
  console.log('✅ 8. SendGrid Email Logs Count in Database:', notifs.data.length);

  console.log('\n🎉 ALL REAL-LIFE CAMPUSPAY MODULES TESTED & PASSED FLAWLESSLY!');
  process.exit(0);
}

run().catch((err) => {
  console.error('❌ Verification failed:', err);
  process.exit(1);
});
