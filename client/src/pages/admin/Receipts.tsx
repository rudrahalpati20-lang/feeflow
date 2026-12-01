import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { Pagination } from '../../components/Pagination';
import { ReceiptModal } from '../../components/ReceiptModal';
import { FileText, Search, Printer, Download, Eye } from 'lucide-react';

export const Receipts: React.FC = () => {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selectedReceipt, setSelectedReceipt] = useState<any | null>(null);

  const { data: receiptsRes, isLoading } = useQuery({
    queryKey: ['receiptsArchive', search, page],
    queryFn: () =>
      api.getReceipts({
        search,
        page: String(page),
        limit: '10',
      }),
  });

  const receipts = receiptsRes?.data || [];
  const pagination = receiptsRes?.pagination || { total: 0, totalPages: 1 };

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Fee Receipts Archive</h2>
        <p className="text-xs text-slate-500 font-medium mt-0.5">
          Permanent digital repository with instant printable views and PDF downloads
        </p>
      </div>

      {/* Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm flex items-center">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by receipt number (e.g. REC-2026-0001), student name or roll..."
            className="w-full pl-9 pr-4 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-900 bg-slate-50/50"
          />
        </div>
      </div>

      {/* Receipts Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 uppercase font-semibold border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Receipt No</th>
                <th className="py-3 px-4">Date Issued</th>
                <th className="py-3 px-4">Student</th>
                <th className="py-3 px-4">Course</th>
                <th className="py-3 px-4">Amount Paid</th>
                <th className="py-3 px-4">Payment Mode</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    Loading receipts...
                  </td>
                </tr>
              ) : receipts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    No receipts found.
                  </td>
                </tr>
              ) : (
                receipts.map((r: any) => (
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
                    <td className="py-3.5 px-4">
                      <p className="font-bold text-slate-900">
                        {r.student?.firstName} {r.student?.lastName}
                      </p>
                      <p className="text-[11px] text-slate-500 font-mono">{r.student?.rollNumber}</p>
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-700">
                      {r.student?.course?.code}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-emerald-600 text-sm">
                      ₹{r.amountPaid.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold text-[10px]">
                        {r.paymentMethod}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => {
                            api.getReceiptById(r.id).then(setSelectedReceipt);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-100 text-slate-900 hover:bg-slate-100 font-semibold rounded-lg text-xs transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View & Print</span>
                        </button>

                        <a
                          href={api.getReceiptPdfUrl(r.id)}
                          target="_blank"
                          rel="noreferrer"
                          className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
                          title="Direct PDF Download"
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
          currentPage={page}
          totalPages={pagination.totalPages}
          totalItems={pagination.total}
          limit={10}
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
