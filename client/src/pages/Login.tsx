import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import {
  GraduationCap,
  Shield,
  ArrowRight,
  Lock,
  Sparkles,
  Mail,
  CheckCircle2,
  UserPlus,
  BookOpen,
  Phone,
  User,
  AlertCircle,
} from 'lucide-react';

export const Login: React.FC = () => {
  const location = useLocation();
  const [activeTab, setActiveTab] = useState<'login' | 'register'>('login');

  // Login form state
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginFieldErrors, setLoginFieldErrors] = useState<{ identifier?: string; password?: string }>({});

  // Register form state
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regCourseId, setRegCourseId] = useState('');
  const [regRollNumber, setRegRollNumber] = useState('');
  const [courses, setCourses] = useState<any[]>([]);
  const [regLoading, setRegLoading] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);
  const [regSuccess, setRegSuccess] = useState<string | null>(null);
  const [regFieldErrors, setRegFieldErrors] = useState<{
    name?: string;
    email?: string;
    phone?: string;
    courseId?: string;
    password?: string;
  }>({});

  const { login } = useAuth();
  const navigate = useNavigate();

  // Load public courses for registration
  useEffect(() => {
    api.getPublicCourses()
      .then((data) => {
        setCourses(data);
        if (data.length > 0 && !regCourseId) {
          setRegCourseId(data[0].id);
        }
      })
      .catch(() => {});
  }, []);

  // Handle Login
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);

    const cleanId = identifier.trim();
    const errs: { identifier?: string; password?: string } = {};
    if (!cleanId) {
      errs.identifier = 'Please enter a valid email, roll number, or phone';
    } else if (cleanId.includes('@') && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanId)) {
      errs.identifier = 'Please enter a valid email address';
    }
    if (!password) {
      errs.password = 'Password is required';
    } else if (password.length < 6) {
      errs.password = 'Password must be at least 6 characters';
    }

    if (Object.keys(errs).length > 0) {
      setLoginFieldErrors(errs);
      return;
    }
    setLoginFieldErrors({});
    setLoginLoading(true);

    try {
      const res = await api.login({ identifier: cleanId, password });
      login(res.token, res.user);

      if (res.user.role === 'PRINCIPAL' || res.user.role === 'ADMIN' || res.user.role === 'STAFF') {
        navigate('/admin/dashboard');
      } else {
        navigate('/student/dashboard');
      }
    } catch (err: any) {
      setLoginError(err.message || 'Login failed. Please verify your email / roll number and password.');
    } finally {
      setLoginLoading(false);
    }
  };

  // Handle Register
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError(null);

    const errs: { name?: string; email?: string; phone?: string; courseId?: string; password?: string } = {};
    if (!regName.trim() || regName.trim().length < 2) {
      errs.name = 'Full name is required (min 2 characters)';
    }
    if (!regEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(regEmail.trim())) {
      errs.email = 'Please enter a valid email address';
    }
    if (regPhone.trim() && !/^[0-9+\-\s]{10,15}$/.test(regPhone.trim())) {
      errs.phone = 'Enter a valid 10-digit phone number';
    }
    if (!regCourseId) {
      errs.courseId = 'Please select a course';
    }
    if (!regPassword) {
      errs.password = 'Password is required';
    } else if (regPassword.length < 6) {
      errs.password = 'Password must be at least 6 characters';
    }

    if (Object.keys(errs).length > 0) {
      setRegFieldErrors(errs);
      return;
    }
    setRegFieldErrors({});
    setRegLoading(true);

    try {
      const nameParts = regName.trim().split(' ');
      const firstName = nameParts[0] || 'Student';
      const lastName = nameParts.slice(1).join(' ') || '';

      const payload = {
        firstName,
        lastName,
        email: regEmail.trim().toLowerCase(),
        phone: regPhone.trim() || '9876543210',
        password: regPassword,
        courseId: regCourseId,
        rollNumber: regRollNumber.trim().toUpperCase() || undefined,
        currentSemester: 1,
        academicYear: '2024-2028',
      };

      const res = await api.register(payload);
      setRegSuccess(`Account created for ${res.user.name}! Logging you in...`);
      login(res.token, res.user);

      setTimeout(() => {
        navigate('/student/dashboard');
      }, 1200);
    } catch (err: any) {
      setRegError(err.message || 'Registration failed. Please check the details and try again.');
    } finally {
      setRegLoading(false);
    }
  };

  const setDemoAccount = (id: string, pass: string) => {
    setActiveTab('login');
    setIdentifier(id);
    setPassword(pass);
    setLoginError(null);
    setLoginFieldErrors({});
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-violet-50 flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex justify-center">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 flex items-center justify-center text-white shadow-lg shadow-indigo-500/25">
            <GraduationCap className="w-7 h-7" />
          </div>
        </div>
        <h2 className="mt-4 text-center text-2xl font-black text-slate-900 tracking-tight">
          CampusPay Academic ERP
        </h2>
        <p className="mt-1 text-center text-xs text-slate-500 font-medium">
          Official College Fee Management &amp; Student Portal System
        </p>
      </div>

      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-7 px-6 shadow-xl shadow-indigo-950/5 rounded-3xl sm:px-9 border border-indigo-100">
          {/* Navigation Tabs: Sign In / Register */}
          <div className="flex border-b border-slate-200 mb-6">
            <button
              type="button"
              onClick={() => {
                setActiveTab('login');
                setLoginError(null);
              }}
              className={`flex-1 pb-3 text-xs font-bold transition-colors flex items-center justify-center gap-1.5 ${
                activeTab === 'login'
                  ? 'border-b-2 border-indigo-600 text-indigo-700'
                  : 'text-slate-400 hover:text-slate-700'
              }`}
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Student / Staff Login</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('register');
                setRegError(null);
              }}
              className={`flex-1 pb-3 text-xs font-bold transition-colors flex items-center justify-center gap-1.5 ${
                activeTab === 'register'
                  ? 'border-b-2 border-indigo-600 text-indigo-700'
                  : 'text-slate-400 hover:text-slate-700'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>New Student Register</span>
            </button>
          </div>

          {/* ══════════ TAB 1: LOGIN FORM ══════════ */}
          {activeTab === 'login' && (
            <form noValidate className="space-y-4" onSubmit={handleLoginSubmit}>
              {loginError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{loginError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Email, Roll Number, or Phone *
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Mail className="h-4 w-4" />
                  </div>
                  <input
                    type="text"
                    value={identifier}
                    onChange={(e) => {
                      setIdentifier(e.target.value);
                      if (loginFieldErrors.identifier) setLoginFieldErrors((prev) => ({ ...prev, identifier: undefined }));
                    }}
                    placeholder="e.g. name@campuspay.edu or BCA2024001"
                    className={`block w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white transition-colors ${
                      loginFieldErrors.identifier
                        ? 'border-rose-500 ring-1 ring-rose-500/40 focus:ring-2 focus:ring-rose-500'
                        : 'border-slate-300 focus:ring-2 focus:ring-slate-900'
                    }`}
                  />
                </div>
                {loginFieldErrors.identifier && (
                  <p className="mt-1 text-[11px] font-medium text-rose-600">{loginFieldErrors.identifier}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Password *
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Lock className="h-4 w-4" />
                  </div>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (loginFieldErrors.password) setLoginFieldErrors((prev) => ({ ...prev, password: undefined }));
                    }}
                    placeholder="Enter your password"
                    className={`block w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white transition-colors ${
                      loginFieldErrors.password
                        ? 'border-rose-500 ring-1 ring-rose-500/40 focus:ring-2 focus:ring-rose-500'
                        : 'border-slate-300 focus:ring-2 focus:ring-slate-900'
                    }`}
                  />
                </div>
                {loginFieldErrors.password && (
                  <p className="mt-1 text-[11px] font-medium text-rose-600">{loginFieldErrors.password}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={loginLoading}
                className="w-full flex justify-center items-center gap-2 py-2.5 px-4 border border-transparent rounded-xl shadow-md shadow-indigo-500/20 text-xs font-bold text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-600 disabled:opacity-50 transition-all cursor-pointer"
              >
                {loginLoading ? (
                  <span>Authenticating...</span>
                ) : (
                  <>
                    <span>Sign In to Student Portal</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>

              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={() => setActiveTab('register')}
                  className="text-xs text-slate-500 hover:text-slate-900 font-semibold transition-colors"
                >
                  Don't have an account? <span className="underline font-bold text-slate-900">Register as a New Student</span>
                </button>
              </div>
            </form>
          )}

          {/* ══════════ TAB 2: REGISTER FORM ══════════ */}
          {activeTab === 'register' && (
            <form noValidate className="space-y-3.5" onSubmit={handleRegisterSubmit}>
              {regError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{regError}</span>
                </div>
              )}

              {regSuccess && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center gap-2 font-medium">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                  <span>{regSuccess}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Full Name *</label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={regName}
                    onChange={(e) => {
                      setRegName(e.target.value);
                      if (regFieldErrors.name) setRegFieldErrors((p) => ({ ...p, name: undefined }));
                    }}
                    placeholder="e.g. Rahul Sharma"
                    className={`block w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white transition-colors ${
                      regFieldErrors.name ? 'border-rose-500 ring-1 ring-rose-500/40' : 'border-slate-300 focus:ring-2 focus:ring-slate-900'
                    }`}
                  />
                </div>
                {regFieldErrors.name && <p className="mt-1 text-[11px] font-medium text-rose-600">{regFieldErrors.name}</p>}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Email Address (Login ID) *</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                  <input
                    type="email"
                    value={regEmail}
                    onChange={(e) => {
                      setRegEmail(e.target.value);
                      if (regFieldErrors.email) setRegFieldErrors((p) => ({ ...p, email: undefined }));
                    }}
                    placeholder="e.g. rahul.sharma@gmail.com"
                    className={`block w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white transition-colors ${
                      regFieldErrors.email ? 'border-rose-500 ring-1 ring-rose-500/40' : 'border-slate-300 focus:ring-2 focus:ring-slate-900'
                    }`}
                  />
                </div>
                {regFieldErrors.email && <p className="mt-1 text-[11px] font-medium text-rose-600">{regFieldErrors.email}</p>}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Select Course / Program *</label>
                <div className="relative">
                  <BookOpen className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                  <select
                    required
                    value={regCourseId}
                    onChange={(e) => setRegCourseId(e.target.value)}
                    className="block w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:bg-white transition-colors"
                  >
                    {courses.length === 0 && <option value="">Loading courses...</option>}
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.code} – {c.name} ({c.totalSemesters} Semesters)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Phone Number</label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                    <input
                      type="tel"
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                      placeholder="9876543210"
                      className="block w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:bg-white transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Roll Number <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <input
                    type="text"
                    value={regRollNumber}
                    onChange={(e) => setRegRollNumber(e.target.value.toUpperCase())}
                    placeholder="e.g. BCA202501"
                    className="block w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:bg-white uppercase transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Create Password *</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                  <input
                    type="password"
                    value={regPassword}
                    onChange={(e) => {
                      setRegPassword(e.target.value);
                      if (regFieldErrors.password) setRegFieldErrors((p) => ({ ...p, password: undefined }));
                    }}
                    placeholder="Min. 6 characters"
                    className={`block w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white transition-colors ${
                      regFieldErrors.password ? 'border-rose-500 ring-1 ring-rose-500/40' : 'border-slate-300 focus:ring-2 focus:ring-slate-900'
                    }`}
                  />
                </div>
                {regFieldErrors.password && <p className="mt-1 text-[11px] font-medium text-rose-600">{regFieldErrors.password}</p>}
              </div>

              <button
                type="submit"
                disabled={regLoading}
                className="w-full flex justify-center items-center gap-2 py-2.5 px-4 border border-transparent rounded-xl shadow-md shadow-indigo-500/20 text-xs font-bold text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-600 disabled:opacity-50 transition-all cursor-pointer mt-2"
              >
                {regLoading ? (
                  <span>Creating Account...</span>
                ) : (
                  <>
                    <span>Create Student Account & Sign In</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>

              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={() => setActiveTab('login')}
                  className="text-xs text-slate-500 hover:text-slate-900 font-semibold transition-colors"
                >
                  Already have an account? <span className="underline font-bold text-slate-900">Sign in here</span>
                </button>
              </div>
            </form>
          )}

          {/* Quick Demo Logins Box in White & Slate-Gray */}
          <div className="mt-6 pt-5 border-t border-slate-200">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-2">
              <Sparkles className="w-3.5 h-3.5 text-slate-900" />
              <span>1-Click Quick Demo Accounts:</span>
            </div>

            <div className="space-y-2 text-xs">
              <button
                type="button"
                onClick={() => setDemoAccount('rudrahalpati@gmail.com', 'rudra123')}
                className="w-full text-left p-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 flex items-center justify-between transition-colors cursor-pointer"
              >
                <div>
                  <p className="font-bold text-slate-900">Principal / Super Admin</p>
                  <p className="text-[11px] text-slate-500">rudrahalpati@gmail.com / rudra123</p>
                </div>
                <Shield className="w-4 h-4 text-slate-700" />
              </button>

              <button
                type="button"
                onClick={() => setDemoAccount('staff.bca@campuspay.edu', 'Staff@123')}
                className="w-full text-left p-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 flex items-center justify-between transition-colors cursor-pointer"
              >
                <div>
                  <p className="font-bold text-slate-900">Course Staff (BCA Coordinator)</p>
                  <p className="text-[11px] text-slate-500">staff.bca@campuspay.edu / Staff@123</p>
                </div>
                <span className="text-[10px] bg-slate-200 text-slate-800 px-1.5 py-0.5 rounded font-semibold">
                  BCA Only
                </span>
              </button>

              <button
                type="button"
                onClick={() => setDemoAccount('aarav.sharma@campuspay.edu', 'Student@123')}
                className="w-full text-left p-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 flex items-center justify-between transition-colors cursor-pointer"
              >
                <div>
                  <p className="font-bold text-slate-900">Demo Student: Aarav Sharma (BCA)</p>
                  <p className="text-[11px] text-slate-500">aarav.sharma@campuspay.edu / Student@123</p>
                </div>
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
