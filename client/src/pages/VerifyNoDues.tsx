import React from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import {
  ShieldCheck,
  AlertTriangle,
  XCircle,
  GraduationCap,
  ArrowLeft,
  Printer,
  QrCode,
} from 'lucide-react';

export const VerifyNoDues: React.FC = () => {
  const { rollNumber = '' } = useParams<{ rollNumber: string }>();

  const { data, isLoading, error } = useQuery({
    queryKey: ['verifyNoDuesPublic', rollNumber],
    queryFn: () => api.verifyNoDuesPublic(rollNumber),
    retry: false,
  });

  const verifyUrl =
    typeof window !== 'undefined' ? window.location.href : `/verify/no-dues/${rollNumber}`;
  const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=${encodeURIComponent(
    verifyUrl
  )}`;
  const isCleared = data?.clearanceStatus === 'CLEARED';

  return (
    <div className="min-h-screen bg-[#FAF6EF] flex flex-col items-center justify-center p-4">
      <div className="max-w-lg w-full bg-[#FFFDF9] rounded-3xl border border-[#EAE1D3] shadow-elevated overflow-hidden">
        <div className="bg-[#121110] text-white px-6 py-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-orange-500/20 flex items-center justify-center">
              <GraduationCap className="w-5 h-5 text-orange-400" />
            </div>
            <div>
              <h1 className="text-sm font-black tracking-tight">
                Digital No-Dues &amp; Exam Hall-Ticket Pass
              </h1>
              <p className="text-[11px] text-white/60">
                CampusPay Academic ERP • Instant QR Verification
              </p>
            </div>
          </div>
          <QrCode className="w-5 h-5 text-orange-400" />
        </div>

        <div className="p-6">
          {isLoading ? (
            <div className="py-10 text-center text-sm text-slate-500">
              Checking live college fee ledger...
            </div>
          ) : error || !data?.valid ? (
            <div className="text-center py-6 space-y-3">
              <div className="w-14 h-14 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
                <XCircle className="w-8 h-8" />
              </div>
              <h2 className="text-lg font-black text-slate-900">Student Record Not Found</h2>
              <p className="text-xs text-slate-500">
                {(error as any)?.message || data?.message || 'Roll number could not be verified.'}
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              <div
                className={`rounded-2xl p-4 flex items-center gap-3 border ${
                  isCleared
                    ? 'bg-emerald-50 border-emerald-200'
                    : 'bg-amber-50 border-amber-200'
                }`}
              >
                {isCleared ? (
                  <ShieldCheck className="w-9 h-9 text-emerald-600 shrink-0" />
                ) : (
                  <AlertTriangle className="w-9 h-9 text-amber-600 shrink-0" />
                )}
                <div>
                  <p
                    className={`text-xs font-black uppercase tracking-wider ${
                      isCleared ? 'text-emerald-900' : 'text-amber-900'
                    }`}
                  >
                    {isCleared
                      ? 'NO-DUES CLEARED • ELIGIBLE FOR EXAMS'
                      : 'CLEARANCE PENDING • DUES REMAINING'}
                  </p>
                  <p className={`text-[11px] ${isCleared ? 'text-emerald-700' : 'text-amber-800'}`}>
                    {isCleared
                      ? '100% Tuition & Fee Heads settled with CampusPay Accounts Office'
                      : `Pending fee balance of ₹${Number(
                          data.balanceRemaining || 0
                        ).toLocaleString('en-IN')} detected`}
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-4 items-center bg-slate-50 rounded-2xl border border-slate-200 p-4">
                <div className="flex-1 w-full space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Student Name</span>
                    <span className="font-bold text-slate-900">{data.studentName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#6E655D]">Roll / Admission No</span>
                    <span className="font-mono font-bold text-orange-600">{data.rollNumber}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Program</span>
                    <span className="font-semibold text-slate-800 text-right">{data.course}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Semester / Batch</span>
                    <span className="font-semibold text-slate-800">
                      Sem {data.currentSemester} ({data.academicYear})
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-2">
                    <span className="text-slate-500">Total Fee Paid</span>
                    <span className="font-bold text-emerald-700">
                      ₹{Number(data.totalPaid || 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Remaining Balance</span>
                    <span
                      className={`font-black ${
                        data.balanceRemaining > 0 ? 'text-rose-600' : 'text-emerald-700'
                      }`}
                    >
                      ₹{Number(data.balanceRemaining || 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>

                <div className="shrink-0 bg-white p-2 rounded-xl border border-slate-200 text-center">
                  <img src={qrSrc} alt="No-Dues QR" className="w-24 h-24 rounded-lg" />
                  <p className="text-[9px] font-mono text-slate-500 mt-1">Exam Cell Scan</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => window.print()}
                className="w-full py-2.5 ff-btn-primary text-xs inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Print / Save Digital No-Dues Pass</span>
              </button>
            </div>
          )}

          <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 font-bold text-orange-600 hover:text-orange-700"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Open FeeFlow Portal</span>
            </Link>
            <span className="text-[10px] text-slate-400 font-mono">{rollNumber}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
