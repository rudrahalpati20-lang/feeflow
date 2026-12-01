import React, { useState, useEffect } from 'react';
import {
  X,
  QrCode,
  CreditCard,
  Building2,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  AlertCircle,
  Clock,
  ArrowRight,
  Printer,
  Download,
  Lock,
  Smartphone,
} from 'lucide-react';
import { api } from '../lib/api';
import confetti from 'canvas-confetti';

interface RealisticPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  student: any;
  defaultInstallmentId?: string;
  defaultAmount?: number;
  onPaymentSuccess: (receipt: any) => void;
}

export const RealisticPaymentModal: React.FC<RealisticPaymentModalProps> = ({
  isOpen,
  onClose,
  student,
  defaultInstallmentId,
  defaultAmount,
  onPaymentSuccess,
}) => {
  const [method, setMethod] = useState<'UPI' | 'CARD' | 'NET_BANKING'>('UPI');
  const [amount, setAmount] = useState<string>('');
  const [installmentId, setInstallmentId] = useState<string>('');

  // Card Inputs
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [cardName, setCardName] = useState('');

  // UPI Inputs
  const [vpa, setVpa] = useState('');
  const [upiTimer, setUpiTimer] = useState(300); // 5 mins in seconds

  // Netbanking selection
  const [selectedBank, setSelectedBank] = useState('HDFC');

  // Stages: 'INPUT' -> 'PROCESSING' -> 'SUCCESS'
  const [stage, setStage] = useState<'INPUT' | 'PROCESSING' | 'SUCCESS'>('INPUT');
  const [processStep, setProcessStep] = useState(0);
  const [successReceipt, setSuccessReceipt] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && student) {
      setStage('INPUT');
      setError(null);
      setSuccessReceipt(null);
      setCardName(`${student.firstName} ${student.lastName}`);
      setVpa(`${student.rollNumber?.toLowerCase()}@upi`);

      const targetAmount = defaultAmount || student.balanceRemaining || 25000;
      setAmount(String(targetAmount));
      if (defaultInstallmentId) {
        setInstallmentId(defaultInstallmentId);
      } else {
        const pending = student.installments?.find((i: any) => i.status !== 'PAID');
        if (pending) setInstallmentId(pending.id);
      }
    }
  }, [isOpen, student, defaultAmount, defaultInstallmentId]);

  // UPI Countdown Timer
  useEffect(() => {
    let interval: any;
    if (isOpen && method === 'UPI' && stage === 'INPUT') {
      interval = setInterval(() => {
        setUpiTimer((prev) => (prev > 0 ? prev - 1 : 300));
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isOpen, method, stage]);

  if (!isOpen || !student) return null;

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleCardNumberChange = (val: string) => {
    const raw = val.replace(/\D/g, '').slice(0, 16);
    const formatted = raw.replace(/(\d{4})(?=\d)/g, '$1 ');
    setCardNumber(formatted);
  };

  const handleExpiryChange = (val: string) => {
    const raw = val.replace(/\D/g, '').slice(0, 4);
    if (raw.length >= 2) {
      setCardExpiry(`${raw.slice(0, 2)}/${raw.slice(2)}`);
    } else {
      setCardExpiry(raw);
    }
  };

  const handleExecutePayment = async () => {
    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      setError('Please enter a valid amount to pay.');
      return;
    }

    if (method === 'CARD') {
      if (cardNumber.replace(/\s/g, '').length < 15) {
        setError('Please enter a valid 16-digit card number.');
        return;
      }
      if (cardCvv.length < 3) {
        setError('Please enter a valid 3-digit CVV.');
        return;
      }
    }

    setError(null);
    setStage('PROCESSING');
    setProcessStep(1);

    // Realistic multi-stage verification flow
    setTimeout(() => {
      setProcessStep(2);
    }, 1000);

    setTimeout(() => {
      setProcessStep(3);
    }, 2000);

    try {
      const generatedRef =
        method === 'UPI'
          ? `UPI-UTR-${Date.now().toString().slice(-8)}`
          : method === 'CARD'
          ? `CARD-TXN-${Date.now().toString().slice(-8)}`
          : `NETB-${selectedBank}-${Date.now().toString().slice(-6)}`;

      const res = await api.recordPayment({
        studentId: student.id,
        amount: numAmount,
        paymentMethod: method === 'UPI' ? 'UPI' : method === 'CARD' ? 'ONLINE' : 'BANK_TRANSFER',
        installmentId: installmentId || undefined,
        transactionRef: generatedRef,
        notes: `Verified via CampusPay Online Gateway (${method})`,
      });

      setTimeout(() => {
        setStage('SUCCESS');
        setSuccessReceipt(res.receipt);
        onPaymentSuccess(res.receipt);

        confetti({
          particleCount: 100,
          spread: 70,
          origin: { y: 0.6 },
        });
      }, 2500);
    } catch (err: any) {
      setStage('INPUT');
      setError(err.message || 'Payment processing failed. Please try again.');
    }
  };

  const banks = [
    { code: 'HDFC', name: 'HDFC Bank' },
    { code: 'SBI', name: 'State Bank of India' },
    { code: 'ICICI', name: 'ICICI Bank' },
    { code: 'AXIS', name: 'Axis Bank' },
    { code: 'KOTAK', name: 'Kotak Bank' },
    { code: 'PNB', name: 'Punjab National' },
  ];

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Top Header */}
        <div className="bg-slate-900 px-6 py-4 flex items-center justify-between text-white border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center text-emerald-400">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-sm tracking-tight text-white">CampusPay Secure Gateway</h3>
                <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-1.5 py-0.2 rounded font-semibold border border-emerald-500/30">
                  256-bit Encrypted
                </span>
              </div>
              <p className="text-[11px] text-slate-400">Institutional Higher Education Payment Gateway</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* STAGE 1: INPUT */}
        {stage === 'INPUT' && (
          <div className="p-6 space-y-5">
            {error && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Bill Summary Banner */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div>
                <p className="font-bold text-slate-900 text-sm">{student.firstName} {student.lastName}</p>
                <p className="text-slate-500 font-mono text-[11px]">
                  Roll: {student.rollNumber} • {student.course?.code} (Semester {student.currentSemester})
                </p>
                <p className="text-slate-500 mt-0.5">
                  Outstanding Balance: <span className="font-bold text-slate-900">₹{(student.balanceRemaining || 0).toLocaleString('en-IN')}</span>
                </p>
              </div>

              <div className="text-right sm:border-l sm:border-slate-200 sm:pl-4">
                <span className="text-slate-500 text-[11px] block">Payable Amount</span>
                <span className="text-xl font-extrabold text-slate-900">
                  ₹{Number(amount || 0).toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            {/* Amount Input & Quick Toggles */}
            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-xs font-semibold text-slate-700">Enter Payment Amount (INR) *</label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAmount(String(student.balanceRemaining || 0))}
                    className="text-[11px] text-slate-700 hover:text-slate-900 font-medium underline"
                  >
                    Full Balance
                  </button>
                  <span className="text-slate-300">|</span>
                  <button
                    type="button"
                    onClick={() => setAmount('10000')}
                    className="text-[11px] text-slate-500 hover:text-slate-800"
                  >
                    ₹10k
                  </button>
                  <button
                    type="button"
                    onClick={() => setAmount('25000')}
                    className="text-[11px] text-slate-500 hover:text-slate-800"
                  >
                    ₹25k
                  </button>
                </div>
              </div>
              <div className="relative">
                <span className="absolute left-3 top-2.5 text-slate-400 font-bold text-sm">₹</span>
                <input
                  type="number"
                  step="any"
                  min="1"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full pl-8 pr-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-slate-900 font-bold text-slate-900"
                  placeholder="e.g. 25000"
                />
              </div>
            </div>

            {/* Payment Method Selector Tabs */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-2">Select Payment Method</label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setMethod('UPI')}
                  className={`p-3 rounded-xl border flex flex-col items-center gap-1.5 text-xs font-semibold transition-all ${
                    method === 'UPI'
                      ? 'border-slate-900 bg-slate-900 text-white shadow-sm'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <QrCode className="w-4 h-4" />
                  <span>UPI / QR Code</span>
                </button>

                <button
                  type="button"
                  onClick={() => setMethod('CARD')}
                  className={`p-3 rounded-xl border flex flex-col items-center gap-1.5 text-xs font-semibold transition-all ${
                    method === 'CARD'
                      ? 'border-slate-900 bg-slate-900 text-white shadow-sm'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <CreditCard className="w-4 h-4" />
                  <span>Debit / Credit Card</span>
                </button>

                <button
                  type="button"
                  onClick={() => setMethod('NET_BANKING')}
                  className={`p-3 rounded-xl border flex flex-col items-center gap-1.5 text-xs font-semibold transition-all ${
                    method === 'NET_BANKING'
                      ? 'border-slate-900 bg-slate-900 text-white shadow-sm'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Building2 className="w-4 h-4" />
                  <span>Net Banking</span>
                </button>
              </div>
            </div>

            {/* TAB 1: UPI REALISTIC FLOW */}
            {method === 'UPI' && (
              <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 space-y-3">
                <div className="flex flex-col sm:flex-row items-center gap-4">
                  <button
                    type="button"
                    onClick={() => handleExecutePayment()}
                    title="Click to simulate QR Scan & Instant Demo Payment"
                    className="bg-white p-3 rounded-xl border-2 border-dashed border-slate-300 hover:border-emerald-500 hover:shadow-md transition-all shrink-0 text-center group cursor-pointer"
                  >
                    <img
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(
                        `feeflow://demo-pay?roll=${student.rollNumber || 'STUDENT'}&amount=${amount || 0}`
                      )}`}
                      alt="Demo FeeFlow QR Code"
                      className="w-28 h-28 mx-auto rounded-lg"
                    />
                    <span className="text-[10px] font-bold text-emerald-700 group-hover:text-emerald-800 mt-1.5 block">
                      Click QR to Simulate Scan
                    </span>
                    <span className="text-[10px] text-slate-400 font-mono block">
                      Expires in {formatTimer(upiTimer)}
                    </span>
                  </button>

                  <div className="space-y-2 text-xs flex-1 w-full">
                    <div>
                      <span className="font-semibold text-slate-800 block mb-1">
                        Demo QR Scan-to-Pay (No Real Money):
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {['GPay', 'PhonePe', 'Paytm', 'BHIM'].map((app) => (
                          <span
                            key={app}
                            className="px-2 py-1 bg-white border border-slate-200 rounded text-[11px] font-bold text-slate-700 shadow-2xs"
                          >
                            {app}
                          </span>
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleExecutePayment()}
                      className="w-full py-2 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                    >
                      <QrCode className="w-3.5 h-3.5" />
                      <span>Simulate QR Scan &amp; Pay ₹{Number(amount || 0).toLocaleString('en-IN')}</span>
                    </button>

                    <div className="pt-2">
                      <label className="text-[11px] text-slate-500 font-medium block mb-1">Or enter your UPI ID (VPA):</label>
                      <input
                        type="text"
                        value={vpa}
                        onChange={(e) => setVpa(e.target.value)}
                        placeholder="yourname@okhdfcbank"
                        className="w-full text-xs px-3 py-1.5 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-slate-900"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: CREDIT / DEBIT CARD REALISTIC FLOW */}
            {method === 'CARD' && (
              <div className="space-y-3">
                {/* Visual Card Preview */}
                <div className="bg-gradient-to-tr from-slate-900 via-slate-800 to-slate-950 text-white rounded-xl p-4 shadow-md text-xs relative overflow-hidden">
                  <div className="flex justify-between items-center mb-4">
                    <span className="font-bold tracking-wider text-slate-300 text-[11px]">CAMPUSPAY DEBIT</span>
                    <span className="font-bold text-sm tracking-wider text-slate-200">VISA / RUPAY</span>
                  </div>
                  <div className="w-8 h-6 bg-amber-400/80 rounded mb-3 flex items-center justify-center text-[9px] text-slate-900 font-bold">
                    CHIP
                  </div>
                  <p className="font-mono text-sm tracking-widest text-slate-100 mb-2">
                    {cardNumber || '•••• •••• •••• ••••'}
                  </p>
                  <div className="flex justify-between items-end text-[10px] text-slate-400">
                    <div>
                      <span className="block text-[8px] uppercase">Cardholder</span>
                      <span className="font-semibold text-slate-200 uppercase">{cardName || 'STUDENT NAME'}</span>
                    </div>
                    <div>
                      <span className="block text-[8px] uppercase">Expires</span>
                      <span className="font-mono text-slate-200">{cardExpiry || 'MM/YY'}</span>
                    </div>
                  </div>
                </div>

                {/* Card Inputs */}
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="col-span-2">
                    <label className="block text-slate-700 font-semibold mb-1">Card Number *</label>
                    <input
                      type="text"
                      value={cardNumber}
                      onChange={(e) => handleCardNumberChange(e.target.value)}
                      placeholder="4532 8900 1234 5678"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-xs focus:ring-2 focus:ring-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Expiry Date (MM/YY) *</label>
                    <input
                      type="text"
                      value={cardExpiry}
                      onChange={(e) => handleExpiryChange(e.target.value)}
                      placeholder="08/28"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-xs focus:ring-2 focus:ring-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">CVV / CVC *</label>
                    <input
                      type="password"
                      maxLength={4}
                      value={cardCvv}
                      onChange={(e) => setCardCvv(e.target.value.replace(/\D/g, ''))}
                      placeholder="•••"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-xs focus:ring-2 focus:ring-slate-900"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: NET BANKING */}
            {method === 'NET_BANKING' && (
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs space-y-3">
                <span className="font-semibold text-slate-800 block">Select Your Bank:</span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {banks.map((b) => (
                    <button
                      key={b.code}
                      type="button"
                      onClick={() => setSelectedBank(b.code)}
                      className={`p-2.5 rounded-lg border text-left font-semibold transition-all ${
                        selectedBank === b.code
                          ? 'border-slate-900 bg-white text-slate-900 ring-2 ring-slate-900/10 shadow-xs'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <span className="block text-xs font-bold text-slate-800">{b.code}</span>
                      <span className="block text-[10px] text-slate-500 truncate">{b.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Bottom Actions */}
            <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
              <span className="text-[11px] text-slate-500 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>Instant automated receipt & SendGrid email</span>
              </span>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleExecutePayment}
                  className="px-5 py-2 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-lg shadow-sm flex items-center gap-1.5 transition-all"
                >
                  <span>Pay ₹{Number(amount || 0).toLocaleString('en-IN')}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* STAGE 2: PROCESSING SIMULATION */}
        {stage === 'PROCESSING' && (
          <div className="p-12 text-center space-y-5">
            <div className="relative w-16 h-16 mx-auto">
              <div className="animate-spin rounded-full h-16 w-16 border-4 border-slate-200 border-t-slate-900" />
            </div>

            <div>
              <h4 className="text-base font-bold text-slate-900">
                {processStep === 1 && 'Connecting to Banking Switch...'}
                {processStep === 2 && 'Authorizing Payment with Gateway...'}
                {processStep === 3 && 'Verifying & Updating College Ledger...'}
              </h4>
              <p className="text-xs text-slate-500 mt-1">
                Please do not close or refresh this window.
              </p>
            </div>

            <div className="w-48 bg-slate-100 h-1.5 rounded-full mx-auto overflow-hidden">
              <div
                className="bg-slate-900 h-full transition-all duration-700"
                style={{ width: `${(processStep / 3) * 100}%` }}
              />
            </div>
          </div>
        )}

        {/* STAGE 3: SUCCESS STATE */}
        {stage === 'SUCCESS' && successReceipt && (
          <div className="p-8 text-center space-y-5 animate-in zoom-in-95 duration-200">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-inner">
              <CheckCircle2 className="w-10 h-10" />
            </div>

            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                Payment Successful
              </span>
              <h3 className="text-xl font-bold text-slate-900 mt-2">
                ₹{successReceipt.amountPaid?.toLocaleString('en-IN')} Received
              </h3>
              <p className="text-xs text-slate-500 font-mono mt-0.5">
                Receipt No: <strong className="text-slate-900">{successReceipt.receiptNumber}</strong>
              </p>
            </div>

            {/* Email Dispatch Notice */}
            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs text-slate-600 text-left space-y-1">
              <p className="font-semibold text-slate-800 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Receipt Delivered via SendGrid Email</span>
              </p>
              <p className="text-[11px] text-slate-500">
                A formal payment acknowledgment and PDF receipt have been sent to <strong>{student.email}</strong> and accounts desk.
              </p>
            </div>

            <div className="flex items-center justify-center gap-3 pt-2">
              <a
                href={api.getReceiptPdfUrl(successReceipt.id)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 text-white rounded-lg text-xs font-bold hover:bg-slate-800 shadow-sm"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download PDF Receipt</span>
              </a>

              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
