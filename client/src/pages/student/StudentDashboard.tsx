import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { StatCard } from '../../components/StatCard';
import { ReceiptModal } from '../../components/ReceiptModal';
import { RealisticPaymentModal } from '../../components/RealisticPaymentModal';
import { AIAssistantWidget } from '../../components/AIAssistantWidget';
import {
  GraduationCap,
  CreditCard,
  Clock,
  Calendar,
  AlertTriangle,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Bot,
  Share2,
  QrCode,
  Layers,
} from 'lucide-react';

export const StudentDashboard: React.FC = () => {
  const [isPayModalOpen, setIsPayModalOpen] = useState(false);
  const [payPlanMode, setPayPlanMode] = useState<'INSTALLMENT' | 'ANNUAL_1_YEAR'>('INSTALLMENT');
  const [selectedReceipt, setSelectedReceipt] = useState<any | null>(null);
  const [parentLinkToast, setParentLinkToast] = useState<string | null>(null);

  const handleShareParentLink = async () => {
    try {
      const res = await api.getParentPayLink();
      const fullUrl = `${window.location.origin}${res.path}`;
      await navigator.clipboard?.writeText(fullUrl).catch(() => {});
      setParentLinkToast(fullUrl);
      setTimeout(() => setParentLinkToast(null), 10000);
    } catch (err: any) {
      alert(err.message || 'Failed to generate Parent Quick-Pay link');
    }
  };

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['studentDashboardData'],
    queryFn: () => api.getStudentDashboard(),
  });

  const student = data?.student;
  const summary = data?.summary;
  const paymentPolicy = data?.paymentPolicy;

  if (isLoading || !student) {
    return <div className="p-8 text-center text-slate-400">Loading student portal...</div>;
  }

  const nextDue = summary?.nextDueInstallment;
  const isOverdue = nextDue && new Date(nextDue.dueDate) < new Date() && nextDue.status !== 'PAID';
  const isCycleLocked = Boolean(paymentPolicy?.isCurrentInstallmentLocked);

  return (
    <div className="p-8 space-y-8 max-w-7xl mx-auto">
      {/* Welcome Banner - Warm Cream & Orange Primary Accent */}
      <div className="bg-[#FFFDF9] rounded-3xl p-6 border border-[#EAE1D3] shadow-soft flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2 text-orange-700 text-xs font-bold mb-1.5">
            <GraduationCap className="w-4 h-4 text-orange-500" />
            <span>{student.course?.name} ({student.course?.code})</span>
          </div>
          <h2 className="text-2xl font-black text-[#181512] tracking-tight">
            Welcome, {student.firstName}!
          </h2>
          <p className="text-xs text-[#6E655D] mt-1">
            Student ID: <span className="font-mono font-bold text-orange-600">{student.rollNumber}</span> •
            Semester {student.currentSemester} • Batch {student.academicYear} • Registered Email: <strong>{student.email}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to={`/verify/no-dues/${student.rollNumber}`}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#DCFCE7] hover:bg-[#BBF7D0] text-[#15803D] border border-[#BBF7D0] font-bold rounded-full text-xs transition-all"
          >
            <QrCode className="w-4 h-4 text-[#16A34A]" />
            <span>No-Dues QR Pass</span>
          </Link>

          <button
            type="button"
            onClick={handleShareParentLink}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#E0F2FE] hover:bg-[#BAE6FD] text-[#0369A1] border border-[#BAE6FD] font-bold rounded-full text-xs transition-all cursor-pointer"
          >
            <Share2 className="w-4 h-4 text-[#0284C7]" />
            <span>Share Parent Pay Link</span>
          </button>

          <button
            onClick={() => {
              setPayPlanMode(isCycleLocked ? 'ANNUAL_1_YEAR' : 'INSTALLMENT');
              setIsPayModalOpen(true);
            }}
            className="ff-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-xs cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>{isCycleLocked ? 'Pay 1-Year Full Fee (UPI / QR)' : 'Pay Fee Online (UPI / Card)'}</span>
          </button>
        </div>
      </div>

      {parentLinkToast && (
        <div className="p-4 bg-[#FFF4EB] border border-orange-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#181512]">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-orange-500 shrink-0" />
            <span>
              <strong>Parent Quick-Pay Link ready (copied!):</strong>{' '}
              <span className="font-mono underline">{parentLinkToast}</span>
            </span>
          </div>
          <a
            href={parentLinkToast}
            target="_blank"
            rel="noreferrer"
            className="ff-btn-primary px-4 py-1.5 text-[11px] shrink-0 text-center"
          >
            Open Parent Checkout →
          </a>
        </div>
      )}

      {/* 3 Metric Cards (Pastel Purple, Green, Blue/Rose) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <StatCard
          title="Total Program Fee"
          value={`₹${(summary?.totalAgreedFee || 0).toLocaleString('en-IN')}`}
          subtitle="Overall academic commitment"
          icon={GraduationCap}
          iconBgColor="bg-[#EDE9FE]"
          iconColor="text-[#6D28D9]"
        />

        <StatCard
          title="Total Fee Paid"
          value={`₹${(summary?.totalPaidFee || 0).toLocaleString('en-IN')}`}
          subtitle="Verified remittances deposited"
          icon={CheckCircle2}
          iconBgColor="bg-[#DCFCE7]"
          iconColor="text-[#15803D]"
          trend={{
            value: `${Math.round(((summary?.totalPaidFee || 0) / (summary?.totalAgreedFee || 1)) * 100)}%`,
            isPositive: true,
            label: 'cleared',
          }}
        />

        <StatCard
          title="Current Remaining Balance"
          value={`₹${(summary?.balanceRemaining || 0).toLocaleString('en-IN')}`}
          subtitle={`${summary?.pendingInstallmentsCount || 0} installments remaining`}
          icon={CreditCard}
          iconBgColor={summary?.balanceRemaining > 0 ? 'bg-[#FEF3C7]' : 'bg-[#DCFCE7]'}
          iconColor={summary?.balanceRemaining > 0 ? 'text-[#B45309]' : 'text-[#15803D]'}
        />
      </div>

      {/* Next Due Date Banner (with 3-Month Lock / 1-Year Annual Notice) */}
      {nextDue && (
        <div
          className={`p-5 rounded-2xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 ${
            isOverdue
              ? 'bg-rose-50/70 border-rose-200'
              : isCycleLocked
              ? 'bg-amber-50/70 border-amber-200'
              : 'bg-slate-50 border-slate-200'
          }`}
        >
          <div className="flex items-center gap-3.5">
            <div
              className={`p-3 rounded-xl ${
                isOverdue
                  ? 'bg-rose-100 text-rose-700'
                  : isCycleLocked
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-slate-200 text-slate-800'
              }`}
            >
              {isOverdue ? <AlertTriangle className="w-6 h-6" /> : <Clock className="w-6 h-6" />}
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                {isOverdue
                  ? 'Overdue Fee Notice'
                  : isCycleLocked
                  ? '3-Month Schedule Active • Next Installment Locked'
                  : 'Next Scheduled Installment'}
              </p>
              <h4 className="text-base font-bold text-slate-900 mt-0.5">{nextDue.title}</h4>
              <p className="text-xs text-slate-600">
                Amount: <span className="font-bold text-slate-900">₹{nextDue.remainingAmount.toLocaleString('en-IN')}</span> •
                Next Payment Date: <span className="font-mono font-semibold">{new Date(nextDue.dueDate).toLocaleDateString('en-IN')}</span>
                {(nextDue.lateFine || 0) > 0 && (
                  <span className="ml-2 text-rose-600 font-bold">
                    • Late Fine: ₹{nextDue.lateFine.toLocaleString('en-IN')}
                  </span>
                )}
              </p>
              {isCycleLocked && (
                <p className="text-[11px] text-amber-800 font-semibold mt-1">
                  Next semester/installment unlocks after the 3-month cycle, OR you can pay the 1-Year Full Fee now.
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {isCycleLocked ? (
              <button
                onClick={() => {
                  setPayPlanMode('ANNUAL_1_YEAR');
                  setIsPayModalOpen(true);
                }}
                className="ff-btn-primary px-5 py-2.5 text-xs cursor-pointer"
              >
                Pay 1-Year Fee (₹{Number(paymentPolicy?.annualOneYearAmount || 0).toLocaleString('en-IN')})
              </button>
            ) : (
              <button
                onClick={() => {
                  setPayPlanMode('INSTALLMENT');
                  setIsPayModalOpen(true);
                }}
                className="ff-btn-primary px-5 py-2.5 text-xs cursor-pointer"
              >
                Pay Now (₹{nextDue.remainingAmount.toLocaleString('en-IN')})
              </button>
            )}
          </div>
        </div>
      )}

      {/* Fee Breakdown Heads Strip */}
      <div className="bg-[#FFFDF9] rounded-3xl border border-[#EAE1D3] shadow-soft p-5">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-orange-500" />
            <h3 className="text-sm font-bold text-[#181512]">Academic Fee Heads Breakdown</h3>
          </div>
          <span className="text-[11px] font-bold text-orange-700 bg-[#FFF4EB] border border-orange-200 px-3 py-0.5 rounded-full">
            {student.course?.code} · Sem {student.currentSemester}
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
          <div className="p-3 bg-[#FAF6EF] rounded-2xl border border-[#EAE1D3]">
            <span className="text-[10px] text-[#6E655D] block">Tuition / Sem</span>
            <span className="font-bold text-[#181512]">
              ₹{Number(student.course?.semesterFee || 0).toLocaleString('en-IN')}
            </span>
          </div>
          <div className="p-3 bg-[#FAF6EF] rounded-2xl border border-[#EAE1D3]">
            <span className="text-[10px] text-[#6E655D] block">Admission (One-Time)</span>
            <span className="font-bold text-[#181512]">
              ₹{Number(student.course?.admissionFee || 0).toLocaleString('en-IN')}
            </span>
          </div>
          <div className="p-3 bg-[#FAF6EF] rounded-2xl border border-[#EAE1D3]">
            <span className="text-[10px] text-[#6E655D] block">Exam &amp; Library / Sem</span>
            <span className="font-bold text-[#181512]">
              ₹{Number((student.course?.examFeePerSem || 0) + (student.course?.libraryFeePerSem || 0)).toLocaleString('en-IN')}
            </span>
          </div>
          <div className="p-3 bg-[#EDE9FE]/50 rounded-2xl border border-[#DDD6FE]">
            <span className="text-[10px] text-[#6D28D9] block">Hostel / Sem</span>
            <span className="font-bold text-[#5B21B6]">
              {student.hostelOpted
                ? `₹${Number(student.course?.hostelFeePerSem || 18000).toLocaleString('en-IN')}`
                : 'Not Opted'}
            </span>
          </div>
          <div className="p-3 bg-[#E0F2FE]/60 rounded-2xl border border-[#BAE6FD]">
            <span className="text-[10px] text-[#0369A1] block">Transport / Bus</span>
            <span className="font-bold text-[#075985]">
              {student.transportOpted
                ? `₹${Number(student.busFeePerSem || 6000).toLocaleString('en-IN')}`
                : 'Not Opted'}
            </span>
          </div>
          <div className="p-3 bg-[#DCFCE7]/70 rounded-2xl border border-[#BBF7D0]">
            <span className="text-[10px] text-[#15803D] block">Caution Deposit</span>
            <span className="font-bold text-[#166534]">
              ₹{Number(student.course?.cautionDeposit ?? 2500).toLocaleString('en-IN')} (Refundable)
            </span>
          </div>
        </div>
      </div>

      {/* AI Assistant & Polisher Widget */}
      <AIAssistantWidget student={student} />

      {/* Official Reminders & SendGrid Notice Log */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6">
        <div className="mb-4">
          <h3 className="text-sm font-bold text-slate-900">Official Notices & Email Alerts</h3>
          <p className="text-xs text-slate-500">Communications dispatched to your registered email</p>
        </div>

        <div className="space-y-3">
          {(student.reminders || []).length === 0 ? (
            <div className="p-6 text-center text-slate-400 text-xs">
              <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
              <p>No overdue notices or pending warnings. Your profile is in good standing.</p>
            </div>
          ) : (
            (student.reminders || []).map((rem: any) => (
              <div
                key={rem.id}
                className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs space-y-1"
              >
                <div className="flex items-center justify-between font-bold text-slate-900">
                  <span>{rem.title}</span>
                  <span className="text-[10px] bg-slate-200 text-slate-800 px-1.5 py-0.2 rounded font-semibold">
                    via SendGrid
                  </span>
                </div>
                <p className="text-slate-600 text-[11px]">{rem.message}</p>
                <p className="text-[10px] text-slate-400 font-mono">
                  Due Date: {new Date(rem.dueDate).toLocaleDateString('en-IN')}
                </p>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Real-Life Payment Gateway Modal */}
      <RealisticPaymentModal
        isOpen={isPayModalOpen}
        onClose={() => setIsPayModalOpen(false)}
        student={student}
        paymentPolicy={paymentPolicy}
        defaultPlan={payPlanMode}
        defaultInstallmentId={nextDue?.id}
        defaultAmount={nextDue?.remainingAmount || student.balanceRemaining}
        onPaymentSuccess={(newReceipt) => {
          refetch();
          if (newReceipt?.id) {
            api.getReceiptById(newReceipt.id).then(setSelectedReceipt);
          }
        }}
      />

      {/* Receipt Modal */}
      <ReceiptModal
        receipt={selectedReceipt}
        onClose={() => setSelectedReceipt(null)}
      />
    </div>
  );
};
