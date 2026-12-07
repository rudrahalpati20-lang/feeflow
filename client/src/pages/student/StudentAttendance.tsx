import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { CalendarCheck2, AlertTriangle, CheckCircle2, BookOpen, Clock } from 'lucide-react';

export const StudentAttendance: React.FC = () => {
  const { data, isLoading } = useQuery({
    queryKey: ['studentAttendance'],
    queryFn: () => api.getAttendance(),
  });

  if (isLoading) {
    return <div className="p-8 text-center text-slate-400 text-sm">Loading attendance tracker...</div>;
  }

  const summary = data?.summary;
  const recentRecords = data?.recentRecords || [];
  const isBelow75 = summary?.isBelow75;

  return (
    <div className="p-4 sm:p-8 space-y-6 max-w-7xl mx-auto">
      <div>
        <h2 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
          <CalendarCheck2 className="w-6 h-6 text-slate-900" />
          <span>Smart Attendance Tracker</span>
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          Live subject-wise attendance percentage with automatic 75% exam eligibility tracking
        </p>
      </div>

      {/* 75% Attendance Status Banner */}
      <div
        className={`rounded-2xl p-5 border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
          isBelow75 ? 'bg-rose-50 border-rose-200' : 'bg-emerald-50 border-emerald-200'
        }`}
      >
        <div className="flex items-start sm:items-center gap-3.5">
          <div className={`p-3 rounded-xl shrink-0 ${isBelow75 ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}`}>
            {isBelow75 ? <AlertTriangle className="w-6 h-6" /> : <CheckCircle2 className="w-6 h-6" />}
          </div>
          <div>
            <h3 className={`text-sm font-black ${isBelow75 ? 'text-rose-900' : 'text-emerald-900'}`}>
              {isBelow75
                ? `Low Attendance Warning (${summary?.overallPercent}% — Below 75%)`
                : `Exam Eligibility Safe (${summary?.overallPercent}% Overall Attendance)`}
            </h3>
            <p className={`text-xs mt-0.5 ${isBelow75 ? 'text-rose-700' : 'text-emerald-700'}`}>
              {isBelow75
                ? `You need to attend ${summary?.classesNeededFor75} consecutive classes without absence to reach 75% eligibility.`
                : 'You meet the mandatory 75% university attendance requirement for semester examinations.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4 shrink-0 bg-white/80 px-4 py-2.5 rounded-xl border border-black/5">
          <div className="text-center">
            <span className="text-[10px] uppercase font-bold text-slate-500 block">Present</span>
            <span className="text-base font-black text-emerald-700">{summary?.presentClasses || 0}</span>
          </div>
          <div className="h-6 w-px bg-slate-200" />
          <div className="text-center">
            <span className="text-[10px] uppercase font-bold text-slate-500 block">Absent</span>
            <span className="text-base font-black text-rose-700">{summary?.absentClasses || 0}</span>
          </div>
          <div className="h-6 w-px bg-slate-200" />
          <div className="text-center">
            <span className="text-[10px] uppercase font-bold text-slate-500 block">Total</span>
            <span className="text-base font-black text-slate-900">{summary?.totalClasses || 0}</span>
          </div>
        </div>
      </div>

      {/* Subject-wise Breakdown Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {(summary?.subjectBreakdown || []).map((subj: any) => {
          const low = subj.percent < 75;
          return (
            <div key={subj.subjectCode} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-slate-100 flex items-center justify-center text-slate-800">
                    <BookOpen className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-[10px] font-mono font-bold text-slate-500 uppercase">{subj.subjectCode}</span>
                    <h4 className="text-sm font-bold text-slate-900">{subj.subjectName}</h4>
                  </div>
                </div>
                <span
                  className={`text-sm font-black px-2.5 py-1 rounded-lg ${
                    low ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'
                  }`}
                >
                  {subj.percent}%
                </span>
              </div>

              <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${low ? 'bg-rose-500' : 'bg-emerald-500'}`}
                  style={{ width: `${Math.min(100, subj.percent)}%` }}
                />
              </div>

              <div className="flex justify-between text-xs text-slate-500">
                <span>Attended: <strong className="text-slate-900">{subj.present}</strong> / {subj.total} lectures</span>
                <span className={low ? 'text-rose-600 font-semibold' : 'text-emerald-600 font-semibold'}>
                  {low ? 'Action Needed' : 'On Track'}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Recent Attendance Log */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-slate-700" />
          <h3 className="text-sm font-bold text-slate-900">Recent Lecture Attendance Log</h3>
        </div>

        {recentRecords.length === 0 ? (
          <p className="text-xs text-slate-500 py-4">No attendance logs recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 pr-4 font-bold">Date</th>
                  <th className="py-2.5 pr-4 font-bold">Subject</th>
                  <th className="py-2.5 pr-4 font-bold">Faculty</th>
                  <th className="py-2.5 font-bold text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentRecords.map((rec: any) => (
                  <tr key={rec.id}>
                    <td className="py-2.5 pr-4 font-mono text-slate-600">
                      {new Date(rec.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                    </td>
                    <td className="py-2.5 pr-4 font-semibold text-slate-900">
                      {rec.subjectCode} – {rec.subjectName}
                    </td>
                    <td className="py-2.5 pr-4 text-slate-500">{rec.markedBy}</td>
                    <td className="py-2.5 text-right">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          rec.status === 'PRESENT'
                            ? 'bg-emerald-100 text-emerald-800'
                            : rec.status === 'LATE'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {rec.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
