import React, { useState } from 'react';
import { X, QrCode, CreditCard, Building2, CheckCircle2, ShieldCheck, Sparkles, AlertCircle } from 'lucide-react';
import { api } from '../../lib/api';
import confetti from 'canvas-confetti';

interface StudentPayModalProps {
  isOpen: boolean;
  onClose: () => void;
  student: any;
  defaultInstallmentId?: string;
  defaultAmount?: number;
  onPaymentSuccess: (receipt: any) => void;
}

export const StudentPayModal: React.FC<StudentPayModalProps> = ({
  isOpen,
  onClose,
  student,
  defaultInstallmentId,
  defaultAmount,
  onPaymentSuccess,
}) => {
  const [method, setMethod] = useState<'UPI' | 'ONLINE' | 'BANK_TRANSFER'>('UPI');
  const [installmentId, setInstallmentId] = useState<string>(defaultInstallmentId || '');
  const [amount, setAmount] = useState<string>(defaultAmount ? String(defaultAmount) : '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen || !student) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      setError('Please enter a valid amount');
      return;
    }

    setLoading(true);
    try {
      const res = await api.recordPayment({
        studentId: student.id,
        amount: numAmount,
        paymentMethod: method,
        installmentId: installmentId || undefined,
        transactionRef: `${method}-${Date.now().toString().slice(-8)}`,
        notes: 'Online student portal payment gateway',
      });

      confetti({
        particleCount: 120,
        spread: 80,
        origin: { y: 0.6 },
      });

      onPaymentSuccess(res.receipt);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Payment simulation failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="bg-gradient-to-r from-slate-900 to-slate-800 px-6 py-4 flex items-center justify-between text-white">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-slate-300" />
            <h3 className="font-bold text-base">Pay Academic Fees Online</h3>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-300 hover:text-white hover:bg-white/10">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Balance summary */}
          <div className="bg-slate-100/70 p-3 rounded-xl border border-slate-200 flex items-center justify-between text-xs">
            <div>
              <p className="text-slate-500 font-medium">Outstanding Balance</p>
              <p className="text-base font-bold text-slate-900 mt-0.5">
                ₹{(student.balanceRemaining || 0).toLocaleString('en-IN')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAmount(String(student.balanceRemaining || 0))}
              className="text-[11px] font-bold text-slate-900 bg-white px-2.5 py-1 rounded-lg border border-slate-200 shadow-sm hover:bg-slate-100"
            >
              Pay Entire Balance
            </button>
          </div>

          {/* Amount Input */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Amount to Pay (INR) *</label>
            <div className="relative">
              <span className="absolute left-3 top-2.5 text-slate-400 font-bold text-sm">₹</span>
              <input
                type="number"
                step="any"
                min="1"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="e.g. 25000"
                className="w-full pl-8 pr-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-slate-900 font-bold text-slate-900"
              />
            </div>
          </div>

          {/* Payment Method Selector */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Select Payment Option</label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setMethod('UPI')}
                className={`p-2.5 rounded-2xl border flex flex-col items-center gap-1 text-xs font-semibold transition-all ${
                  method === 'UPI'
                    ? 'border-orange-500 bg-[#FFF4EB] text-[#181512] ring-2 ring-orange-500/20'
                    : 'border-[#EAE1D3] text-[#575049] hover:bg-[#F3ECE1]'
                }`}
              >
                <QrCode className="w-5 h-5 text-slate-900" />
                <span>UPI / QR</span>
              </button>

              <button
                type="button"
                onClick={() => setMethod('ONLINE')}
                className={`p-2.5 rounded-2xl border flex flex-col items-center gap-1 text-xs font-semibold transition-all ${
                  method === 'ONLINE'
                    ? 'border-orange-500 bg-[#FFF4EB] text-[#181512] ring-2 ring-orange-500/20'
                    : 'border-[#EAE1D3] text-[#575049] hover:bg-[#F3ECE1]'
                }`}
              >
                <CreditCard className="w-5 h-5 text-slate-900" />
                <span>Card / NetBanking</span>
              </button>

              <button
                type="button"
                onClick={() => setMethod('BANK_TRANSFER')}
                className={`p-2.5 rounded-2xl border flex flex-col items-center gap-1 text-xs font-semibold transition-all ${
                  method === 'BANK_TRANSFER'
                    ? 'border-orange-500 bg-[#FFF4EB] text-[#181512] ring-2 ring-orange-500/20'
                    : 'border-[#EAE1D3] text-[#575049] hover:bg-[#F3ECE1]'
                }`}
              >
                <Building2 className="w-5 h-5 text-slate-900" />
                <span>NEFT / IMPS</span>
              </button>
            </div>
          </div>

          {/* Simulated UPI QR / Info */}
          {method === 'UPI' && (
            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-center">
              <div className="w-32 h-32 mx-auto bg-white p-2 rounded-lg border border-slate-200 shadow-inner flex items-center justify-center">
                <QrCode className="w-24 h-24 text-slate-800" />
              </div>
              <p className="text-[11px] text-slate-500 mt-2 font-medium">
                Scan via GPay, PhonePe, Paytm, or BHIM
              </p>
              <p className="text-[10px] text-slate-400 font-mono">UPI ID: feeflow.erp@icici</p>
            </div>
          )}

          {method === 'ONLINE' && (
            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs text-slate-600 space-y-2">
              <p className="font-semibold text-slate-800">Secure Payment Gateway</p>
              <p className="text-[11px] text-slate-500">
                Supports Visa, MasterCard, RuPay debit/credit cards and all major Indian net banking portals.
              </p>
            </div>
          )}

          {method === 'BANK_TRANSFER' && (
            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs text-slate-600 space-y-1">
              <p className="font-bold text-slate-800">FeeFlow University Escrow Account</p>
              <p>Bank: HDFC Bank Ltd, Institutional Branch</p>
              <p className="font-mono text-[11px]">A/C: 50200088991122 | IFSC: HDFC0001234</p>
            </div>
          )}

          {/* Actions */}
          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-lg disabled:opacity-50 flex items-center gap-1.5 shadow-sm"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{loading ? 'Processing...' : `Pay ₹${amount || '0'} Now`}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
