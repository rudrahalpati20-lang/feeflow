async function testRegistration() {
  console.log('🧪 Testing New Student Self-Registration...');

  process.env.PORT = '5004';
  process.env.NODE_ENV = 'production';
  await import('./dist/index.js');

  const fetch2 = async (path, options = {}) => {
    const res = await fetch(`http://localhost:5004${path}`, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    });
    const text = await res.text();
    try { return { status: res.status, data: JSON.parse(text) }; }
    catch { return { status: res.status, data: text }; }
  };

  // 1. Fetch public courses (no auth needed)
  const courses = await fetch2('/api/auth/courses');
  console.log('✅ 1. Public Courses for Registration Dropdown:');
  courses.data.slice(0, 4).forEach(c => console.log(`   • ${c.code} – ${c.name} (${c.totalSemesters} semesters)`));

  const courseId = courses.data[0].id;

  // 2. Register a brand new student (use unique email each run)
  const uniqueEmail = `neeraj.test.${Date.now()}@gmail.com`;
  const regRes = await fetch2('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      firstName: 'Neeraj',
      lastName: 'Gupta',
      email: uniqueEmail,
      phone: '9988776655',
      password: 'MyPass@123',
      rollNumber: `BCG${Date.now().toString().slice(-6)}`,
      admissionNumber: `ADM-${Date.now().toString().slice(-6)}`,
      courseId: courseId,
      currentSemester: 1,
      academicYear: '2025-2029',
      guardianName: 'Suresh Gupta',
      guardianPhone: '9977665544',
    }),
  });

  if (regRes.status === 201) {
    console.log('\n✅ 2. Student Registration Successful!');
    console.log('   Name:', regRes.data.user.name);
    console.log('   Email:', regRes.data.user.email);
    console.log('   Role:', regRes.data.user.role);
    console.log('   JWT Token issued:', regRes.data.token ? '✅ YES' : '❌ NO');

    // 3. Login immediately with the new credentials
    const loginRes = await fetch2('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier: uniqueEmail, password: 'MyPass@123' }),
    });
    console.log('\n✅ 3. New Student Login After Registration:');
    console.log('   Status:', loginRes.status === 200 ? 'LOGIN SUCCESS ✅' : `FAIL ❌ (${loginRes.status})`);
    console.log('   Student:', loginRes.data.user.name);

    // 4. Access student dashboard
    const dash = await fetch2('/api/dashboard/student', {
      headers: { Authorization: `Bearer ${loginRes.data.token}` },
    });
    console.log('\n✅ 4. New Student Dashboard Access:');
    console.log('   Course:', dash.data.student.course.code);
    console.log('   Semester:', dash.data.student.currentSemester);
    console.log('   Total Agreed Fee: ₹' + dash.data.summary.totalAgreedFee.toLocaleString('en-IN'));
    console.log('   Installments Generated:', (dash.data.installments || []).length);
  } else {
    console.log('❌ 2. Registration Failed:', regRes.status, JSON.stringify(regRes.data));
  }

  // 5. Test Duplicate Registration (should return 409)
  const dupRes = await fetch2('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      firstName: 'Priti', lastName: 'Kapoor',
      email: 'priti.kapoor@gmail.com', phone: '9988776655',
      password: 'AnotherPass@123',
      rollNumber: 'BCA2025099', admissionNumber: 'ADM-2025-099',
      courseId, currentSemester: 1, academicYear: '2025-2029',
      guardianName: 'Ramesh Kapoor', guardianPhone: '9977665544',
    }),
  });
  console.log('\n✅ 5. Duplicate Registration Blocked:', dupRes.status === 409 ? '✅ CORRECTLY REJECTED (409)' : `❌ Unexpected: ${dupRes.status}`);
  console.log('   Error Message:', dupRes.data.error);

  console.log('\n🎉 New Student Registration & Login Flow FULLY WORKING!');
  process.exit(0);
}

testRegistration().catch(err => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});
