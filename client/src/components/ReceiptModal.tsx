import React from 'react';
import { X, ArrowLeft, Printer, Download, CheckCircle2, Building, ShieldCheck } from 'lucide-react';
import { Receipt } from '../types';
import { api } from '../lib/api';

interface ReceiptModalProps {
  receipt: Receipt | null;
  onClose: () => void;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({ receipt, onClose }) => {
  if (!receipt) return null;

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = () => {
    const pdfUrl = api.getReceiptPdfUrl(receipt.id);
    window.open(pdfUrl, '_blank');
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-start sm:items-center justify-center p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="my-auto max-h-[92vh] flex flex-col bg-white rounded-2xl shadow-2xl max-w-2xl w-full border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Top Actions (Always Sticky & Visible on Mobile) */}
        <div className="no-print shrink-0 bg-slate-50 border-b border-slate-200 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-800">
            <button
              onClick={onClose}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
            <CheckCircle2 className="w-4 h-4 text-emerald-600 hidden sm:inline" />
            <span className="truncate max-w-[160px] sm:max-w-none">{receipt.receiptNumber}</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 shadow-sm transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Print Receipt</span>
            </button>
            <button
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 shadow-sm transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>PDF</span>
            </button>
            <button
              onClick={onClose}
              aria-label="Close"
              className="p-1.5 text-slate-500 hover:text-slate-800 rounded-lg hover:bg-slate-200/60 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Receipt Paper (Scrollable inside modal on mobile) */}
        <div id="printable-receipt" className="p-4 sm:p-8 bg-white overflow-y-auto flex-1">
          {/* Institute Header */}
          <div className="border-b-2 border-slate-900 pb-5 mb-6 flex justify-between items-start">
            <div>
              <h2 className="text-2xl font-black text-slate-900 tracking-tight">FEEFLOW INSTITUTE OF TECHNOLOGY</h2>
              <p className="text-xs text-slate-600 mt-0.5">Campus 24x7 | Affiliated & Certified Higher Education ERP</p>
              <p className="text-[11px] text-slate-500">Sector 18, Institutional Area, Knowledge Park | support@feeflow.edu</p>
            </div>
            <div className="text-right">
              <span className="inline-block px-3 py-1 rounded bg-slate-100 border border-slate-200 text-slate-900 font-bold text-xs uppercase">
                Fee Receipt
              </span>
              <p className="text-sm font-bold text-slate-900 mt-2">{receipt.receiptNumber}</p>
              <p className="text-xs text-slate-500">
                {new Date(receipt.issuedAt).toLocaleDateString('en-IN', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </p>
            </div>
          </div>

          {/* Student Info Grid */}
          <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 grid grid-cols-2 gap-4 text-xs mb-6">
            <div>
              <span className="text-slate-500 font-medium block">Student Name:</span>
              <span className="text-sm font-bold text-slate-900">
                {receipt.student ? `${receipt.student.firstName} ${receipt.student.lastName}` : 'N/A'}
              </span>
            </div>
            <div>
              <span className="text-slate-500 font-medium block">Roll Number:</span>
              <span className="text-sm font-bold text-slate-900">{receipt.student?.rollNumber || 'N/A'}</span>
            </div>
            <div>
              <span className="text-slate-500 font-medium block">Course / Program:</span>
              <span className="font-semibold text-slate-800">{receipt.student?.course?.name || 'Academic Degree'}</span>
            </div>
            <div>
              <span className="text-slate-500 font-medium block">Admission No:</span>
              <span className="font-semibold text-slate-800">{receipt.student?.admissionNumber || 'N/A'}</span>
            </div>
            <div>
              <span className="text-slate-500 font-medium block">Guardian Name:</span>
              <span className="font-semibold text-slate-800">{receipt.student?.guardianName || 'Parent / Guardian'}</span>
            </div>
            <div>
              <span className="text-slate-500 font-medium block">Payment Method:</span>
              <span className="font-bold text-slate-900">{receipt.paymentMethod}</span>
              {receipt.transactionRef && (
                <span className="text-slate-500 block text-[10px]">Ref: {receipt.transactionRef}</span>
              )}
            </div>
          </div>

          {/* Payment Particulars Table */}
          <table className="w-full text-xs text-left mb-6">
            <thead className="bg-slate-100 text-slate-900 font-semibold border-y border-slate-200">
              <tr>
                <th className="py-2.5 px-3">Description</th>
                <th className="py-2.5 px-3">Transaction Reference</th>
                <th className="py-2.5 px-3 text-right">Amount (INR)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              <tr>
                <td className="py-3 px-3 font-medium text-slate-800">
                  {receipt.payment?.installment?.title || 'Academic Tuition & Semester Fee Collection'}
                </td>
                <td className="py-3 px-3 text-slate-600 font-mono text-[11px]">
                  {receipt.transactionRef || 'Counter / Direct'}
                </td>
                <td className="py-3 px-3 text-right font-bold text-slate-900 text-sm">
                  ₹{receipt.amountPaid.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </td>
              </tr>
            </tbody>
          </table>

          {/* Ledger Calculation Box */}
          <div className="flex justify-end mb-8">
            <div className="w-72 bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Total Course Agreed Fee:</span>
                <span className="font-medium text-slate-800">
                  ₹{receipt.totalFeeAtPayment.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Total Paid (Cumulative):</span>
                <span className="font-bold text-emerald-600">
                  ₹{receipt.totalPaidAtPayment.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div className="border-t border-slate-300 pt-2 flex justify-between font-bold text-sm">
                <span className="text-rose-600">Remaining Balance:</span>
                <span className="text-rose-600">
                  ₹{receipt.balanceRemaining.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>
          </div>

          {/* Footer Seals & QR Verification */}
          <div className="border-t border-slate-200 pt-6 flex flex-wrap justify-between items-end gap-4 text-[11px] text-slate-500">
            <div className="flex items-center gap-3">
              <a
                href={`/verify/receipt/${receipt.receiptNumber}`}
                target="_blank"
                rel="noreferrer"
                title="Scan or click to verify authentic receipt"
                className="shrink-0 bg-white border border-slate-200 p-1 rounded-lg"
              >
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=90x90&data=${encodeURIComponent(
                    `${window.location.origin}/verify/receipt/${receipt.receiptNumber}`
                  )}`}
                  alt="Receipt QR Verify"
                  className="w-14 h-14"
                />
              </a>
              <div>
                <p className="font-semibold text-slate-700">QR-Verified Electronic Receipt</p>
                <p>Valid without physical signature under IT Act 2000.</p>
                <p className="mt-1 text-[10px] text-slate-400">Recorded By: {receipt.payment?.recordedBy || 'Accounts Officer'}</p>
              </div>
            </div>
            <div className="text-center">
              <div className="w-32 border-b border-slate-400 mb-1" />
              <p className="font-medium text-slate-700">Accounts & Finance Office</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
