import React from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { ShieldCheck, XCircle, GraduationCap, Award, FileCheck2, ArrowLeft } from 'lucide-react';

export const VerifyPublic: React.FC = () => {
  const { kind = 'student', code = '' } = useParams<{ kind: string; code: string }>();

  const { data, isLoading, error } = useQuery({
    queryKey: ['publicVerify', kind, code],
    queryFn: () => api.verifyPublicRecord(kind, code),
    retry: false,
  });

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 shadow-lg overflow-hidden">
        <div className="bg-slate-900 text-white px-6 py-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center">
              <GraduationCap className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <h1 className="text-sm font-black tracking-tight">CampusPay QR Verification</h1>
              <p className="text-[11px] text-slate-400">Official Digital Credential Check</p>
            </div>
          </div>
          <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-white/10 text-slate-200">
            {kind}
          </span>
        </div>

        <div className="p-6">
          {isLoading ? (
            <div className="py-10 text-center text-sm text-slate-500">Verifying cryptographic record...</div>
          ) : error || !data?.valid ? (
            <div className="text-center py-6 space-y-3">
              <div className="w-14 h-14 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
                <XCircle className="w-8 h-8" />
              </div>
              <h2 className="text-lg font-black text-slate-900">Record Not Verified</h2>
              <p className="text-xs text-slate-500">
                {(error as any)?.message || data?.message || 'This credential could not be verified or is not active.'}
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-center gap-3">
                <ShieldCheck className="w-8 h-8 text-emerald-600 shrink-0" />
                <div>
                  <p className="text-xs font-black text-emerald-900 uppercase tracking-wider">
                    Verified Authentic Credential
                  </p>
                  <p className="text-[11px] text-emerald-700">{data.issuedBy}</p>
                </div>
              </div>

              <div className="bg-slate-50 rounded-2xl border border-slate-200 p-4 space-y-2.5 text-xs">
                {Object.entries(data.data || {}).map(([key, val]) => (
                  <div key={key} className="flex items-center justify-between gap-4 border-b border-slate-100 pb-2 last:border-b-0 last:pb-0">
                    <span className="text-slate-500 capitalize font-medium">
                      {key.replace(/([A-Z])/g, ' $1')}
                    </span>
                    <span className="font-bold text-slate-900 text-right break-all">
                      {val ? String(val) : '—'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
            <Link to="/login" className="inline-flex items-center gap-1.5 font-bold text-slate-700 hover:text-slate-900">
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Open CampusPay Portal</span>
            </Link>
            <span className="text-[10px] text-slate-400 font-mono">Code: {code}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
