import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { CalendarCheck2, CheckCircle2, AlertTriangle, Save } from 'lucide-react';

export const AdminAttendance: React.FC = () => {
  const queryClient = useQueryClient();
  const [selectedCourseId, setSelectedCourseId] = useState<string>('');
  const [subjectCode, setSubjectCode] = useState('BCA-101');
  const [subjectName, setSubjectName] = useState('Data Structures & Algorithms');
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [statusMap, setStatusMap] = useState<Record<string, 'PRESENT' | 'ABSENT' | 'LATE'>>({});
  const [toast, setToast] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['adminAttendance', selectedCourseId],
    queryFn: () => api.getAttendance(selectedCourseId || undefined),
  });

  const courses = data?.courses || [];
  const students = data?.students || [];

  useEffect(() => {
    if (!selectedCourseId && data?.selectedCourseId) {
      setSelectedCourseId(data.selectedCourseId);
    }
  }, [data, selectedCourseId]);

  useEffect(() => {
    const initial: Record<string, 'PRESENT' | 'ABSENT' | 'LATE'> = {};
    for (const s of students) {
      initial[s.id] = statusMap[s.id] || 'PRESENT';
    }
    setStatusMap(initial);
  }, [students.length, selectedCourseId]);

  const markMutation = useMutation({
    mutationFn: (payload: any) => api.markAttendance(payload),
    onSuccess: (res) => {
      setToast(res.message);
      queryClient.invalidateQueries({ queryKey: ['adminAttendance'] });
      setTimeout(() => setToast(null), 4000);
    },
  });

  const handleSave = () => {
    if (!selectedCourseId || students.length === 0) return;
    markMutation.mutate({
      courseId: selectedCourseId,
      subjectCode,
      subjectName,
      date,
      records: students.map((s: any) => ({
        studentId: s.id,
        status: statusMap[s.id] || 'PRESENT',
      })),
    });
  };

  return (
    <div className="p-4 sm:p-8 space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
            <CalendarCheck2 className="w-6 h-6 text-slate-900" />
            <span>Class Attendance Desk</span>
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Mark 1-click daily lecture attendance &amp; monitor students below 75% eligibility
          </p>
        </div>

        <button
          onClick={handleSave}
          disabled={markMutation.isPending || students.length === 0}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold shadow-xs disabled:opacity-50 cursor-pointer self-start sm:self-auto"
        >
          <Save className="w-4 h-4" />
          <span>{markMutation.isPending ? 'Saving...' : 'Save Class Attendance'}</span>
        </button>
      </div>

      {toast && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center gap-2 font-medium">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>{toast}</span>
        </div>
      )}

      {/* Class Controls */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div>
          <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Course</label>
          <select
            value={selectedCourseId}
            onChange={(e) => setSelectedCourseId(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl font-semibold"
          >
            {courses.map((c: any) => (
              <option key={c.id} value={c.id}>
                {c.code} – {c.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Subject Code</label>
          <input
            type="text"
            value={subjectCode}
            onChange={(e) => setSubjectCode(e.target.value.toUpperCase())}
            className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold"
          />
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Subject Name</label>
          <input
            type="text"
            value={subjectName}
            onChange={(e) => setSubjectName(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
          />
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Lecture Date</label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
          />
        </div>
      </div>

      {/* Student Roster Attendance Sheet */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        {isLoading ? (
          <div className="p-10 text-center text-xs text-slate-400">Loading class roster...</div>
        ) : students.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">No students enrolled in this course yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-3 px-4 font-bold">Roll No</th>
                  <th className="py-3 px-4 font-bold">Student Name</th>
                  <th className="py-3 px-4 font-bold">Overall %</th>
                  <th className="py-3 px-4 font-bold text-right">Mark Today</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {students.map((st: any) => {
                  const current = statusMap[st.id] || 'PRESENT';
                  return (
                    <tr key={st.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono font-bold text-slate-900">{st.rollNumber}</td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{st.name}</div>
                        <div className="text-[11px] text-slate-500">Sem {st.currentSemester}</div>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                            st.isBelow75 ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {st.isBelow75 && <AlertTriangle className="w-3 h-3" />}
                          {st.overallPercent}% ({st.presentClasses}/{st.totalClasses})
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 gap-1">
                          {(['PRESENT', 'LATE', 'ABSENT'] as const).map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => setStatusMap((prev) => ({ ...prev, [st.id]: opt }))}
                              className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-colors cursor-pointer ${
                                current === opt
                                  ? opt === 'PRESENT'
                                    ? 'bg-emerald-600 text-white'
                                    : opt === 'LATE'
                                    ? 'bg-amber-500 text-white'
                                    : 'bg-rose-600 text-white'
                                  : 'text-slate-600 hover:bg-white'
                              }`}
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
