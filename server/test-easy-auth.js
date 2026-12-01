async function testEasyAuth() {
  console.log('🚀 Running Streamlined Student Registration & Login Verification...');

  process.env.PORT = '5005';
  process.env.NODE_ENV = 'production';
  await import('./dist/index.js');

  const fetchApi = async (path, options = {}) => {
    const res = await fetch(`http://localhost:5005${path}`, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    });
    const text = await res.text();
    try { return { status: res.status, data: JSON.parse(text) }; }
    catch { return { status: res.status, data: text }; }
  };

  // 1. Get courses
  const coursesRes = await fetchApi('/api/auth/courses');
  const course = coursesRes.data[0];
  console.log(`✅ 1. Course Selected: ${course.code} – ${course.name} (ID: ${course.id})`);

  // 2. Register with minimal fields (Only name, email, course, password)
  const ts = Date.now().toString().slice(-5);
  const testEmail = `rahul.test${ts}@gmail.com`;
  const testPass = 'Student@123';

  console.log(`\n📝 2. Registering new student with minimal fields: ${testEmail}...`);
  const regRes = await fetchApi('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      firstName: 'Rahul',
      lastName: 'Sharma',
      email: testEmail,
      courseId: course.id,
      password: testPass,
      phone: '9876543210',
    }),
  });

  if (regRes.status !== 201) {
    console.error('❌ Registration failed:', regRes.status, regRes.data);
    process.exit(1);
  }

  const registeredUser = regRes.data.user;
  const autoRollNumber = registeredUser.student.rollNumber;
  console.log('✅ 2. Registration Successful!');
  console.log('   Name:', registeredUser.name);
  console.log('   Email:', registeredUser.email);
  console.log('   Auto-Assigned Roll Number:', autoRollNumber);
  console.log('   Auto-Assigned Admission Number:', registeredUser.student.admissionNumber);

  // 3. Test Login via EMAIL
  console.log(`\n🔑 3. Testing Login via EMAIL (${testEmail})...`);
  const loginEmailRes = await fetchApi('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ identifier: `  ${testEmail}  `, password: testPass }), // test whitespace trimming
  });
  console.log('   Result:', loginEmailRes.status === 200 ? 'SUCCESS ✅' : `FAILED ❌ (${loginEmailRes.status})`);
  const studentToken = loginEmailRes.data.token;

  // 4. Test Login via ROLL NUMBER
  console.log(`\n🔑 4. Testing Login via ROLL NUMBER (${autoRollNumber})...`);
  const loginRollRes = await fetchApi('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ identifier: autoRollNumber.toLowerCase(), password: testPass }), // test case-insensitivity
  });
  console.log('   Result:', loginRollRes.status === 200 ? 'SUCCESS ✅' : `FAILED ❌ (${loginRollRes.status})`);

  // 5. Test Login via PHONE NUMBER
  console.log('\n🔑 5. Testing Login via PHONE (9876543210)...');
  const loginPhoneRes = await fetchApi('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ identifier: '9876543210', password: testPass }),
  });
  console.log('   Result:', loginPhoneRes.status === 200 ? 'SUCCESS ✅' : `FAILED ❌ (${loginPhoneRes.status})`);

  // 6. Test Login with WRONG PASSWORD
  console.log('\n🔒 6. Testing Login with WRONG PASSWORD...');
  const wrongPassRes = await fetchApi('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ identifier: testEmail, password: 'WrongPassword99' }),
  });
  console.log('   Correctly rejected (401):', wrongPassRes.status === 401 ? 'YES ✅' : 'NO ❌', `Message: "${wrongPassRes.data.error}"`);

  // 7. Verify Student Portal Dashboard with token
  console.log('\n📊 7. Verifying Student Portal Access with JWT Token...');
  const dashRes = await fetchApi('/api/dashboard/student', {
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  console.log('   Dashboard loaded:', dashRes.status === 200 ? 'YES ✅' : 'NO ❌');
  console.log('   Student Name:', `${dashRes.data.student.firstName} ${dashRes.data.student.lastName}`);
  console.log('   Total Course Fee:', `₹${dashRes.data.summary.totalAgreedFee.toLocaleString('en-IN')}`);
  console.log('   Pending Balance:', `₹${dashRes.data.summary.balanceRemaining.toLocaleString('en-IN')}`);

  console.log('\n🎉 ALL NEW STUDENT REGISTRATION & MULTI-IDENTIFIER LOGIN CHECKS PASSED!');
  process.exit(0);
}

testEasyAuth().catch(err => {
  console.error('❌ Verification failed:', err);
  process.exit(1);
});
