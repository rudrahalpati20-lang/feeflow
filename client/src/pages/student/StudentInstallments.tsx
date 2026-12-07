import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { StatusBadge } from '../../components/Badge';
import { Pagination } from '../../components/Pagination';
import { RealisticPaymentModal } from '../../components/RealisticPaymentModal';
import { ReceiptModal } from '../../components/ReceiptModal';
import { Layers, Calendar, CheckCircle2, CreditCard, Sparkles, Split, X, AlertCircle, Lock, Clock } from 'lucide-react';

export const StudentInstallments: React.FC = () => {
  const queryClient = useQueryClient();
  const [isPayModalOpen, setIsPayModalOpen] = useState(false);
  const [payPlanMode, setPayPlanMode] = useState<'INSTALLMENT' | 'ANNUAL_1_YEAR'>('INSTALLMENT');
  const [selectedInst, setSelectedInst] = useState<any | null>(null);
  const [selectedReceipt, setSelectedReceipt] = useState<any | null>(null);
  const [isEmiModalOpen, setIsEmiModalOpen] = useState(false);
  const [emiReason, setEmiReason] = useState('');
  const [emiParts, setEmiParts] = useState(2);
  const [emiError, setEmiError] = useState<string | null>(null);
  const [emiSuccess, setEmiSuccess] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const pageLimit = 6;

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['studentDashboardData'],
    queryFn: () => api.getStudentDashboard(),
  });

  const { data: emiRequests = [] } = useQuery({
    queryKey: ['studentEmiRequests'],
    queryFn: () => api.getEmiRequests(),
  });

  const emiMutation = useMutation({
    mutationFn: (payload: { reason: string; requestedParts: number }) => api.createEmiRequest(payload),
    onSuccess: (res) => {
      setIsEmiModalOpen(false);
      setEmiReason('');
      setEmiError(null);
      setEmiSuccess(`Smart EMI request ${res.requestNumber} analyzed by AI (Trust Score: ${res.aiTrustScore}/100) & sent to Principal!`);
      queryClient.invalidateQueries({ queryKey: ['studentEmiRequests'] });
      setTimeout(() => setEmiSuccess(null), 5000);
    },
    onError: (err: any) => setEmiError(err.message || 'Failed to submit EMI request'),
  });

  const student = data?.student;
  const paymentPolicy = data?.paymentPolicy;
  const installments = student?.installments || [];
  const totalPages = Math.max(1, Math.ceil(installments.length / pageLimit));
  const safePage = Math.min(page, totalPages);
  const paginatedInstallments = installments.slice((safePage - 1) * pageLimit, safePage * pageLimit);

  if (isLoading || !student) {
    return <div className="p-8 text-center text-slate-400">Loading installment plan...</div>;
  }

  const handlePayInstallment = (inst: any) => {
    setSelectedInst(inst);
    setPayPlanMode('INSTALLMENT');
    setIsPayModalOpen(true);
  };

  const handlePayAnnual = () => {
    setSelectedInst(null);
    setPayPlanMode('ANNUAL_1_YEAR');
    setIsPayModalOpen(true);
  };

  return (
    <div className="p-4 sm:p-8 space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Semester Installment Schedule</h2>
          <p className="text-xs text-slate-500 font-medium mt-0.5">
            Itemized schedule, deadlines, and AI-assisted flexible EMI split options
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {Number(paymentPolicy?.annualOneYearAmount || 0) > 0 && (
            <button
              onClick={handlePayAnnual}
              className="ff-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-xs cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>Pay 1-Year Full Fee (₹{Number(paymentPolicy.annualOneYearAmount).toLocaleString('en-IN')})</span>
            </button>
          )}
          <button
            onClick={() => setIsEmiModalOpen(true)}
            className="ff-btn-secondary inline-flex items-center gap-2 px-4 py-2.5 text-xs self-start sm:self-auto cursor-pointer"
          >
            <Split className="w-4 h-4 text-orange-500" />
            <span>Request Smart EMI Split</span>
          </button>
        </div>
      </div>

      {/* 3-Month Schedule Policy Notice */}
      <div className="p-4 bg-[#FFF4EB] border border-orange-200 rounded-2xl flex items-center gap-3 text-xs text-[#181512]">
        <Clock className="w-4 h-4 text-orange-500 shrink-0" />
        <span>
          <strong>3-Month Payment Rule:</strong> Paying an installment schedules the next due date <strong>3 months later</strong>. Next semester stays locked until the 3-month payment date arrives — or you can pay the <strong>1-Year Annual Fee</strong> anytime.
        </span>
      </div>

      {emiSuccess && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs rounded-xl flex items-center gap-2 font-medium">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{emiSuccess}</span>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 uppercase font-semibold border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Installment Title</th>
                <th className="py-3 px-4">Semester</th>
                <th className="py-3 px-4">Due Date</th>
                <th className="py-3 px-4">Total Amount</th>
                <th className="py-3 px-4">Amount Paid</th>
                <th className="py-3 px-4">Remaining Due</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedInstallments.map((inst: any) => (
                <tr key={inst.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3.5 px-4 font-bold text-slate-900">{inst.title}</td>
                  <td className="py-3.5 px-4 text-slate-600">Semester {inst.semesterNumber}</td>
                  <td className="py-3.5 px-4 font-mono text-slate-600">
                    {new Date(inst.dueDate).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </td>
                  <td className="py-3.5 px-4 font-bold text-slate-900">
                    ₹{inst.amount.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3.5 px-4 font-bold text-emerald-700">
                    ₹{inst.paidAmount.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3.5 px-4 font-bold text-slate-900">
                    <span className={inst.remainingAmount > 0 ? 'text-rose-600' : 'text-slate-400'}>
                      ₹{inst.remainingAmount.toLocaleString('en-IN')}
                    </span>
                  </td>
                  <td className="py-3.5 px-4">
                    <StatusBadge status={inst.status} />
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    {inst.status === 'PAID' ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-bold text-xs">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        <span>Cleared</span>
                      </span>
                    ) : paymentPolicy?.installmentStates?.[inst.id]?.unlocked ? (
                      <button
                        onClick={() => handlePayInstallment(inst)}
                        className="ff-btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs cursor-pointer"
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>Pay ₹{inst.remainingAmount.toLocaleString('en-IN')}</span>
                      </button>
                    ) : (
                      <span
                        title={paymentPolicy?.installmentStates?.[inst.id]?.reason || 'Locked until due date opens'}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-500 border border-slate-200 font-semibold text-[11px]"
                      >
                        <Lock className="w-3 h-3" />
                        <span>
                          {paymentPolicy?.installmentStates?.[inst.id]?.lockedBySemester
                            ? 'Next Sem Locked'
                            : 'Locked (3-Mo Wait)'}
                        </span>
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination
          currentPage={safePage}
          totalPages={totalPages}
          totalItems={installments.length}
          limit={pageLimit}
          onPageChange={setPage}
        />
      </div>

      {/* Smart EMI Requests Status Section */}
      {emiRequests.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Split className="w-4 h-4 text-emerald-600" />
            <span>My AI Smart EMI Split Requests</span>
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {emiRequests.map((req: any) => (
              <div key={req.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-slate-900">{req.requestNumber}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      req.status === 'APPROVED'
                        ? 'bg-emerald-100 text-emerald-800'
                        : req.status === 'REJECTED'
                        ? 'bg-rose-100 text-rose-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {req.status}
                  </span>
                </div>
                <p className="text-slate-700 font-medium">
                  {req.requestedParts}-Part Split • AI Trust Score: <strong>{req.aiTrustScore}/100</strong>
                </p>
                <p className="text-slate-500 italic">"{req.reason}"</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Smart EMI Modal */}
      {isEmiModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setIsEmiModalOpen(false)}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900">AI Smart EMI Split Request</h3>
              <button onClick={() => setIsEmiModalOpen(false)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              AI evaluates your payment reliability and recommends a monthly split plan to the Principal for 1-click approval.
            </p>
            {emiError && (
              <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{emiError}</span>
              </div>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setEmiError(null);
                emiMutation.mutate({ reason: emiReason, requestedParts: emiParts });
              }}
              className="space-y-3"
            >
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Split Into Monthly Parts *</label>
                <select
                  value={emiParts}
                  onChange={(e) => setEmiParts(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                >
                  <option value={2}>2 Monthly Installments</option>
                  <option value={3}>3 Monthly Installments</option>
                  <option value={4}>4 Monthly Installments</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Reason for Extension / Split *</label>
                <textarea
                  rows={3}
                  required
                  value={emiReason}
                  onChange={(e) => setEmiReason(e.target.value)}
                  placeholder="e.g. Father salary comes on 10th, kindly split remaining balance into 2 monthly parts."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                />
              </div>
              <button
                type="submit"
                disabled={emiMutation.isPending}
                className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                {emiMutation.isPending ? 'Submitting & Running AI Review...' : 'Submit for AI & Principal Review'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Realistic Gateway Modal */}
      <RealisticPaymentModal
        isOpen={isPayModalOpen}
        onClose={() => setIsPayModalOpen(false)}
        student={student}
        paymentPolicy={paymentPolicy}
        defaultPlan={payPlanMode}
        defaultInstallmentId={selectedInst?.id}
        defaultAmount={selectedInst?.remainingAmount || student.balanceRemaining}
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
