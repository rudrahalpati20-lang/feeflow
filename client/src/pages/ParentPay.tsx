import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import {
  GraduationCap,
  ShieldCheck,
  CreditCard,
  CheckCircle2,
  ArrowLeft,
  AlertCircle,
  ExternalLink,
} from 'lucide-react';

export const ParentPay: React.FC = () => {
  const { token = '' } = useParams<{ token: string }>();
  const [amount, setAmount] = useState('');
  const [paymentPlan, setPaymentPlan] = useState<'INSTALLMENT' | 'ANNUAL_1_YEAR'>('INSTALLMENT');
  const [paymentMethod, setPaymentMethod] = useState<'UPI' | 'ONLINE' | 'BANK_TRANSFER'>('UPI');
  const [transactionRef, setTransactionRef] = useState('');
  const [installmentId, setInstallmentId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [receiptResult, setReceiptResult] = useState<any | null>(null);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['parentPayPublic', token],
    queryFn: () => api.getParentPayInfo(token),
    retry: false,
  });

  useEffect(() => {
    const policy = data?.paymentPolicy;
    if (policy?.isCurrentInstallmentLocked) {
      setPaymentPlan('ANNUAL_1_YEAR');
      setInstallmentId('');
      setAmount(String(policy.annualOneYearAmount || data?.balanceRemaining || ''));
    } else if (data?.pendingInstallments?.length > 0) {
      const next = data.pendingInstallments[0];
      setInstallmentId(next.id);
      setAmount(String(next.remainingAmount || data.balanceRemaining || ''));
    } else if (data?.balanceRemaining) {
      setAmount(String(data.balanceRemaining));
    }
  }, [data]);

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setSubmitting(true);
    try {
      const res = await api.submitParentPayCheckout(token, {
        amount: Number(amount),
        paymentMethod,
        transactionRef: transactionRef.trim() || `UPI-PAR-${Date.now().toString().slice(-6)}`,
        installmentId: paymentPlan === 'ANNUAL_1_YEAR' ? undefined : installmentId || undefined,
        paymentPlan,
      });
      setReceiptResult(res);
      refetch();
    } catch (err: any) {
      setSubmitError(err.message || 'Payment could not be completed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF6EF] py-8 px-4 flex flex-col items-center justify-center">
      <div className="max-w-xl w-full bg-[#FFFDF9] rounded-3xl border border-[#EAE1D3] shadow-elevated overflow-hidden">
        <div className="bg-[#121110] text-white px-6 py-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-orange-500/20 flex items-center justify-center">
              <GraduationCap className="w-5 h-5 text-orange-400" />
            </div>
            <div>
              <h1 className="text-sm font-black tracking-tight">
                Parent Quick-Pay Checkout Portal
              </h1>
              <p className="text-[11px] text-white/60">
                No Student Password Required • Direct Verified Fee Remittance
              </p>
            </div>
          </div>
          <ShieldCheck className="w-5 h-5 text-orange-400" />
        </div>

        <div className="p-6">
          {isLoading ? (
            <div className="py-12 text-center text-sm text-slate-500">
              Loading verified student fee link...
            </div>
          ) : error || !data ? (
            <div className="py-8 text-center space-y-3">
              <AlertCircle className="w-10 h-10 text-rose-600 mx-auto" />
              <h2 className="text-base font-black text-slate-900">Invalid Payment Link</h2>
              <p className="text-xs text-slate-500">
                {(error as any)?.message || 'This Parent Quick-Pay link is invalid or expired.'}
              </p>
            </div>
          ) : receiptResult ? (
            <div className="space-y-5 text-center py-4">
              <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div>
                <h2 className="text-lg font-black text-slate-900">
                  Fee Payment Successful!
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Official Receipt <strong className="font-mono">{receiptResult.receipt?.receiptNumber}</strong> generated for{' '}
                  <strong>{data.studentName}</strong>
                </p>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs space-y-2 text-left">
                <div className="flex justify-between">
                  <span className="text-slate-500">Amount Paid</span>
                  <span className="font-black text-emerald-700">
                    ₹{Number(receiptResult.receipt?.amountPaid || 0).toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Transaction Reference</span>
                  <span className="font-mono font-bold text-slate-800">
                    {receiptResult.receipt?.transactionRef}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Updated Balance Remaining</span>
                  <span className="font-bold text-slate-900">
                    ₹{Number(receiptResult.balanceSummary?.balanceRemaining || 0).toLocaleString('en-IN')}
                  </span>
                </div>
              </div>
              <Link
                to={`/verify/receipt/${receiptResult.receipt?.receiptNumber}`}
                className="inline-flex items-center justify-center gap-1.5 w-full py-2.5 ff-btn-primary text-xs"
              >
                <span>View Official QR Receipt</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Student Summary Box */}
              <div className="bg-[#FAF6EF] border border-[#EAE1D3] rounded-2xl p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-black text-[#181512] text-sm">{data.studentName}</p>
                    <p className="text-[11px] text-[#6E655D] font-mono">
                      {data.rollNumber} • {data.courseCode} (Sem {data.currentSemester})
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] font-bold uppercase text-orange-600 block">
                      Parent / Guardian
                    </span>
                    <span className="font-bold text-[#181512]">{data.guardianName}</span>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#EAE1D3] text-center">
                  <div className="bg-[#FFFDF9] rounded-xl p-2 border border-[#EAE1D3]">
                    <span className="text-[10px] text-[#6E655D] block">Agreed Fee</span>
                    <span className="font-bold text-[#181512]">
                      ₹{Number(data.totalAgreedFee || 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="bg-[#DCFCE7]/50 rounded-xl p-2 border border-[#BBF7D0]">
                    <span className="text-[10px] text-[#15803D] block">Paid</span>
                    <span className="font-bold text-[#15803D]">
                      ₹{Number(data.totalPaid || 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="bg-[#FEF3C7]/60 rounded-xl p-2 border border-[#FDE68A]">
                    <span className="text-[10px] text-[#B45309] block">Balance Due</span>
                    <span className="font-black text-rose-600">
                      ₹{Number(data.balanceRemaining || 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              </div>

              {data.balanceRemaining <= 0 ? (
                <div className="p-6 bg-emerald-50 border border-emerald-200 rounded-2xl text-center space-y-2">
                  <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
                  <p className="text-sm font-black text-emerald-900">
                    All College Fees Are 100% Cleared!
                  </p>
                  <Link
                    to={`/verify/no-dues/${data.rollNumber}`}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 underline"
                  >
                    View Digital No-Dues Clearance Pass
                  </Link>
                </div>
              ) : (
                <form onSubmit={handlePay} className="space-y-4">
                  {submitError && (
                    <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl">
                      {submitError}
                    </div>
                  )}

                  {data.paymentPolicy && (
                    <div className="space-y-2">
                      {data.paymentPolicy.isCurrentInstallmentLocked && data.paymentPolicy.lockReason && (
                        <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-semibold rounded-xl">
                          {data.paymentPolicy.lockReason}
                        </div>
                      )}
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={Boolean(data.paymentPolicy.isCurrentInstallmentLocked)}
                          onClick={() => {
                            setPaymentPlan('INSTALLMENT');
                            setAmount(String(data.paymentPolicy.unlockedInstallmentAmount || 0));
                          }}
                          className={`p-2.5 rounded-2xl border text-left text-xs disabled:opacity-50 cursor-pointer ${
                            paymentPlan === 'INSTALLMENT'
                              ? 'border-orange-500 bg-[#FFF4EB] text-[#181512] font-bold'
                              : 'border-[#EAE1D3] bg-[#FFFDF9]'
                          }`}
                        >
                          <span className="block font-bold">Current Installment</span>
                          <span className="text-[10px] text-slate-500">
                            {data.paymentPolicy.isCurrentInstallmentLocked
                              ? 'Locked (3-Mo Wait)'
                              : `₹${Number(data.paymentPolicy.unlockedInstallmentAmount || 0).toLocaleString('en-IN')}`}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPaymentPlan('ANNUAL_1_YEAR');
                            setAmount(String(data.paymentPolicy.annualOneYearAmount || data.balanceRemaining));
                          }}
                          className={`p-2.5 rounded-2xl border text-left text-xs cursor-pointer ${
                            paymentPlan === 'ANNUAL_1_YEAR'
                              ? 'border-orange-500 bg-[#FFF4EB] text-[#181512] font-bold'
                              : 'border-[#EAE1D3] bg-[#FFFDF9]'
                          }`}
                        >
                          <span className="block font-bold">1-Year Annual Fee</span>
                          <span className="text-[10px] text-emerald-700 font-semibold">
                            ₹{Number(data.paymentPolicy.annualOneYearAmount || data.balanceRemaining).toLocaleString('en-IN')}
                          </span>
                        </button>
                      </div>
                    </div>
                  )}

                  {paymentPlan !== 'ANNUAL_1_YEAR' && data.pendingInstallments?.length > 0 && (
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Current Installment
                      </label>
                      <select
                        value={installmentId}
                        onChange={(e) => {
                          const id = e.target.value;
                          setInstallmentId(id);
                          const found = data.pendingInstallments.find((i: any) => i.id === id);
                          if (found) setAmount(String(found.remainingAmount));
                        }}
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white"
                      >
                        {data.pendingInstallments.map((inst: any) => {
                          const st = data.paymentPolicy?.installmentStates?.[inst.id];
                          return (
                            <option key={inst.id} value={inst.id} disabled={st && !st.unlocked}>
                              {inst.title} — ₹{inst.remainingAmount.toLocaleString('en-IN')} {st && !st.unlocked ? '(Locked)' : ''}
                            </option>
                          );
                        })}
                      </select>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Payment Amount (₹) *
                      </label>
                      <input
                        type="number"
                        required
                        min={1}
                        max={data.balanceRemaining}
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Payment Mode *
                      </label>
                      <select
                        value={paymentMethod}
                        onChange={(e) => setPaymentMethod(e.target.value as any)}
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white"
                      >
                        <option value="UPI">UPI (GPay / PhonePe / Paytm)</option>
                        <option value="ONLINE">Debit / Credit Card</option>
                        <option value="BANK_TRANSFER">NEFT / IMPS Bank Transfer</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      UPI UTR / Reference Number (Optional)
                    </label>
                    <input
                      type="text"
                      value={transactionRef}
                      onChange={(e) => setTransactionRef(e.target.value)}
                      placeholder="Auto-generated if left blank"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3 ff-btn-primary text-xs inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <CreditCard className="w-4 h-4" />
                    <span>
                      {submitting
                        ? 'Processing Parent Payment...'
                        : `Pay ₹${Number(amount || 0).toLocaleString('en-IN')} Now`}
                    </span>
                  </button>
                </form>
              )}
            </div>
          )}

          <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 font-bold text-orange-600 hover:text-orange-700"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Student / Admin Login</span>
            </Link>
            <span className="text-[10px] text-slate-400 font-mono">{token}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
