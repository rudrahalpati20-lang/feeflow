import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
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
  FileText,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Download,
  Bot,
} from 'lucide-react';

export const StudentDashboard: React.FC = () => {
  const [isPayModalOpen, setIsPayModalOpen] = useState(false);
  const [selectedReceipt, setSelectedReceipt] = useState<any | null>(null);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['studentDashboardData'],
    queryFn: () => api.getStudentDashboard(),
  });

  const student = data?.student;
  const summary = data?.summary;

  if (isLoading || !student) {
    return <div className="p-8 text-center text-slate-400">Loading student portal...</div>;
  }

  const nextDue = summary?.nextDueInstallment;
  const isOverdue = nextDue && new Date(nextDue.dueDate) < new Date() && nextDue.status !== 'PAID';

  return (
    <div className="p-8 space-y-8 max-w-7xl mx-auto">
      {/* Welcome Banner - Modern Indigo & Slate FinTech */}
      <div className="bg-gradient-to-r from-white via-white to-indigo-50/60 rounded-2xl p-6 border border-indigo-100 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2 text-indigo-700 text-xs font-semibold mb-1.5">
            <GraduationCap className="w-4 h-4 text-indigo-600" />
            <span>{student.course?.name} ({student.course?.code})</span>
          </div>
          <h2 className="text-2xl font-black text-slate-900 tracking-tight">
            Welcome, {student.firstName}!
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Student ID: <span className="font-mono font-bold text-indigo-700">{student.rollNumber}</span> •
            Semester {student.currentSemester} • Batch {student.academicYear} • Registered Email: <strong>{student.email}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => setIsPayModalOpen(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white font-bold rounded-xl text-xs shadow-md shadow-indigo-500/20 transition-all hover:scale-102 cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-emerald-300" />
            <span>Pay Fee Online (UPI / Card)</span>
          </button>
        </div>
      </div>

      {/* 3 Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <StatCard
          title="Total Program Fee"
          value={`₹${(summary?.totalAgreedFee || 0).toLocaleString('en-IN')}`}
          subtitle="Overall academic commitment"
          icon={GraduationCap}
          iconBgColor="bg-slate-100"
          iconColor="text-slate-800"
        />

        <StatCard
          title="Total Fee Paid"
          value={`₹${(summary?.totalPaidFee || 0).toLocaleString('en-IN')}`}
          subtitle="Verified remittances deposited"
          icon={CheckCircle2}
          iconBgColor="bg-emerald-50"
          iconColor="text-emerald-700"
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
          iconBgColor={summary?.balanceRemaining > 0 ? 'bg-rose-50' : 'bg-slate-100'}
          iconColor={summary?.balanceRemaining > 0 ? 'text-rose-700' : 'text-slate-700'}
        />
      </div>

      {/* Next Due Date Banner */}
      {nextDue && (
        <div
          className={`p-5 rounded-2xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 ${
            isOverdue
              ? 'bg-rose-50/70 border-rose-200'
              : 'bg-slate-50 border-slate-200'
          }`}
        >
          <div className="flex items-center gap-3.5">
            <div
              className={`p-3 rounded-xl ${
                isOverdue ? 'bg-rose-100 text-rose-700' : 'bg-slate-200 text-slate-800'
              }`}
            >
              {isOverdue ? <AlertTriangle className="w-6 h-6" /> : <Clock className="w-6 h-6" />}
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                {isOverdue ? 'Overdue Fee Notice' : 'Next Scheduled Installment'}
              </p>
              <h4 className="text-base font-bold text-slate-900 mt-0.5">{nextDue.title}</h4>
              <p className="text-xs text-slate-600">
                Amount: <span className="font-bold text-slate-900">₹{nextDue.remainingAmount.toLocaleString('en-IN')}</span> •
                Deadline: <span className="font-mono font-semibold">{new Date(nextDue.dueDate).toLocaleDateString('en-IN')}</span>
              </p>
            </div>
          </div>

          <button
            onClick={() => setIsPayModalOpen(true)}
            className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 transition-all shadow-xs"
          >
            Pay Now (₹{nextDue.remainingAmount.toLocaleString('en-IN')})
          </button>
        </div>
      )}

      {/* AI Assistant & Polisher Widget */}
      <AIAssistantWidget student={student} />

      {/* Recent Receipts & Notices Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Receipts */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">My Fee Receipts</h3>
              <p className="text-xs text-slate-500">Download or print verified PDF receipts</p>
            </div>
            <span className="text-xs font-semibold text-slate-700">
              {student.receipts?.length || 0} Receipts
            </span>
          </div>

          <div className="space-y-3">
            {(student.receipts || []).length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">No receipts recorded yet.</p>
            ) : (
              (student.receipts || []).map((r: any) => (
                <div
                  key={r.id}
                  className="p-3.5 bg-slate-50 hover:bg-slate-100/70 rounded-xl border border-slate-200 flex items-center justify-between transition-colors text-xs"
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-white border border-slate-200 text-slate-800">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="font-mono font-bold text-slate-900">{r.receiptNumber}</p>
                      <p className="text-[11px] text-slate-500">
                        {new Date(r.issuedAt).toLocaleDateString('en-IN')} • {r.paymentMethod}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="font-bold text-emerald-700">
                      ₹{r.amountPaid.toLocaleString('en-IN')}
                    </span>
                    <button
                      onClick={() => setSelectedReceipt({ ...r, student })}
                      className="px-2.5 py-1 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
                    >
                      View
                    </button>
                    <a
                      href={api.getReceiptPdfUrl(r.id)}
                      target="_blank"
                      rel="noreferrer"
                      className="p-1 text-slate-600 hover:text-slate-900"
                      title="Download PDF"
                    >
                      <Download className="w-4 h-4" />
                    </a>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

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
      </div>

      {/* Real-Life Payment Gateway Modal */}
      <RealisticPaymentModal
        isOpen={isPayModalOpen}
        onClose={() => setIsPayModalOpen(false)}
        student={student}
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
