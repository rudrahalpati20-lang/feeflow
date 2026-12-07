import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { ReceiptModal } from '../../components/ReceiptModal';
import { Pagination } from '../../components/Pagination';
import { FileText, Download, Eye, CheckCircle2 } from 'lucide-react';

export const StudentReceipts: React.FC = () => {
  const [selectedReceipt, setSelectedReceipt] = useState<any | null>(null);
  const [page, setPage] = useState(1);
  const pageLimit = 8;

  const { data, isLoading } = useQuery({
    queryKey: ['studentDashboardData'],
    queryFn: () => api.getStudentDashboard(),
  });

  const student = data?.student;
  const receipts = student?.receipts || [];
  const totalPages = Math.max(1, Math.ceil(receipts.length / pageLimit));
  const safePage = Math.min(page, totalPages);
  const paginatedReceipts = receipts.slice((safePage - 1) * pageLimit, safePage * pageLimit);

  if (isLoading || !student) {
    return <div className="p-8 text-center text-slate-400">Loading student receipts...</div>;
  }

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Fee Receipts Archive</h2>
        <p className="text-xs text-slate-500 font-medium mt-0.5">
          View, print, or download your official digitally stamped fee payment receipts
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 uppercase font-semibold border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Receipt Number</th>
                <th className="py-3 px-4">Date Issued</th>
                <th className="py-3 px-4">Amount Paid</th>
                <th className="py-3 px-4">Payment Method</th>
                <th className="py-3 px-4">Balance Remaining</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {receipts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    No receipts issued yet.
                  </td>
                </tr>
              ) : (
                paginatedReceipts.map((r: any) => (
                  <tr key={r.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-900">
                      {r.receiptNumber}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600">
                      {new Date(r.issuedAt).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-emerald-600 text-sm">
                      ₹{r.amountPaid.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold text-[10px]">
                        {r.paymentMethod}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-bold text-slate-800">
                      ₹{r.balanceRemaining.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => setSelectedReceipt({ ...r, student })}
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-100 text-slate-900 hover:bg-slate-100 font-semibold rounded-lg text-xs transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View Receipt</span>
                        </button>

                        <a
                          href={api.getReceiptPdfUrl(r.id)}
                          target="_blank"
                          rel="noreferrer"
                          className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
                          title="Download PDF"
                        >
                          <Download className="w-4 h-4" />
                        </a>
                      </div>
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
          totalItems={receipts.length}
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
