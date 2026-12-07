import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { AddCourseModal } from '../../components/AddCourseModal';
import { Layers, Plus, BookOpen, GraduationCap, CheckCircle2 } from 'lucide-react';

export const FeeStructures: React.FC = () => {
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  const { data: courses = [], isLoading, refetch } = useQuery({
    queryKey: ['coursesWithFeeStructures'],
    queryFn: () => api.getCourses(),
  });

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Fee Structures & Courses</h2>
          <p className="text-xs text-slate-500 font-medium mt-0.5">
            Configure course-wise tuition fees, semester installments, and miscellaneous charges
          </p>
        </div>

        <button
          onClick={() => setIsAddModalOpen(true)}
          className="ff-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-xs cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>New Fee Structure</span>
        </button>
      </div>

      {/* Course Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-6">
        {courses.map((course: any) => {
          const totalFeePerSem =
            course.semesterFee + course.examFeePerSem + course.libraryFeePerSem;
          const deposit = course.cautionDeposit ?? 2500;
          const totalOverallProgramFee =
            course.admissionFee + deposit + totalFeePerSem * course.totalSemesters;

          return (
            <div
              key={course.id}
              className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 hover:shadow-md transition-shadow relative overflow-hidden"
            >
              <div className="flex items-start justify-between">
                <div>
                  <span className="font-mono text-xs font-bold bg-slate-100 text-slate-900 px-2.5 py-1 rounded-lg border border-slate-200">
                    {course.code}
                  </span>
                  <h3 className="text-lg font-bold text-slate-900 mt-2">{course.name}</h3>
                  <p className="text-xs text-slate-500">{course.department}</p>
                </div>
                <div className="p-3 bg-slate-100 text-slate-900 rounded-xl">
                  <GraduationCap className="w-6 h-6" />
                </div>
              </div>

              {/* Fee Breakdown Table */}
              <div className="mt-6 bg-slate-50 rounded-xl p-4 border border-slate-100 space-y-2 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Semester Tuition Fee:</span>
                  <span className="font-bold text-slate-900">
                    ₹{course.semesterFee.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Annual Tuition:</span>
                  <span className="font-semibold text-slate-800">
                    ₹{course.annualTuition.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>One-time Admission Fee:</span>
                  <span className="font-semibold text-slate-800">
                    ₹{course.admissionFee.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Exam &amp; Library Fee (per Sem):</span>
                  <span className="font-semibold text-slate-800">
                    ₹{(course.examFeePerSem + course.libraryFeePerSem).toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between text-[#575049]">
                  <span>Optional Hostel Head (per Sem):</span>
                  <span className="font-semibold text-[#6D28D9]">
                    ₹{(course.hostelFeePerSem || 18000).toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Refundable Caution Deposit:</span>
                  <span className="font-semibold text-emerald-700">
                    ₹{deposit.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="border-t border-slate-200 pt-2 flex justify-between font-bold text-sm text-slate-900">
                  <span>Estimated Total Program Cost:</span>
                  <span>₹{totalOverallProgramFee.toLocaleString('en-IN')}</span>
                </div>
              </div>

              {/* Footer Meta */}
              <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span>
                  {course.durationYears} Years ({course.totalSemesters} Semesters)
                </span>
                <span className="font-semibold text-slate-900">
                  {course._count?.students || 0} Students Enrolled
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <AddCourseModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onCourseAdded={() => refetch()}
      />
    </div>
  );
};
