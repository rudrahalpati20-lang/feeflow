import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import {
  IdCard,
  Award,
  QrCode,
  Printer,
  CheckCircle2,
  Clock,
  XCircle,
  ShieldCheck,
  RotateCw,
  FileText,
  X,
  ArrowLeft,
  AlertCircle,
} from 'lucide-react';

export const StudentCampusCard: React.FC = () => {
  const queryClient = useQueryClient();
  const [flipped, setFlipped] = useState(false);
  const [certType, setCertType] = useState<'BONAFIDE' | 'NO_DUES' | 'FEE_STRUCTURE'>('BONAFIDE');
  const [purpose, setPurpose] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [previewCert, setPreviewCert] = useState<any | null>(null);

  const { data: cardData, isLoading: cardLoading } = useQuery({
    queryKey: ['studentIdCard'],
    queryFn: () => api.getDigitalIdCard(),
  });

  const { data: certificates = [], isLoading: certsLoading } = useQuery({
    queryKey: ['studentCertificates'],
    queryFn: () => api.getCertificates(),
  });

  const requestMutation = useMutation({
    mutationFn: (payload: { type: 'BONAFIDE' | 'NO_DUES' | 'FEE_STRUCTURE'; purpose: string }) =>
      api.requestCertificate(payload),
    onSuccess: (res) => {
      setFormError(null);
      setPurpose('');
      setFormSuccess(`Certificate request ${res.certificateNo} submitted to Principal Office!`);
      queryClient.invalidateQueries({ queryKey: ['studentCertificates'] });
      setTimeout(() => setFormSuccess(null), 5000);
    },
    onError: (err: any) => {
      setFormError(err.message || 'Could not submit request');
    },
  });

  const handleRequestSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!purpose.trim() || purpose.trim().length < 3) {
      setFormError('Please enter a valid purpose (e.g., Bank Education Loan / Scholarship).');
      return;
    }
    requestMutation.mutate({ type: certType, purpose: purpose.trim() });
  };

  if (cardLoading) {
    return <div className="p-8 text-center text-slate-400 text-sm">Loading Digital ID &amp; Certificates...</div>;
  }

  const student = cardData?.student;
  const ledger = cardData?.ledger;
  const verifyOrigin = window.location.origin;
  const studentVerifyUrl = `${verifyOrigin}/verify/student/${student?.rollNumber}`;

  return (
    <div className="p-4 sm:p-8 space-y-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
            <IdCard className="w-6 h-6 text-slate-900" />
            <span>Digital Student ID &amp; Certificates</span>
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            QR-verified Campus ID Card &amp; 1-click Bonafide / No-Dues / Fee Structure certificates
          </p>
        </div>

        <button
          onClick={() => window.print()}
          className="no-print inline-flex items-center gap-2 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold shadow-xs transition-all self-start sm:self-auto cursor-pointer"
        >
          <Printer className="w-4 h-4" />
          <span>Print ID Card</span>
        </button>
      </div>

      {/* Top Grid: Digital ID Card + Request Certificate */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Digital ID Card */}
        <div className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Official Campus ID ({flipped ? 'Back View' : 'Front View'})
            </span>
            <button
              type="button"
              onClick={() => setFlipped((f) => !f)}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 hover:text-slate-900 bg-white border border-slate-200 px-3 py-1.5 rounded-lg shadow-2xs cursor-pointer"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>Flip Card</span>
            </button>
          </div>

          {!flipped ? (
            <div className="bg-slate-900 text-white rounded-3xl p-6 shadow-xl border border-slate-800 relative overflow-hidden">
              <div className="flex items-center justify-between border-b border-white/10 pb-4 mb-5">
                <div>
                  <p className="text-[10px] uppercase tracking-widest text-emerald-400 font-bold">
                    CampusPay University ERP
                  </p>
                  <h3 className="text-base font-black tracking-tight">STUDENT IDENTITY CARD</h3>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold border border-emerald-500/30">
                  {student?.status || 'ACTIVE'}
                </span>
              </div>

              <div className="flex items-center gap-4">
                <div className="w-20 h-24 rounded-2xl bg-gradient-to-br from-slate-700 to-slate-800 border border-white/20 flex items-center justify-center text-2xl font-black text-white shrink-0 shadow-inner">
                  {student?.firstName?.charAt(0)}
                  {student?.lastName?.charAt(0)}
                </div>
                <div className="min-w-0 space-y-1">
                  <h4 className="text-lg font-black truncate">
                    {student?.firstName} {student?.lastName}
                  </h4>
                  <p className="text-xs text-slate-300 font-medium truncate">{student?.course?.name}</p>
                  <p className="text-xs font-mono text-emerald-400 font-bold">
                    Roll No: {student?.rollNumber}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Semester {student?.currentSemester} • Batch {student?.academicYear}
                  </p>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-white/10 flex items-center justify-between gap-4">
                <div className="text-[11px] text-slate-400 space-y-0.5">
                  <p>Admission: <strong className="text-white font-mono">{student?.admissionNumber}</strong></p>
                  <p>Attendance: <strong className="text-emerald-400">{cardData?.attendancePercent ?? 100}%</strong></p>
                  <p>Dues: <strong className={ledger?.balanceRemaining > 0 ? 'text-amber-300' : 'text-emerald-400'}>
                    {ledger?.balanceRemaining > 0 ? `₹${ledger.balanceRemaining.toLocaleString('en-IN')}` : 'Cleared'}
                  </strong></p>
                </div>

                <a
                  href={`/verify/student/${student?.rollNumber}`}
                  target="_blank"
                  rel="noreferrer"
                  title="Scan or click to open QR verification"
                  className="bg-white p-1.5 rounded-xl shrink-0 hover:scale-105 transition-transform"
                >
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=${encodeURIComponent(studentVerifyUrl)}`}
                    alt="Student Verification QR"
                    className="w-16 h-16"
                  />
                </a>
              </div>
            </div>
          ) : (
            <div className="bg-white text-slate-900 rounded-3xl p-6 shadow-xl border border-slate-200 space-y-4">
              <div className="border-b border-slate-200 pb-3 flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-slate-800">
                  Emergency &amp; Verification Info
                </span>
                <ShieldCheck className="w-5 h-5 text-emerald-600" />
              </div>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Email:</span>
                  <span className="font-semibold text-slate-900">{student?.email}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Phone:</span>
                  <span className="font-semibold text-slate-900">{student?.phone}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Guardian:</span>
                  <span className="font-semibold text-slate-900">{student?.guardianName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Department:</span>
                  <span className="font-semibold text-slate-900 text-right">{student?.course?.department}</span>
                </div>
              </div>
              <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 text-[11px] text-slate-600 leading-relaxed">
                This digital card is cryptographically linked to CampusPay ERP. Scan the front QR code to verify active student enrollment in real time.
              </div>
            </div>
          )}
        </div>

        {/* Certificate Request Form */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
              <Award className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Request Official Certificate</h3>
              <p className="text-xs text-slate-500">
                Principal approves with 1 click → download QR-verified PDF immediately
              </p>
            </div>
          </div>

          {formError && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {formSuccess && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center gap-2 font-medium">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{formSuccess}</span>
            </div>
          )}

          <form onSubmit={handleRequestSubmit} noValidate className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-2">Select Certificate Type *</label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {[
                  { id: 'BONAFIDE', title: 'Bonafide Certificate', desc: 'Passport, Visa, Internship' },
                  { id: 'NO_DUES', title: 'No-Dues Certificate', desc: 'Exams, TC, Clearance' },
                  { id: 'FEE_STRUCTURE', title: 'Fee Structure Letter', desc: 'Bank Education Loan' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setCertType(opt.id as any)}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      certType === opt.id
                        ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                        : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <p className="text-xs font-bold">{opt.title}</p>
                    <p className={`text-[10px] mt-0.5 ${certType === opt.id ? 'text-slate-300' : 'text-slate-500'}`}>
                      {opt.desc}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Purpose / Reason *</label>
              <input
                type="text"
                value={purpose}
                onChange={(e) => {
                  setPurpose(e.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder="e.g. Required for SBI Education Loan / State Scholarship Renewal"
                className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900 focus:bg-white"
              />
            </div>

            <button
              type="submit"
              disabled={requestMutation.isPending}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-all disabled:opacity-50 cursor-pointer"
            >
              <FileText className="w-4 h-4" />
              <span>{requestMutation.isPending ? 'Submitting...' : 'Submit Certificate Request'}</span>
            </button>
          </form>
        </div>
      </div>

      {/* My Certificate Requests Archive */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
        <h3 className="text-sm font-bold text-slate-900">My Certificate Requests &amp; Issued Letters</h3>

        {certsLoading ? (
          <p className="text-xs text-slate-400 py-4">Loading certificates...</p>
        ) : certificates.length === 0 ? (
          <p className="text-xs text-slate-500 py-6 text-center bg-slate-50 rounded-xl border border-slate-100">
            No certificate requests yet. Submit one above to get started!
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {certificates.map((cert: any) => (
              <div
                key={cert.id}
                className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-black text-slate-900">{cert.certificateNo}</span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase inline-flex items-center gap-1 ${
                        cert.status === 'APPROVED'
                          ? 'bg-emerald-100 text-emerald-900'
                          : cert.status === 'REJECTED'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-amber-100 text-amber-900'
                      }`}
                    >
                      {cert.status === 'APPROVED' ? <CheckCircle2 className="w-3 h-3" /> : cert.status === 'REJECTED' ? <XCircle className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                      {cert.status}
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-slate-900">{cert.type.replace('_', ' ')} Certificate</h4>
                  <p className="text-xs text-slate-600">Purpose: {cert.purpose}</p>
                  {cert.remarks && <p className="text-[11px] text-slate-500 italic">Note: {cert.remarks}</p>}
                </div>

                {cert.status === 'APPROVED' && (
                  <button
                    onClick={() => setPreviewCert(cert)}
                    className="w-full py-2 px-3 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>View / Print Verified Certificate</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Printable Official Certificate Modal */}
      {previewCert && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-start sm:items-center justify-center p-2 sm:p-4"
          onClick={() => setPreviewCert(null)}
        >
          <div
            className="my-auto max-h-[92vh] flex flex-col bg-white rounded-2xl shadow-2xl max-w-2xl w-full border border-slate-200 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="no-print shrink-0 bg-slate-50 border-b border-slate-200 px-4 sm:px-6 py-3 flex items-center justify-between gap-2">
              <button
                onClick={() => setPreviewCert(null)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-slate-900 rounded-lg hover:bg-slate-800"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Certificate</span>
                </button>
                <button onClick={() => setPreviewCert(null)} className="p-1.5 text-slate-500 hover:text-slate-800">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div id="printable-receipt" className="p-6 sm:p-10 bg-white overflow-y-auto flex-1 space-y-6">
              <div className="border-b-2 border-slate-900 pb-4 flex justify-between items-start gap-4">
                <div>
                  <h2 className="text-xl font-black text-slate-900">FEEFLOW INSTITUTE OF TECHNOLOGY</h2>
                  <p className="text-xs text-slate-500">Office of the Principal &amp; Academic Administration</p>
                </div>
                <div className="text-right">
                  <span className="px-2.5 py-1 bg-slate-900 text-white text-[10px] font-bold rounded uppercase">
                    {previewCert.type.replace('_', ' ')}
                  </span>
                  <p className="text-xs font-mono font-bold mt-1.5">{previewCert.certificateNo}</p>
                </div>
              </div>

              <div className="text-center py-2">
                <h3 className="text-lg font-black underline tracking-wide text-slate-900 uppercase">
                  TO WHOMSOEVER IT MAY CONCERN
                </h3>
              </div>

              <p className="text-sm text-slate-800 leading-relaxed">
                This is to certify that <strong>{student?.firstName} {student?.lastName}</strong> (Roll Number:{' '}
                <strong className="font-mono">{student?.rollNumber}</strong>, Admission No:{' '}
                <strong className="font-mono">{student?.admissionNumber}</strong>) is a bonafide student of{' '}
                <strong>{student?.course?.name}</strong> (Semester {student?.currentSemester}, Batch {student?.academicYear}) at our institute.
              </p>

              <p className="text-sm text-slate-800 leading-relaxed">
                This <strong>{previewCert.type.replace('_', ' ')} Certificate</strong> is issued upon request for the purpose of:{' '}
                <em>"{previewCert.purpose}"</em>.
                {previewCert.type === 'NO_DUES' && ' All academic and library dues stand fully cleared as of the issue date.'}
                {previewCert.type === 'FEE_STRUCTURE' &&
                  ` Total agreed academic program fee is ₹${(ledger?.totalAgreedFee || 0).toLocaleString('en-IN')}, with ₹${(ledger?.totalPaid || 0).toLocaleString('en-IN')} remitted to date.`}
              </p>

              <div className="pt-6 border-t border-slate-200 flex items-end justify-between gap-4">
                <div className="flex items-center gap-3">
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=110x110&data=${encodeURIComponent(
                      `${verifyOrigin}/verify/cert/${previewCert.certificateNo}`
                    )}`}
                    alt="Certificate Verification QR"
                    className="w-20 h-20 border border-slate-200 rounded-lg p-1"
                  />
                  <div className="text-[11px] text-slate-500">
                    <p className="font-bold text-slate-800">Scan QR to Verify</p>
                    <p>Issued: {previewCert.issuedAt ? new Date(previewCert.issuedAt).toLocaleDateString('en-IN') : 'Today'}</p>
                  </div>
                </div>
                <div className="text-right text-xs">
                  <p className="font-bold text-slate-900">{previewCert.approvedBy || 'Principal Office'}</p>
                  <p className="text-slate-500">Authorized Digital Signatory</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
