import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { Pagination } from '../../components/Pagination';
import { RecordPaymentModal } from '../../components/RecordPaymentModal';
import { ReceiptModal } from '../../components/ReceiptModal';
import {
  CreditCard,
  Search,
  Filter,
  Plus,
  FileText,
  Calendar,
  CheckCircle2,
} from 'lucide-react';

export const Payments: React.FC = () => {
  const [search, setSearch] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('all');
  const [page, setPage] = useState(1);
  const [isRecordModalOpen, setIsRecordModalOpen] = useState(false);
  const [selectedReceipt, setSelectedReceipt] = useState<any | null>(null);

  const { data: paymentsRes, isLoading, refetch } = useQuery({
    queryKey: ['paymentsList', search, paymentMethod, page],
    queryFn: () =>
      api.getPayments({
        search,
        paymentMethod,
        page: String(page),
        limit: '10',
      }),
  });

  const payments = paymentsRes?.data || [];
  const pagination = paymentsRes?.pagination || { total: 0, totalPages: 1 };

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Payment Ledger</h2>
          <p className="text-xs text-slate-500 font-medium mt-0.5">
            Audit trail of all fee remittances across Cash, UPI, and Bank Transfers
          </p>
        </div>

        <button
          onClick={() => setIsRecordModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold shadow-sm shadow-slate-900/10 transition-all hover:scale-[1.02]"
        >
          <Plus className="w-4 h-4" />
          <span>Record Payment</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col md:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by student name, roll number, or transaction ref..."
            className="w-full pl-9 pr-4 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-900 bg-slate-50/50"
          />
        </div>

        <select
          value={paymentMethod}
          onChange={(e) => {
            setPaymentMethod(e.target.value);
            setPage(1);
          }}
          className="text-xs rounded-xl border border-slate-200 px-3 py-2 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-900 w-full md:w-auto font-medium"
        >
          <option value="all">All Payment Modes</option>
          <option value="UPI">UPI Remittance</option>
          <option value="CASH">Cash Counter</option>
          <option value="BANK_TRANSFER">Bank / NEFT</option>
          <option value="ONLINE">Online Portal</option>
        </select>
      </div>

      {/* Payments Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 uppercase font-semibold border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Student & Roll No</th>
                <th className="py-3 px-4">Course</th>
                <th className="py-3 px-4">Amount Paid</th>
                <th className="py-3 px-4">Mode & Ref</th>
                <th className="py-3 px-4">Remaining Balance</th>
                <th className="py-3 px-4 text-right">Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    Loading payments ledger...
                  </td>
                </tr>
              ) : payments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    No payment transactions recorded.
                  </td>
                </tr>
              ) : (
                payments.map((p: any) => (
                  <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 text-slate-600 font-mono">
                      {new Date(p.paymentDate).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-bold text-slate-900">
                        {p.student?.firstName} {p.student?.lastName}
                      </p>
                      <p className="text-[11px] text-slate-500 font-mono">{p.student?.rollNumber}</p>
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-700">
                      {p.student?.course?.code}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-emerald-600 text-sm">
                      ₹{p.amount.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold text-[10px] mr-1.5">
                        {p.paymentMethod}
                      </span>
                      <span className="text-[11px] text-slate-500 font-mono block mt-0.5">
                        {p.transactionRef || 'N/A'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-bold text-slate-800">
                      ₹{p.receipt?.balanceRemaining?.toLocaleString('en-IN') || 0}
                    </td>
                    <td className="py-3.5 px-4 text-right">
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
          currentPage={page}
          totalPages={pagination.totalPages}
          totalItems={pagination.total}
          limit={10}
          onPageChange={setPage}
        />
      </div>

      <RecordPaymentModal
        isOpen={isRecordModalOpen}
        onClose={() => setIsRecordModalOpen(false)}
        onPaymentSuccess={(newReceipt) => {
          refetch();
          if (newReceipt?.id) {
            api.getReceiptById(newReceipt.id).then(setSelectedReceipt);
          }
        }}
      />

      <ReceiptModal
        receipt={selectedReceipt}
        onClose={() => setSelectedReceipt(null)}
      />
    </div>
  );
};
