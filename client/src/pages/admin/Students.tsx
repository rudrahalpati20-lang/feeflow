import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { StatusBadge } from '../../components/Badge';
import { Pagination } from '../../components/Pagination';
import { AddStudentModal } from '../../components/AddStudentModal';
import { RecordPaymentModal } from '../../components/RecordPaymentModal';
import { ReceiptModal } from '../../components/ReceiptModal';
import {
  Users,
  Search,
  Filter,
  Plus,
  ExternalLink,
  CreditCard,
  Phone,
  Mail,
  GraduationCap,
  Upload,
  Download,
  X,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';

export const Students: React.FC = () => {
  const [search, setSearch] = useState('');
  const [courseFilter, setCourseFilter] = useState('all');
  const [feeStatusFilter, setFeeStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [isAddStudentOpen, setIsAddStudentOpen] = useState(false);
  const [isBulkCsvOpen, setIsBulkCsvOpen] = useState(false);
  const [csvText, setCsvText] = useState(
    'rollNumber,admissionNumber,firstName,lastName,email,phone,courseCode,currentSemester,guardianName,guardianPhone\nBCA2026099,ADM-2026-099,Riya,Patel,riya.patel26@campuspay.edu,9876501234,BCA,1,Suresh Patel,9876500001'
  );
  const [bulkResult, setBulkResult] = useState<any | null>(null);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [bulkError, setBulkError] = useState<string | null>(null);
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);
  const [selectedStudentForPay, setSelectedStudentForPay] = useState<string | undefined>(undefined);
  const [selectedReceipt, setSelectedReceipt] = useState<any | null>(null);

  // Fetch courses for filter dropdown
  const { data: courses = [] } = useQuery({
    queryKey: ['coursesList'],
    queryFn: () => api.getCourses(),
  });

  // Fetch students with filters
  const { data: studentRes, isLoading, refetch } = useQuery({
    queryKey: ['studentsList', search, courseFilter, feeStatusFilter, page],
    queryFn: () =>
      api.getStudents({
        search,
        courseId: courseFilter,
        feeStatus: feeStatusFilter,
        page: String(page),
        limit: '10',
      }),
  });

  const students = studentRes?.data || [];
  const pagination = studentRes?.pagination || { total: 0, totalPages: 1 };

  const parseCsvRows = (raw: string) => {
    const lines = raw
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) return [];
    const headers = lines[0].split(',').map((h) => h.trim());
    return lines.slice(1).map((line) => {
      const vals = line.split(',').map((v) => v.trim());
      const row: Record<string, any> = {};
      headers.forEach((h, i) => {
        row[h] = vals[i] ?? '';
      });
      return row;
    });
  };

  const handleDownloadSampleCsv = () => {
    const sample =
      'rollNumber,admissionNumber,firstName,lastName,email,phone,courseCode,currentSemester,guardianName,guardianPhone\n' +
      'BCA2026099,ADM-2026-099,Riya,Patel,riya.patel26@campuspay.edu,9876501234,BCA,1,Suresh Patel,9876500001\n' +
      'BBA2026100,ADM-2026-100,Kabir,Verma,kabir.verma26@campuspay.edu,9876505678,BBA,1,Anil Verma,9876500002';
    const blob = new Blob([sample], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'feeflow-student-import-template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleBulkImport = async () => {
    setBulkError(null);
    setBulkResult(null);
    const rows = parseCsvRows(csvText);
    if (rows.length === 0) {
      setBulkError('Please provide a CSV header row plus at least 1 student row.');
      return;
    }
    setBulkLoading(true);
    try {
      const res = await api.bulkImportStudents(rows);
      setBulkResult(res);
      refetch();
    } catch (err: any) {
      setBulkError(err.message || 'Bulk CSV import failed.');
    } finally {
      setBulkLoading(false);
    }
  };

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Student Directory</h2>
          <p className="text-xs text-slate-500 font-medium mt-0.5">
            Manage student fee profiles, academic enrollments, and payment statuses
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => {
              setBulkResult(null);
              setBulkError(null);
              setIsBulkCsvOpen(true);
            }}
            className="ff-btn-secondary inline-flex items-center gap-2 px-4 py-2 text-xs cursor-pointer"
          >
            <Upload className="w-4 h-4 text-orange-500" />
            <span>Bulk CSV Upload</span>
          </button>

          <button
            onClick={() => setIsAddStudentOpen(true)}
            className="ff-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Enroll Student</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar (Code with Mosh Style) */}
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
            placeholder="Search by student name, roll number, or admission number..."
            className="w-full pl-9 pr-4 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-slate-900 bg-slate-50/50"
          />
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          {/* Course Filter */}
          <select
            value={courseFilter}
            onChange={(e) => {
              setCourseFilter(e.target.value);
              setPage(1);
            }}
            className="text-xs rounded-xl border border-slate-200 px-3 py-2 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-900"
          >
            <option value="all">All Courses</option>
            {courses.map((c: any) => (
              <option key={c.id} value={c.id}>
                {c.code}
              </option>
            ))}
          </select>

          {/* Fee Status Filter */}
          <select
            value={feeStatusFilter}
            onChange={(e) => {
              setFeeStatusFilter(e.target.value);
              setPage(1);
            }}
            className="text-xs rounded-xl border border-slate-200 px-3 py-2 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-900 font-medium"
          >
            <option value="all">All Fee Status</option>
            <option value="PAID">Fully Paid</option>
            <option value="PARTIAL">Partial Paid</option>
            <option value="OVERDUE">Overdue</option>
            <option value="PENDING">Pending</option>
          </select>
        </div>
      </div>

      {/* Student List Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50/80 text-slate-600 uppercase font-semibold border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Student & Roll No</th>
                <th className="py-3 px-4">Course & Sem</th>
                <th className="py-3 px-4">Total Agreed Fee</th>
                <th className="py-3 px-4">Paid Amount</th>
                <th className="py-3 px-4">Balance Remaining</th>
                <th className="py-3 px-4">Fee Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    Loading student records...
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    No students found matching your criteria.
                  </td>
                </tr>
              ) : (
                students.map((s: any) => (
                  <tr key={s.id} className="hover:bg-slate-50/80 transition-colors">
                    {/* Student Info */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-900 flex items-center justify-center font-bold text-xs shrink-0">
                          {s.firstName.charAt(0)}
                        </div>
                        <div>
                          <Link
                            to={`/admin/students/${s.id}`}
                            className="font-bold text-slate-900 hover:text-slate-900 transition-colors flex items-center gap-1"
                          >
                            <span>{s.firstName} {s.lastName}</span>
                            <ExternalLink className="w-3 h-3 text-slate-400" />
                          </Link>
                          <p className="text-[11px] text-slate-500 font-mono">{s.rollNumber} • {s.admissionNumber}</p>
                        </div>
                      </div>
                    </td>

                    {/* Course & Semester */}
                    <td className="py-3.5 px-4">
                      <span className="font-semibold text-slate-800">{s.course?.code}</span>
                      <p className="text-[11px] text-slate-500">Semester {s.currentSemester}</p>
                    </td>

                    {/* Total Agreed Fee */}
                    <td className="py-3.5 px-4 font-semibold text-slate-900">
                      ₹{s.totalAgreedFee.toLocaleString('en-IN')}
                    </td>

                    {/* Paid Amount */}
                    <td className="py-3.5 px-4 font-bold text-emerald-600">
                      ₹{(s.totalPaid || 0).toLocaleString('en-IN')}
                    </td>

                    {/* Balance Remaining */}
                    <td className="py-3.5 px-4 font-bold text-slate-900">
                      <span className={s.remainingBalance > 0 ? 'text-rose-600' : 'text-slate-400'}>
                        ₹{(s.remainingBalance || 0).toLocaleString('en-IN')}
                      </span>
                    </td>

                    {/* Status Badge */}
                    <td className="py-3.5 px-4">
                      <StatusBadge status={s.feeStatus || 'PENDING'} />
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => {
                            setSelectedStudentForPay(s.id);
                            setIsPaymentOpen(true);
                          }}
                          title="Record Payment"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-100 text-slate-900 hover:bg-slate-100 font-semibold rounded-lg text-xs transition-colors"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          <span>Pay</span>
                        </button>

                        <Link
                          to={`/admin/students/${s.id}`}
                          className="px-2.5 py-1.5 bg-slate-100 text-slate-700 hover:bg-slate-200 font-medium rounded-lg text-xs transition-colors"
                        >
                          View
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <Pagination
          currentPage={page}
          totalPages={pagination.totalPages}
          totalItems={pagination.total}
          limit={10}
          onPageChange={setPage}
        />
      </div>

      {/* Add Student Modal */}
      <AddStudentModal
        isOpen={isAddStudentOpen}
        onClose={() => setIsAddStudentOpen(false)}
        onStudentAdded={() => refetch()}
      />

      {/* Record Payment Modal */}
      <RecordPaymentModal
        isOpen={isPaymentOpen}
        onClose={() => setIsPaymentOpen(false)}
        preselectedStudentId={selectedStudentForPay}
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

      {/* Bulk CSV Student Upload Modal */}
      {isBulkCsvOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setIsBulkCsvOpen(false)}
        >
          <div
            className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-black text-slate-900">Bulk CSV Student Upload</h3>
                <p className="text-xs text-slate-500">
                  Import dozens of students with auto course-fee assignment &amp; installment schedules
                </p>
              </div>
              <button onClick={() => setIsBulkCsvOpen(false)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 bg-[#FAF6EF] p-3 rounded-2xl border border-[#EAE1D3]">
              <label className="text-xs font-bold text-orange-600 cursor-pointer hover:underline">
                <input
                  type="file"
                  accept=".csv,text/csv"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      file.text().then((txt) => setCsvText(txt));
                    }
                  }}
                />
                Choose .CSV file from computer
              </label>
              <button
                type="button"
                onClick={handleDownloadSampleCsv}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#181512] hover:text-orange-600 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download CSV Template</span>
              </button>
            </div>

            <textarea
              rows={6}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              className="w-full p-3 text-[11px] font-mono border border-[#D8CCBA] rounded-2xl focus:ring-2 focus:ring-orange-500"
            />

            {bulkError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{bulkError}</span>
              </div>
            )}

            {bulkResult && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs rounded-xl space-y-1">
                <div className="flex items-center gap-2 font-bold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>{bulkResult.message}</span>
                </div>
                {bulkResult.errors?.length > 0 && (
                  <p className="text-[11px] text-amber-800">Notes: {bulkResult.errors.slice(0, 3).join(' | ')}</p>
                )}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsBulkCsvOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
              >
                Close
              </button>
              <button
                type="button"
                onClick={handleBulkImport}
                disabled={bulkLoading}
                className="ff-btn-primary px-5 py-2 text-xs cursor-pointer"
              >
                {bulkLoading ? 'Importing...' : `Import ${parseCsvRows(csvText).length} Student(s)`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
