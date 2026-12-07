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
  paymentPolicy?: any;
  defaultPlan?: 'INSTALLMENT' | 'ANNUAL_1_YEAR';
  defaultInstallmentId?: string;
  defaultAmount?: number;
  onPaymentSuccess: (receipt: any) => void;
}

export const RealisticPaymentModal: React.FC<RealisticPaymentModalProps> = ({
  isOpen,
  onClose,
  student,
  paymentPolicy,
  defaultPlan,
  defaultInstallmentId,
  defaultAmount,
  onPaymentSuccess,
}) => {
  const [method, setMethod] = useState<'UPI' | 'CARD' | 'NET_BANKING'>('UPI');
  const [paymentPlan, setPaymentPlan] = useState<'INSTALLMENT' | 'ANNUAL_1_YEAR'>('INSTALLMENT');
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

  // Live QR Scan-to-Pay Session (Phone-gated simulated payment)
  const [qrSession, setQrSession] = useState<any | null>(null);
  const [qrStatus, setQrStatus] = useState<'CREATING' | 'WAITING' | 'SCANNED' | 'PAID' | 'EXPIRED'>('CREATING');
  const [lanIp, setLanIp] = useState<string>('localhost');
  const [publicOrigin, setPublicOrigin] = useState<string>('');

  // Stages: 'INPUT' -> 'PROCESSING' -> 'SUCCESS'
  const [stage, setStage] = useState<'INPUT' | 'PROCESSING' | 'SUCCESS'>('INPUT');
  const [processStep, setProcessStep] = useState(0);
  const [successReceipt, setSuccessReceipt] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);

  const initializedForOpen = React.useRef(false);

  useEffect(() => {
    if (!isOpen) {
      initializedForOpen.current = false;
      return;
    }
    if (student && !initializedForOpen.current) {
      initializedForOpen.current = true;
      setStage('INPUT');
      setError(null);
      setSuccessReceipt(null);
      setCardName(`${student.firstName} ${student.lastName}`);
      setVpa(`${student.rollNumber?.toLowerCase()}@upi`);

      const instLocked = Boolean(paymentPolicy?.isCurrentInstallmentLocked);
      const initialPlan: 'INSTALLMENT' | 'ANNUAL_1_YEAR' =
        defaultPlan === 'ANNUAL_1_YEAR' || instLocked ? 'ANNUAL_1_YEAR' : 'INSTALLMENT';
      setPaymentPlan(initialPlan);

      const annualAmt = paymentPolicy?.annualOneYearAmount || student.balanceRemaining || 25000;
      const instAmt =
        defaultAmount || paymentPolicy?.unlockedInstallmentAmount || student.balanceRemaining || 25000;
      const targetAmount = initialPlan === 'ANNUAL_1_YEAR' ? annualAmt : instAmt;
      setAmount(String(targetAmount));

      if (defaultInstallmentId) {
        setInstallmentId(defaultInstallmentId);
      } else if (paymentPolicy?.currentInstallmentId) {
        setInstallmentId(paymentPolicy.currentInstallmentId);
      } else {
        const pending = student.installments?.find((i: any) => i.status !== 'PAID');
        if (pending) setInstallmentId(pending.id);
      }
    }
  }, [isOpen, student, paymentPolicy, defaultPlan, defaultAmount, defaultInstallmentId]);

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

  // Initialize Live QR Scan Session whenever QR / UPI tab opens
  const initQrSession = async () => {
    if (!student) return;
    setQrStatus('CREATING');
    setUpiTimer(300);
    try {
      const suggested = Number(amount || defaultAmount || student.balanceRemaining || 10000);
      const res = await api.createQrSession({
        studentId: student.id,
        installmentId: installmentId || undefined,
        suggestedAmount: suggested > 0 ? suggested : 1000,
      });
      setQrSession(res.session);
      setLanIp(res.lanIp || 'localhost');
      setPublicOrigin(res.publicOrigin || '');
      setQrStatus('WAITING');
    } catch {
      setQrStatus('EXPIRED');
    }
  };

  useEffect(() => {
    if (isOpen && student && method === 'UPI' && stage === 'INPUT') {
      initQrSession();
    } else if (!isOpen) {
      setQrSession(null);
      setQrStatus('CREATING');
    }
  }, [isOpen, student?.id, method]);

  // Poll QR Session every 1.5s to detect Phone Scan & Mobile Amount Confirmation
  useEffect(() => {
    if (!isOpen || method !== 'UPI' || stage !== 'INPUT' || !qrSession?.token) return;
    const poller = setInterval(async () => {
      try {
        const res = await api.getQrSession(qrSession.token);
        if (res.publicOrigin) setPublicOrigin(res.publicOrigin);
        if (res.status === 'SCANNED') {
          setQrStatus('SCANNED');
        } else if (res.status === 'EXPIRED') {
          setQrStatus('EXPIRED');
        } else if (res.status === 'PAID' && res.receipt) {
          setQrStatus('PAID');
          setSuccessReceipt(res.receipt);
          setStage('SUCCESS');
          onPaymentSuccess(res.receipt);
          confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
        }
      } catch {
        // Ignore transient poll error
      }
    }, 1500);
    return () => clearInterval(poller);
  }, [isOpen, method, stage, qrSession?.token]);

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
        installmentId: paymentPlan === 'ANNUAL_1_YEAR' ? undefined : installmentId || undefined,
        paymentPlan,
        transactionRef: generatedRef,
        notes:
          paymentPlan === 'ANNUAL_1_YEAR'
            ? `1-Year Annual Fee via CampusPay Gateway (${method})`
            : `Verified via CampusPay Online Gateway (${method})`,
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
      <div className="bg-[#FFFDF9] rounded-3xl shadow-elevated max-w-xl w-full border border-[#EAE1D3] overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Top Header */}
        <div className="bg-[#121110] px-6 py-4 flex items-center justify-between text-white border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-orange-500/20 border border-orange-500/30 flex items-center justify-center text-orange-400">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-sm tracking-tight text-white">CampusPay Secure Gateway</h3>
                <span className="text-[10px] bg-orange-500/20 text-orange-300 px-2 py-0.5 rounded-full font-semibold border border-orange-500/30">
                  256-bit Encrypted
                </span>
              </div>
              <p className="text-[11px] text-white/60">Institutional Higher Education Payment Gateway</p>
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

            {/* 3-Month Installment Lock vs 1-Year Full Fee Plan Selector */}
            {paymentPolicy && (
              <div className="space-y-2">
                {paymentPolicy.isCurrentInstallmentLocked && paymentPolicy.lockReason && (
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-[11px] font-semibold text-amber-900 flex items-center gap-2">
                    <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>{paymentPolicy.lockReason}</span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={Boolean(paymentPolicy.isCurrentInstallmentLocked)}
                    onClick={() => {
                      setPaymentPlan('INSTALLMENT');
                      setAmount(
                        String(
                          defaultAmount ||
                            paymentPolicy.unlockedInstallmentAmount ||
                            student.balanceRemaining ||
                            0
                        )
                      );
                    }}
                    className={`p-2.5 rounded-2xl border text-left text-xs transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                      paymentPlan === 'INSTALLMENT'
                        ? 'border-orange-500 bg-[#FFF4EB] text-[#181512] font-bold'
                        : 'border-[#EAE1D3] bg-[#FFFDF9] text-[#575049]'
                    }`}
                  >
                    <span className="block font-bold">Current Installment</span>
                    <span className="text-[10px] text-slate-500">
                      {paymentPolicy.isCurrentInstallmentLocked
                        ? `Locked (${
                            paymentPolicy.unlockDate
                              ? new Date(paymentPolicy.unlockDate).toLocaleDateString('en-IN')
                              : '3-Mo Wait'
                          })`
                        : `Unlocked: ₹${Number(
                            paymentPolicy.unlockedInstallmentAmount || 0
                          ).toLocaleString('en-IN')}`}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPaymentPlan('ANNUAL_1_YEAR');
                      setAmount(
                        String(paymentPolicy.annualOneYearAmount || student.balanceRemaining || 0)
                      );
                    }}
                    className={`p-2.5 rounded-2xl border text-left text-xs transition-all cursor-pointer ${
                      paymentPlan === 'ANNUAL_1_YEAR'
                        ? 'border-orange-500 bg-[#FFF4EB] text-[#181512] font-bold'
                        : 'border-[#EAE1D3] bg-[#FFFDF9] text-[#575049]'
                    }`}
                  >
                    <span className="block font-bold">1-Year Annual Fee (2 Sems)</span>
                    <span className="text-[10px] text-emerald-700 font-semibold">
                      Pay Full Year: ₹
                      {Number(
                        paymentPolicy.annualOneYearAmount || student.balanceRemaining || 0
                      ).toLocaleString('en-IN')}
                    </span>
                  </button>
                </div>
              </div>
            )}

            {/* Amount Input & Quick Toggles */}
            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-xs font-semibold text-slate-700">Enter Payment Amount (INR) *</label>
                {paymentPlan !== 'ANNUAL_1_YEAR' && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setAmount(
                          String(
                            paymentPolicy?.unlockedInstallmentAmount || student.balanceRemaining || 0
                          )
                        )
                      }
                      className="text-[11px] text-slate-700 hover:text-slate-900 font-medium underline"
                    >
                      Unlocked Due
                    </button>
                    <span className="text-slate-300">|</span>
                    <button
                      type="button"
                      onClick={() => setAmount('10000')}
                      className="text-[11px] text-slate-500 hover:text-slate-800"
                    >
                      ₹10k
                    </button>
                  </div>
                )}
              </div>
              <div className="relative">
                <span className="absolute left-3 top-2.5 text-slate-400 font-bold text-sm">₹</span>
                <input
                  type="number"
                  step="any"
                  min="1"
                  readOnly={paymentPlan === 'ANNUAL_1_YEAR'}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full pl-8 pr-3 py-2 text-sm rounded-full border border-[#D8CCBA] focus:outline-none focus:ring-2 focus:ring-orange-500 font-bold text-[#181512] read-only:bg-[#F3ECE1]"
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
                  className={`p-3 rounded-2xl border flex flex-col items-center gap-1.5 text-xs font-semibold transition-all cursor-pointer ${
                    method === 'UPI'
                      ? 'border-[#121110] bg-[#121110] text-white shadow-sm'
                      : 'border-[#EAE1D3] bg-[#FFFDF9] text-[#575049] hover:bg-[#F3ECE1]'
                  }`}
                >
                  <QrCode className="w-4 h-4" />
                  <span>UPI / QR Code</span>
                </button>

                <button
                  type="button"
                  onClick={() => setMethod('CARD')}
                  className={`p-3 rounded-2xl border flex flex-col items-center gap-1.5 text-xs font-semibold transition-all cursor-pointer ${
                    method === 'CARD'
                      ? 'border-[#121110] bg-[#121110] text-white shadow-sm'
                      : 'border-[#EAE1D3] bg-[#FFFDF9] text-[#575049] hover:bg-[#F3ECE1]'
                  }`}
                >
                  <CreditCard className="w-4 h-4" />
                  <span>Debit / Credit Card</span>
                </button>

                <button
                  type="button"
                  onClick={() => setMethod('NET_BANKING')}
                  className={`p-3 rounded-2xl border flex flex-col items-center gap-1.5 text-xs font-semibold transition-all cursor-pointer ${
                    method === 'NET_BANKING'
                      ? 'border-[#121110] bg-[#121110] text-white shadow-sm'
                      : 'border-[#EAE1D3] bg-[#FFFDF9] text-[#575049] hover:bg-[#F3ECE1]'
                  }`}
                >
                  <Building2 className="w-4 h-4" />
                  <span>Net Banking</span>
                </button>
              </div>
            </div>

            {/* TAB 1: LIVE MOBILE QR SCAN-TO-PAY (NO DIRECT BYPASS, ZERO REAL MONEY) */}
            {method === 'UPI' && (
              <div className="bg-[#FAF6EF] rounded-2xl p-4 border border-[#EAE1D3] space-y-3">
                {(() => {
                  const host =
                    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') &&
                    lanIp &&
                    lanIp !== 'localhost'
                      ? lanIp
                      : window.location.hostname;
                  const portPart = window.location.port ? `:${window.location.port}` : '';
                  const qrScanUrl = qrSession?.token
                    ? publicOrigin
                      ? `${publicOrigin}/qr-pay/${qrSession.token}`
                      : `${window.location.protocol}//${host}${portPart}/qr-pay/${qrSession.token}`
                    : '';

                  return (
                    <div className="flex flex-col sm:flex-row items-center gap-4">
                      <div className="bg-white p-3 rounded-2xl border-2 border-orange-200 shadow-xs shrink-0 text-center">
                        {qrScanUrl ? (
                          <img
                            src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(
                              qrScanUrl
                            )}`}
                            alt="Scan QR from Phone"
                            className="w-32 h-32 mx-auto rounded-lg"
                          />
                        ) : (
                          <div className="w-32 h-32 flex items-center justify-center text-xs text-slate-400">
                            Generating QR...
                          </div>
                        )}
                        <span className="text-[10px] font-bold text-orange-600 mt-1.5 block">
                          Scan with Phone Camera
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono block">
                          Expires in {formatTimer(upiTimer)}
                        </span>
                      </div>

                      <div className="space-y-2.5 text-xs flex-1 w-full">
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FEF3C7] border border-[#FDE68A] text-[10px] font-black text-[#B45309] uppercase">
                          <span>Demo Scan-to-Pay • Zero Real Money</span>
                        </div>

                        <p className="text-xs font-bold text-[#181512]">
                          Scan karne ke baad phone par amount daal kar Pay karein
                        </p>

                        <div
                          className={`p-3 rounded-2xl border text-xs font-semibold flex items-center gap-2 ${
                            qrStatus === 'SCANNED'
                              ? 'bg-[#FFF4EB] border-orange-300 text-orange-900'
                              : qrStatus === 'EXPIRED'
                              ? 'bg-rose-50 border-rose-200 text-rose-800'
                              : 'bg-white border-[#EAE1D3] text-[#575049]'
                          }`}
                        >
                          <Smartphone
                            className={`w-4 h-4 shrink-0 ${
                              qrStatus === 'SCANNED' ? 'text-orange-600 animate-bounce' : 'text-orange-500'
                            }`}
                          />
                          <span>
                            {qrStatus === 'CREATING' && 'Initializing QR session...'}
                            {qrStatus === 'WAITING' && 'Waiting for phone QR scan... (Payment gated until scanned)'}
                            {qrStatus === 'SCANNED' && 'QR Scanned on Phone! Waiting for amount confirmation on phone...'}
                            {qrStatus === 'EXPIRED' && 'QR expired — click Refresh QR below.'}
                          </span>
                        </div>

                        {qrScanUrl && (
                          <div className="flex items-center justify-between gap-2 bg-white border border-[#EAE1D3] rounded-full px-3.5 py-2 text-[10px]">
                            <span className="font-mono text-[#6E655D] truncate">{qrScanUrl}</span>
                            <button
                              type="button"
                              onClick={() => initQrSession()}
                              className="shrink-0 font-bold text-orange-600 hover:underline cursor-pointer"
                            >
                              New QR
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}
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
                {method === 'UPI' ? (
                  <span className="px-4 py-2 text-xs font-bold text-orange-700 bg-[#FFF4EB] border border-orange-200 rounded-full">
                    Complete payment on phone after QR scan
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={handleExecutePayment}
                    className="ff-btn-primary px-5 py-2 text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>Pay ₹{Number(amount || 0).toLocaleString('en-IN')}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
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
