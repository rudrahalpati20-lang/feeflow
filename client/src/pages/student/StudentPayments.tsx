import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { ReceiptModal } from '../../components/ReceiptModal';
import { Pagination } from '../../components/Pagination';
import { CreditCard, FileText, CheckCircle2 } from 'lucide-react';

export const StudentPayments: React.FC = () => {
  const [selectedReceipt, setSelectedReceipt] = useState<any | null>(null);
  const [page, setPage] = useState(1);
  const pageLimit = 8;

  const { data, isLoading } = useQuery({
    queryKey: ['studentDashboardData'],
    queryFn: () => api.getStudentDashboard(),
  });

  const student = data?.student;
  const payments = student?.payments || [];
  const totalPages = Math.max(1, Math.ceil(payments.length / pageLimit));
  const safePage = Math.min(page, totalPages);
  const paginatedPayments = payments.slice((safePage - 1) * pageLimit, safePage * pageLimit);

  if (isLoading || !student) {
    return <div className="p-8 text-center text-slate-400">Loading payment transactions...</div>;
  }

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Payment Transactions</h2>
        <p className="text-xs text-slate-500 font-medium mt-0.5">
          History of all your fee remittances with electronic verification and receipt links
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 uppercase font-semibold border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Amount Paid</th>
                <th className="py-3 px-4">Payment Method</th>
                <th className="py-3 px-4">Transaction Ref</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {payments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    No payment history recorded yet.
                  </td>
                </tr>
              ) : (
                paginatedPayments.map((p: any) => (
                  <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-mono text-slate-600">
                      {new Date(p.paymentDate).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-emerald-600 text-sm">
                      ₹{p.amount.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold text-[10px]">
                        {p.paymentMethod}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-slate-500">{p.transactionRef || 'N/A'}</td>
                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold text-xs">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Success</span>
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {p.receipt ? (
                        <button
                          onClick={() => setSelectedReceipt(p.receipt)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-slate-900 bg-slate-100 hover:bg-slate-100 rounded-lg transition-colors"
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
          currentPage={safePage}
          totalPages={totalPages}
          totalItems={payments.length}
          limit={pageLimit}
          onPageChange={setPage}
        />
      </div>

      <ReceiptModal
        receipt={selectedReceipt}
        onClose={() => setSelectedReceipt(null)}
      />
    </div>
  );
};
