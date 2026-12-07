import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '../lib/api';
import {
  Smartphone,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  IndianRupee,
  ExternalLink,
} from 'lucide-react';

export const QrMobilePay: React.FC = () => {
  const { token = '' } = useParams<{ token: string }>();
  const [sessionData, setSessionData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  const [selectedApp, setSelectedApp] = useState('UPI Demo');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [paidResult, setPaidResult] = useState<any | null>(null);

  useEffect(() => {
    let mounted = true;
    const init = async () => {
      try {
        const data = await api.getQrSession(token);
        if (!mounted) return;
        setSessionData(data);
        const suggested = Math.min(
          Number(data.suggestedAmount || data.student?.balanceRemaining || 0),
          Number(data.student?.balanceRemaining || 0)
        );
        setAmount(String(suggested > 0 ? suggested : data.student?.balanceRemaining || ''));

        if (data.status === 'WAITING') {
          await api.markQrSessionScanned(token).catch(() => {});
        }
        if (data.status === 'PAID' && data.receipt) {
          setPaidResult({ receipt: data.receipt, balanceSummary: { balanceRemaining: data.student?.balanceRemaining } });
        }
      } catch (err: any) {
        if (mounted) setError(err.message || 'Invalid QR payment session.');
      } finally {
        if (mounted) setLoading(false);
      }
    };
    init();
    return () => {
      mounted = false;
    };
  }, [token]);

  const handleConfirmDemoPay = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    const numAmount = Number(amount);
    if (!numAmount || numAmount <= 0) {
      setSubmitError('Please enter a valid fee amount greater than ₹0.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.confirmQrSessionPayment(token, {
        amount: numAmount,
        appName: selectedApp,
      });
      setPaidResult(res);
    } catch (err: any) {
      setSubmitError(err.message || 'Simulated payment failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF6EF] flex flex-col items-center justify-center p-4">
      <div className="max-w-md w-full bg-[#FFFDF9] rounded-3xl shadow-elevated overflow-hidden border border-[#EAE1D3]">
        {/* Top Demo Simulation Banner */}
        <div className="bg-[#FEF3C7] border-b border-[#FDE68A] px-4 py-2.5 flex items-center justify-center gap-2 text-[11px] font-black text-[#B45309] uppercase tracking-wide">
          <AlertTriangle className="w-3.5 h-3.5 text-orange-500 shrink-0" />
          <span>Academic Demo Mode • Zero Real Money Charged</span>
        </div>

        <div className="bg-[#121110] text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-orange-500/20 flex items-center justify-center">
              <Smartphone className="w-5 h-5 text-orange-400" />
            </div>
            <div>
              <h1 className="text-sm font-black tracking-tight">CampusPay QR Mobile Pay</h1>
              <p className="text-[11px] text-white/60">QR Scanned Successfully on Phone</p>
            </div>
          </div>
          <ShieldCheck className="w-5 h-5 text-orange-400" />
        </div>

        <div className="p-5">
          {loading ? (
            <div className="py-12 text-center text-xs text-slate-500">
              Connecting QR session to CampusPay ERP...
            </div>
          ) : error || !sessionData ? (
            <div className="py-8 text-center space-y-2">
              <p className="text-sm font-bold text-rose-700">QR Session Unavailable</p>
              <p className="text-xs text-slate-500">{error}</p>
            </div>
          ) : sessionData.status === 'EXPIRED' ? (
            <div className="py-8 text-center space-y-2">
              <p className="text-sm font-bold text-amber-700">QR Code Expired</p>
              <p className="text-xs text-slate-500">
                Please generate a fresh QR code on your computer screen and scan again.
              </p>
            </div>
          ) : paidResult ? (
            <div className="py-4 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-10 h-10" />
              </div>
              <div>
                <span className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-black uppercase text-emerald-800">
                  Simulated Payment Recorded
                </span>
                <h2 className="text-2xl font-black text-slate-900 mt-2">
                  ₹{Number(paidResult.receipt?.amountPaid || amount).toLocaleString('en-IN')}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  No real money deducted • Desktop screen updated automatically
                </p>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs space-y-2 text-left">
                <div className="flex justify-between">
                  <span className="text-slate-500">Student</span>
                  <span className="font-bold text-slate-900">{sessionData.student?.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Receipt No</span>
                  <span className="font-mono font-black text-orange-600">
                    {paidResult.receipt?.receiptNumber}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Transaction Ref</span>
                  <span className="font-mono text-slate-700">{paidResult.receipt?.transactionRef}</span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-2">
                  <span className="text-slate-500">Updated Balance</span>
                  <span className="font-bold text-slate-900">
                    ₹{Number(paidResult.balanceSummary?.balanceRemaining ?? 0).toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              {paidResult.receipt?.receiptNumber && (
                <Link
                  to={`/verify/receipt/${paidResult.receipt.receiptNumber}`}
                  className="ff-btn-primary inline-flex items-center justify-center gap-1.5 w-full py-2.5 text-xs"
                >
                  <span>Verify Digital Receipt</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>
              )}
            </div>
          ) : (
            <form onSubmit={handleConfirmDemoPay} className="space-y-4">
              {/* Student Summary */}
              <div className="bg-[#FAF6EF] border border-[#EAE1D3] rounded-2xl p-3.5 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-black text-[#181512] text-sm">{sessionData.student?.name}</span>
                  <span className="font-mono font-bold text-orange-600">{sessionData.student?.rollNumber}</span>
                </div>
                <p className="text-slate-600">
                  {sessionData.student?.courseName} ({sessionData.student?.courseCode}) · Sem{' '}
                  {sessionData.student?.currentSemester}
                </p>
                <p className="text-slate-700 pt-1">
                  Remaining Fee Balance:{' '}
                  <strong className="text-rose-600">
                    ₹{Number(sessionData.student?.balanceRemaining || 0).toLocaleString('en-IN')}
                  </strong>
                </p>
              </div>

              {submitError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl">
                  {submitError}
                </div>
              )}

              {/* Mobile Amount Input */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-slate-800">
                    Enter Fee Amount to Pay (Demo ₹) *
                  </label>
                  <button
                    type="button"
                    onClick={() => setAmount(String(sessionData.student?.balanceRemaining || 0))}
                    className="text-[11px] font-bold text-orange-600 underline"
                  >
                    Max Due
                  </button>
                </div>
                <div className="relative">
                  <IndianRupee className="w-4 h-4 text-orange-500 absolute left-3.5 top-3.5" />
                  <input
                    type="number"
                    inputMode="numeric"
                    required
                    min={1}
                    max={sessionData.student?.balanceRemaining || undefined}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="Enter amount on phone"
                    className="w-full pl-10 pr-4 py-3 text-lg font-black text-[#181512] border-2 border-[#D8CCBA] rounded-full focus:outline-none focus:border-orange-500 bg-[#FAF6EF]"
                  />
                </div>
                <div className="flex gap-2 mt-2">
                  {[5000, 10000, 25000].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() =>
                        setAmount(
                          String(Math.min(preset, Number(sessionData.student?.balanceRemaining || preset)))
                        )
                      }
                      className="px-3 py-1 rounded-full bg-[#F3ECE1] hover:bg-[#FFF4EB] text-[11px] font-bold text-[#181512]"
                    >
                      ₹{(preset / 1000).toFixed(0)}k
                    </button>
                  ))}
                </div>
              </div>

              {/* Simulated App Choice */}
              <div>
                <label className="block text-xs font-bold text-[#181512] mb-1.5">
                  Choose Simulated Wallet (No Real Money)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {['GPay Demo', 'PhonePe Demo', 'Paytm Demo', 'UPI Demo'].map((app) => (
                    <button
                      key={app}
                      type="button"
                      onClick={() => setSelectedApp(app)}
                      className={`py-2 px-3 rounded-full border text-xs font-bold transition-all cursor-pointer ${
                        selectedApp === app
                          ? 'bg-[#121110] text-white border-[#121110] shadow-xs'
                          : 'bg-[#FFFDF9] text-[#575049] border-[#EAE1D3] hover:bg-[#F3ECE1]'
                      }`}
                    >
                      {app}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || !amount}
                className="w-full py-3.5 ff-btn-primary text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>
                  {submitting
                    ? 'Confirming Demo Payment...'
                    : `Pay ₹${Number(amount || 0).toLocaleString('en-IN')} (Demo)`}
                </span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
