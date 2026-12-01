import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { StatusBadge } from '../../components/Badge';
import { RealisticPaymentModal } from '../../components/RealisticPaymentModal';
import { ReceiptModal } from '../../components/ReceiptModal';
import { Layers, Calendar, CheckCircle2, CreditCard, Sparkles } from 'lucide-react';

export const StudentInstallments: React.FC = () => {
  const [isPayModalOpen, setIsPayModalOpen] = useState(false);
  const [selectedInst, setSelectedInst] = useState<any | null>(null);
  const [selectedReceipt, setSelectedReceipt] = useState<any | null>(null);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['studentDashboardData'],
    queryFn: () => api.getStudentDashboard(),
  });

  const student = data?.student;
  const installments = student?.installments || [];

  if (isLoading || !student) {
    return <div className="p-8 text-center text-slate-400">Loading installment plan...</div>;
  }

  const handlePayInstallment = (inst: any) => {
    setSelectedInst(inst);
    setIsPayModalOpen(true);
  };

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Semester Installment Schedule</h2>
        <p className="text-xs text-slate-500 font-medium mt-0.5">
          Itemized schedule, deadlines, and real-time electronic fee clearance
        </p>
      </div>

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
              {installments.map((inst: any) => (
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
                    {inst.status !== 'PAID' ? (
                      <button
                        onClick={() => handlePayInstallment(inst)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-lg text-xs transition-colors shadow-2xs"
                      >
                        <Sparkles className="w-3 h-3 text-emerald-400" />
                        <span>Pay ₹{inst.remainingAmount.toLocaleString('en-IN')}</span>
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-bold text-xs">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        <span>Cleared</span>
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Realistic Gateway Modal */}
      <RealisticPaymentModal
        isOpen={isPayModalOpen}
        onClose={() => setIsPayModalOpen(false)}
        student={student}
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
