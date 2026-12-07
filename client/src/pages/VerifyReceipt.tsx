import React, { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { ShieldCheck, XCircle, GraduationCap, ArrowLeft } from 'lucide-react';

export const VerifyReceipt: React.FC = () => {
  const { receiptNumber = '' } = useParams<{ receiptNumber: string }>();

  const { data, isLoading, error } = useQuery({
    queryKey: ['verifyReceiptPublic', receiptNumber],
    queryFn: () => api.verifyReceiptPublic(receiptNumber),
    retry: false,
  });

  return (
    <div className="min-h-screen bg-[#FAF6EF] flex flex-col items-center justify-center p-4">
      <div className="max-w-md w-full bg-[#FFFDF9] rounded-3xl border border-[#EAE1D3] shadow-elevated overflow-hidden">
        <div className="bg-[#121110] text-white px-6 py-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-orange-500/20 flex items-center justify-center">
              <GraduationCap className="w-5 h-5 text-orange-400" />
            </div>
            <div>
              <h1 className="text-sm font-black tracking-tight">CampusPay Receipt Verification</h1>
              <p className="text-[11px] text-white/60">Official Cryptographic Ledger Check</p>
            </div>
          </div>
        </div>

        <div className="p-6">
          {isLoading ? (
            <div className="py-10 text-center text-sm text-slate-500">Verifying receipt record...</div>
          ) : error || !data?.valid ? (
            <div className="text-center py-6 space-y-3">
              <div className="w-14 h-14 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
                <XCircle className="w-8 h-8" />
              </div>
              <h2 className="text-lg font-black text-slate-900">Receipt Not Verified</h2>
              <p className="text-xs text-slate-500">
                {(error as any)?.message || data?.message || 'This receipt number could not be found in CampusPay records.'}
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-center gap-3">
                <ShieldCheck className="w-8 h-8 text-emerald-600 shrink-0" />
                <div>
                  <p className="text-xs font-black text-emerald-900 uppercase tracking-wider">
                    Verified Authentic Fee Receipt
                  </p>
                  <p className="text-[11px] text-emerald-700">CampusPay Accounts &amp; Finance Office</p>
                </div>
              </div>

              <div className="bg-slate-50 rounded-2xl border border-slate-200 p-4 space-y-2.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Receipt Number</span>
                  <span className="font-mono font-black text-slate-900">{data.receiptNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Student Name</span>
                  <span className="font-bold text-slate-900">{data.studentName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Roll Number</span>
                  <span className="font-mono font-bold text-slate-900">{data.rollNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Course</span>
                  <span className="font-semibold text-slate-900 text-right">{data.course}</span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-2">
                  <span className="text-slate-500">Amount Paid</span>
                  <span className="font-black text-emerald-700">
                    ₹{Number(data.amountPaid || 0).toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Remaining Balance</span>
                  <span className="font-bold text-slate-900">
                    ₹{Number(data.balanceRemaining || 0).toLocaleString('en-IN')}
                  </span>
                </div>
              </div>
            </div>
          )}

          <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
            <Link to="/login" className="inline-flex items-center gap-1.5 font-bold text-slate-700 hover:text-slate-900">
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Open FeeFlow Portal</span>
            </Link>
            <span className="text-[10px] text-slate-400 font-mono">{receiptNumber}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
