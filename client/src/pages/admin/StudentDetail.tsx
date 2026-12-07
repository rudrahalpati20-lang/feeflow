import React, { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { StatusBadge } from '../../components/Badge';
import { Pagination } from '../../components/Pagination';
import { RecordPaymentModal } from '../../components/RecordPaymentModal';
import { ReceiptModal } from '../../components/ReceiptModal';
import {
  ArrowLeft,
  User,
  GraduationCap,
  Phone,
  Mail,
  MapPin,
  Calendar,
  CreditCard,
  FileText,
  Clock,
  ShieldCheck,
  Bell,
  CheckCircle2,
  Share2,
  QrCode,
} from 'lucide-react';

export const StudentDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);
  const [selectedReceipt, setSelectedReceipt] = useState<any | null>(null);
  const [reminderMessage, setReminderMessage] = useState<string | null>(null);
  const [instPage, setInstPage] = useState(1);
  const [payPage, setPayPage] = useState(1);
  const instLimit = 6;
  const payLimit = 5;

  const { data: student, isLoading, refetch } = useQuery({
    queryKey: ['studentDetail', id],
    queryFn: () => api.getStudentById(id!),
    enabled: !!id,
  });

  const handleSendReminder = async () => {
    if (!student) return;
    try {
      await api.sendReminder({
        studentId: student.id,
        channel: 'EMAIL',
      });
      setReminderMessage('Fee reminder notification dispatched successfully!');
      setTimeout(() => setReminderMessage(null), 4000);
      refetch();
    } catch (err: any) {
      alert(err.message || 'Failed to send reminder');
    }
  };

  const handleCopyParentPayLink = async () => {
    if (!student) return;
    try {
      const res = await api.getParentPayLink(student.id);
      const fullUrl = `${window.location.origin}${res.path}`;
      await navigator.clipboard?.writeText(fullUrl).catch(() => {});
      setReminderMessage(`Parent Quick-Pay Link copied: ${fullUrl}`);
      setTimeout(() => setReminderMessage(null), 5000);
    } catch (err: any) {
      alert(err.message || 'Could not generate Parent Pay Link');
    }
  };

  const handleWaiveLateFine = async (installmentId: string) => {
    try {
      const res = await api.waiveLateFine(installmentId, 'Principal Discretionary Waiver');
      setReminderMessage(res.message);
      setTimeout(() => setReminderMessage(null), 4000);
      refetch();
    } catch (err: any) {
      alert(err.message || 'Failed to waive late fine');
    }
  };

  if (isLoading || !student) {
    return <div className="p-8 text-center text-slate-400">Loading student dossier...</div>;
  }

  return (
    <div className="p-8 space-y-8 max-w-7xl mx-auto">
      {/* Top Breadcrumb & Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <Link
          to="/admin/students"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Students Directory</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to={`/verify/no-dues/${student.rollNumber}`}
            target="_blank"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#DCFCE7] text-[#15803D] hover:bg-[#BBF7D0] rounded-full text-xs font-bold transition-colors border border-[#BBF7D0]"
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>No-Dues Pass</span>
          </Link>

          <button
            onClick={handleCopyParentPayLink}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#E0F2FE] text-[#0369A1] hover:bg-[#BAE6FD] rounded-full text-xs font-bold transition-colors border border-[#BAE6FD] cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Parent Pay Link</span>
          </button>

          <button
            onClick={handleSendReminder}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#EDE9FE] text-[#6D28D9] hover:bg-[#DDD6FE] rounded-full text-xs font-bold transition-colors border border-[#DDD6FE] cursor-pointer"
          >
            <Bell className="w-3.5 h-3.5" />
            <span>Send Fee Reminder</span>
          </button>

          <button
            onClick={() => setIsPaymentOpen(true)}
            className="ff-btn-primary inline-flex items-center gap-1.5 px-5 py-2.5 text-xs cursor-pointer"
          >
            <CreditCard className="w-4 h-4" />
            <span>Record Payment</span>
          </button>
        </div>
      </div>

      {reminderMessage && (
        <div className="p-3 bg-purple-50 border border-purple-200 text-purple-800 text-xs rounded-xl flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-purple-600" />
          <span>{reminderMessage}</span>
        </div>
      )}

      {/* Student Profile Card & Summary Metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Profile Card */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 space-y-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-orange-500 text-white flex items-center justify-center font-bold text-xl shadow-md">
              {student.firstName.charAt(0)}
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900 leading-tight">
                {student.firstName} {student.lastName}
              </h2>
              <p className="text-xs text-slate-500 font-mono mt-0.5">
                {student.rollNumber} • {student.admissionNumber}
              </p>
              <div className="mt-1.5">
                <StatusBadge status={student.feeStatus} />
              </div>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4 space-y-2 text-xs">
            <div className="flex items-center gap-2.5 text-slate-600">
              <GraduationCap className="w-4 h-4 text-slate-700 shrink-0" />
              <span>{student.course?.name} ({student.course?.code})</span>
            </div>
            <div className="flex items-center gap-2.5 text-slate-600">
              <Calendar className="w-4 h-4 text-slate-700 shrink-0" />
              <span>Semester {student.currentSemester} • Batch {student.academicYear}</span>
            </div>
            <div className="flex items-center gap-2.5 text-slate-600">
              <Mail className="w-4 h-4 text-slate-700 shrink-0" />
              <span>{student.email}</span>
            </div>
            <div className="flex items-center gap-2.5 text-slate-600">
              <Phone className="w-4 h-4 text-slate-700 shrink-0" />
              <span>{student.phone}</span>
            </div>
            {student.address && (
              <div className="flex items-start gap-2.5 text-slate-600">
                <MapPin className="w-4 h-4 text-slate-700 shrink-0 mt-0.5" />
                <span>{student.address}</span>
              </div>
            )}
          </div>

          <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 text-xs">
            <span className="font-semibold text-slate-700 block mb-1">Guardian Details:</span>
            <p className="text-slate-600 font-medium">{student.guardianName} ({student.guardianRelation || 'Parent'})</p>
            <p className="text-slate-500 mt-0.5">{student.guardianPhone}</p>
          </div>
        </div>

        {/* Financial Ledger Overview */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 lg:col-span-2 flex flex-col justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900 mb-1">Financial Fee Summary</h3>
            <p className="text-xs text-slate-500 mb-6">Course agreed total fee vs collections ledger</p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                <span className="text-xs text-slate-500 font-medium block">Total Agreed Fee</span>
                <span className="text-xl font-bold text-slate-900 mt-1 block">
                  ₹{student.totalAgreedFee.toLocaleString('en-IN')}
                </span>
                <span className="text-[11px] text-slate-400">Total Program Cost</span>
              </div>

              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-100">
                <span className="text-xs text-emerald-700 font-medium block">Total Paid Fee</span>
                <span className="text-xl font-bold text-emerald-700 mt-1 block">
                  ₹{(student.totalPaid || 0).toLocaleString('en-IN')}
                </span>
                <span className="text-[11px] text-emerald-600">Verified Collections</span>
              </div>

              <div className="p-4 rounded-xl bg-rose-50 border border-rose-100">
                <span className="text-xs text-rose-700 font-medium block">Remaining Balance</span>
                <span className="text-xl font-bold text-rose-700 mt-1 block">
                  ₹{(student.balanceRemaining || 0).toLocaleString('en-IN')}
                </span>
                <span className="text-[11px] text-rose-600">Outstanding Due</span>
              </div>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="mt-6 pt-4 border-t border-slate-100">
            <div className="flex justify-between text-xs font-semibold text-slate-700 mb-2">
              <span>Fee Completion Progress</span>
              <span>
                {Math.round(((student.totalPaid || 0) / (student.totalAgreedFee || 1)) * 100)}% Paid
              </span>
            </div>
            <div className="w-full bg-slate-100 h-3 rounded-full overflow-hidden">
              <div
                className="bg-emerald-500 h-full rounded-full transition-all duration-500"
                style={{
                  width: `${Math.min(
                    100,
                    Math.round(((student.totalPaid || 0) / (student.totalAgreedFee || 1)) * 100)
                  )}%`,
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Installment Schedule & Ledger */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900">Installment Fee Schedule</h3>
            <p className="text-xs text-slate-500">Scheduled payment breakdowns and due dates</p>
          </div>
          <span className="text-xs font-semibold text-slate-500">
            {student.installments?.length || 0} Installments
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 uppercase font-semibold border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-4">Installment Title</th>
                <th className="py-2.5 px-4">Semester</th>
                <th className="py-2.5 px-4">Due Date</th>
                <th className="py-2.5 px-4">Amount</th>
                <th className="py-2.5 px-4">Paid</th>
                <th className="py-2.5 px-4">Remaining</th>
                <th className="py-2.5 px-4">Late Fine</th>
                <th className="py-2.5 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(student.installments || [])
                .slice((instPage - 1) * instLimit, instPage * instLimit)
                .map((inst: any) => (
                <tr key={inst.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3 px-4 font-semibold text-slate-800">{inst.title}</td>
                  <td className="py-3 px-4 text-slate-600">Semester {inst.semesterNumber}</td>
                  <td className="py-3 px-4 text-slate-600 font-mono">
                    {new Date(inst.dueDate).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </td>
                  <td className="py-3 px-4 font-bold text-slate-900">₹{inst.amount.toLocaleString('en-IN')}</td>
                  <td className="py-3 px-4 font-semibold text-emerald-600">₹{inst.paidAmount.toLocaleString('en-IN')}</td>
                  <td className="py-3 px-4 font-bold text-rose-600">₹{inst.remainingAmount.toLocaleString('en-IN')}</td>
                  <td className="py-3 px-4">
                    {(inst.lateFine || 0) > 0 ? (
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-amber-700">₹{inst.lateFine.toLocaleString('en-IN')}</span>
                        <button
                          type="button"
                          onClick={() => handleWaiveLateFine(inst.id)}
                          className="px-2 py-0.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded text-[10px] font-bold cursor-pointer"
                        >
                          Waive
                        </button>
                      </div>
                    ) : (
                      <span className="text-[11px] text-slate-400">
                        {inst.lateFineNote?.startsWith('Waived') ? 'Waived' : '₹0'}
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <StatusBadge status={inst.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination
          currentPage={instPage}
          totalPages={Math.max(1, Math.ceil((student.installments?.length || 0) / instLimit))}
          totalItems={student.installments?.length || 0}
          limit={instLimit}
          onPageChange={setInstPage}
        />
      </div>

      {/* Payment History & Receipts */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100">
          <h3 className="text-base font-bold text-slate-900">Payment History & Receipts</h3>
          <p className="text-xs text-slate-500">Past transactions and printable receipts</p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 uppercase font-semibold border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-4">Date</th>
                <th className="py-2.5 px-4">Amount</th>
                <th className="py-2.5 px-4">Payment Method</th>
                <th className="py-2.5 px-4">Transaction Ref</th>
                <th className="py-2.5 px-4">Recorded By</th>
                <th className="py-2.5 px-4 text-right">Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(student.payments || []).length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-400">
                    No payment transactions recorded yet.
                  </td>
                </tr>
              ) : (
                (student.payments || [])
                  .slice((payPage - 1) * payLimit, payPage * payLimit)
                  .map((p: any) => (
                  <tr key={p.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4 text-slate-600">
                      {new Date(p.paymentDate).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </td>
                    <td className="py-3 px-4 font-bold text-slate-900">₹{p.amount.toLocaleString('en-IN')}</td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold text-[10px]">
                        {p.paymentMethod}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-500">{p.transactionRef || 'N/A'}</td>
                    <td className="py-3 px-4 text-slate-500">{p.recordedBy}</td>
                    <td className="py-3 px-4 text-right">
                      {p.receipt ? (
                        <button
                          onClick={() => {
                            api.getReceiptById(p.receipt.id).then(setSelectedReceipt);
                          }}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-900 hover:text-slate-900 bg-slate-100 hover:bg-slate-100 px-2.5 py-1 rounded-lg transition-colors"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>{p.receipt.receiptNumber}</span>
                        </button>
                      ) : (
                        <span className="text-slate-400">N/A</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pagination
          currentPage={payPage}
          totalPages={Math.max(1, Math.ceil((student.payments?.length || 0) / payLimit))}
          totalItems={student.payments?.length || 0}
          limit={payLimit}
          onPageChange={setPayPage}
        />
      </div>

      {/* Record Payment Modal */}
      <RecordPaymentModal
        isOpen={isPaymentOpen}
        onClose={() => setIsPaymentOpen(false)}
        preselectedStudentId={student.id}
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
