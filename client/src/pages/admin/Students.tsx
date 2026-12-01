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
} from 'lucide-react';

export const Students: React.FC = () => {
  const [search, setSearch] = useState('');
  const [courseFilter, setCourseFilter] = useState('all');
  const [feeStatusFilter, setFeeStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [isAddStudentOpen, setIsAddStudentOpen] = useState(false);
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

        <button
          onClick={() => setIsAddStudentOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold shadow-sm shadow-slate-900/10 transition-all hover:scale-[1.02]"
        >
          <Plus className="w-4 h-4" />
          <span>Enroll Student</span>
        </button>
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
    </div>
  );
};
