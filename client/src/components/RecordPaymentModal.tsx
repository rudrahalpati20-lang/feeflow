import React, { useState, useEffect } from 'react';
import { X, DollarSign, CreditCard, User, CheckCircle2, AlertCircle } from 'lucide-react';
import { api } from '../lib/api';
import confetti from 'canvas-confetti';

interface RecordPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPaymentSuccess: (receipt: any) => void;
  preselectedStudentId?: string;
}

export const RecordPaymentModal: React.FC<RecordPaymentModalProps> = ({
  isOpen,
  onClose,
  onPaymentSuccess,
  preselectedStudentId,
}) => {
  const [students, setStudents] = useState<any[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState<string>(preselectedStudentId || '');
  const [selectedStudent, setSelectedStudent] = useState<any | null>(null);
  const [amount, setAmount] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'UPI' | 'BANK_TRANSFER' | 'ONLINE'>('UPI');
  const [transactionRef, setTransactionRef] = useState<string>('');
  const [installmentId, setInstallmentId] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      api.getStudents({ limit: '100' }).then((res) => {
        setStudents(res.data);
      });
    }
  }, [isOpen]);

  useEffect(() => {
    if (preselectedStudentId) {
      setSelectedStudentId(preselectedStudentId);
    }
  }, [preselectedStudentId]);

  useEffect(() => {
    if (selectedStudentId) {
      api.getStudentById(selectedStudentId)
        .then((s) => {
          setSelectedStudent(s);
          // Default to first pending installment if exists
          const pendingInst = s.installments?.find((i: any) => i.status !== 'PAID');
          if (pendingInst) {
            setInstallmentId(pendingInst.id);
            setAmount(String(pendingInst.remainingAmount));
          } else {
            setAmount(String(s.balanceRemaining || 0));
          }
        })
        .catch(console.error);
    } else {
      setSelectedStudent(null);
      setAmount('');
    }
  }, [selectedStudentId]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const numAmount = parseFloat(amount);
    if (!selectedStudentId) {
      setError('Please select a student.');
      return;
    }
    if (isNaN(numAmount) || numAmount <= 0) {
      setError('Please enter a valid payment amount greater than 0.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.recordPayment({
        studentId: selectedStudentId,
        amount: numAmount,
        paymentMethod,
        transactionRef: transactionRef || undefined,
        installmentId: installmentId || undefined,
        notes: notes || undefined,
      });

      confetti({
        particleCount: 80,
        spread: 60,
        origin: { y: 0.7 },
      });

      onPaymentSuccess(res.receipt);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Payment processing failed');
    } finally {
      setLoading(false);
    }
  };

  const handleInstallmentChange = (instId: string) => {
    setInstallmentId(instId);
    if (instId && selectedStudent) {
      const inst = selectedStudent.installments.find((i: any) => i.id === instId);
      if (inst) {
        setAmount(String(inst.remainingAmount));
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="bg-gradient-to-r from-slate-900 to-slate-800 px-6 py-4 flex items-center justify-between text-white">
          <div className="flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-slate-300" />
            <h3 className="font-bold text-lg">Record Fee Payment</h3>
          </div>
          <button
            onClick={onClose}
            className="text-slate-300 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Student Select */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Select Student *</label>
            <select
              value={selectedStudentId}
              onChange={(e) => setSelectedStudentId(e.target.value)}
              className="w-full text-sm rounded-lg border border-slate-300 px-3 py-2 text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-slate-900"
              required
            >
              <option value="">-- Choose Student (Roll No / Name) --</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.rollNumber} - {s.firstName} {s.lastName} ({s.course?.code})
                </option>
              ))}
            </select>
          </div>

          {/* Student Live Fee Balance Preview */}
          {selectedStudent && (
            <div className="bg-slate-100/70 border border-slate-200 rounded-xl p-3 text-xs space-y-1">
              <div className="flex justify-between font-medium text-slate-600">
                <span>Total Agreed Fee:</span>
                <span className="font-bold text-slate-900">₹{selectedStudent.totalAgreedFee.toLocaleString()}</span>
              </div>
              <div className="flex justify-between font-medium text-slate-600">
                <span>Total Paid Till Date:</span>
                <span className="font-bold text-emerald-600">₹{selectedStudent.totalPaid?.toLocaleString() || 0}</span>
              </div>
              <div className="flex justify-between font-bold text-rose-600 pt-1 border-t border-slate-200/60">
                <span>Current Remaining Balance:</span>
                <span>₹{selectedStudent.balanceRemaining?.toLocaleString() || 0}</span>
              </div>
            </div>
          )}

          {/* Installment Allocation */}
          {selectedStudent?.installments && selectedStudent.installments.length > 0 && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Allocate to Installment (Optional)
              </label>
              <select
                value={installmentId}
                onChange={(e) => handleInstallmentChange(e.target.value)}
                className="w-full text-xs rounded-lg border border-slate-300 px-3 py-2 text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
              >
                <option value="">Auto-allocate (Earliest Unpaid First)</option>
                {selectedStudent.installments.map((inst: any) => (
                  <option key={inst.id} value={inst.id}>
                    {inst.title} - Due: ₹{inst.remainingAmount} ({inst.status})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Amount */}
          <div>
            <div className="flex justify-between items-center mb-1">
              <label className="block text-xs font-semibold text-slate-700">Payment Amount (INR) *</label>
              {selectedStudent && (
                <button
                  type="button"
                  onClick={() => setAmount(String(selectedStudent.balanceRemaining || 0))}
                  className="text-[11px] text-slate-900 hover:text-slate-900 font-semibold underline"
                >
                  Pay Full Balance
                </button>
              )}
            </div>
            <div className="relative">
              <span className="absolute left-3 top-2.5 text-slate-400 font-bold text-sm">₹</span>
              <input
                type="number"
                step="any"
                min="1"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="e.g. 25000"
                className="w-full pl-8 pr-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-slate-900"
                required
              />
            </div>
          </div>

          {/* Payment Method */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Payment Method *</label>
            <div className="grid grid-cols-4 gap-2 text-xs">
              {(['UPI', 'CASH', 'BANK_TRANSFER', 'ONLINE'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPaymentMethod(m)}
                  className={`py-2 px-2 text-center rounded-lg border font-semibold transition-all ${
                    paymentMethod === m
                      ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {m === 'BANK_TRANSFER' ? 'Bank / NEFT' : m}
                </button>
              ))}
            </div>
          </div>

          {/* Transaction Reference */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Transaction Reference / UTR / Cheque No
            </label>
            <input
              type="text"
              value={transactionRef}
              onChange={(e) => setTransactionRef(e.target.value)}
              placeholder={paymentMethod === 'UPI' ? 'UPI UTR (e.g. 9081234789)' : 'e.g. NEFT-99882 or Cash Voucher #'}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Notes / Remarks</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Semester 1 fee clearance"
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          {/* Modal Actions */}
          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-lg shadow-sm disabled:opacity-50 transition-colors flex items-center gap-1.5"
            >
              {loading ? 'Processing...' : 'Confirm & Generate Receipt'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
