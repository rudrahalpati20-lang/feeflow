import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { Pagination } from '../../components/Pagination';
import {
  BellRing,
  AlertTriangle,
  Send,
  Mail,
  CheckCircle2,
  Calendar,
  Clock,
  Sparkles,
  Phone,
} from 'lucide-react';

export const Reminders: React.FC = () => {
  const [filter, setFilter] = useState<'all' | 'overdue' | 'upcoming'>('all');
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [dispatching, setDispatching] = useState(false);
  const [page, setPage] = useState(1);
  const [historyPage, setHistoryPage] = useState(1);
  const pageLimit = 8;
  const historyLimit = 5;

  const { data: reminders = [], isLoading, refetch } = useQuery({
    queryKey: ['pendingFeeReminders', filter],
    queryFn: () => api.getPendingReminders({ status: filter }),
  });

  const { data: history = [], refetch: refetchHistory } = useQuery({
    queryKey: ['reminderHistory'],
    queryFn: () => api.getReminderHistory(),
  });

  const handleSendSingle = async (item: any) => {
    try {
      await api.sendReminder({
        studentId: item.studentId,
        installmentId: item.installmentId,
        channel: 'EMAIL',
      });
      setSuccessMsg(`Reminder successfully dispatched to ${item.studentName}!`);
      setTimeout(() => setSuccessMsg(null), 4000);
      refetch();
      refetchHistory();
    } catch (err: any) {
      alert(err.message || 'Failed to dispatch reminder');
    }
  };

  const handleBulkRemind = async () => {
    setDispatching(true);
    try {
      const res = await api.sendBulkReminders({ daysOverdueMin: 1 });
      setSuccessMsg(res.message);
      setTimeout(() => setSuccessMsg(null), 5000);
      refetch();
      refetchHistory();
    } catch (err: any) {
      alert(err.message || 'Failed to send bulk reminders');
    } finally {
      setDispatching(false);
    }
  };

  const overdueCount = reminders.filter((r: any) => r.isOverdue).length;
  const totalPages = Math.max(1, Math.ceil(reminders.length / pageLimit));
  const safePage = Math.min(page, totalPages);
  const paginatedReminders = reminders.slice((safePage - 1) * pageLimit, safePage * pageLimit);

  const historyTotalPages = Math.max(1, Math.ceil(history.length / historyLimit));
  const safeHistoryPage = Math.min(historyPage, historyTotalPages);
  const paginatedHistory = history.slice((safeHistoryPage - 1) * historyLimit, safeHistoryPage * historyLimit);

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Fee Reminders & Overdue Tracking</h2>
          <p className="text-xs text-slate-500 font-medium mt-0.5">
            Monitor approaching due dates, track overdue installments, and send multi-channel notices
          </p>
        </div>

        <button
          onClick={handleBulkRemind}
          disabled={dispatching || overdueCount === 0}
          className="inline-flex items-center gap-2 px-4 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-sm shadow-rose-600/20 transition-all hover:scale-[1.02]"
        >
          <Send className="w-4 h-4" />
          <span>{dispatching ? 'Sending...' : `Send Notices to All Overdue (${overdueCount})`}</span>
        </button>
      </div>

      {successMsg && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
        {(['all', 'overdue', 'upcoming'] as const).map((t) => (
          <button
            key={t}
            onClick={() => {
              setFilter(t);
              setPage(1);
            }}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold capitalize transition-colors cursor-pointer ${
              filter === t
                ? 'bg-[#121110] text-white'
                : 'text-[#575049] hover:bg-[#F3ECE1]'
            }`}
          >
            {t === 'all' ? 'All Pending' : t === 'overdue' ? `Overdue (${overdueCount})` : 'Upcoming Dues'}
          </button>
        ))}
      </div>

      {/* Reminders List */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 uppercase font-semibold border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Student & Contact</th>
                <th className="py-3 px-4">Installment Title</th>
                <th className="py-3 px-4">Pending Due</th>
                <th className="py-3 px-4">Due Date</th>
                <th className="py-3 px-4">Status / Timing</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    Scanning due date records...
                  </td>
                </tr>
              ) : reminders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    No pending fee dues found for this criteria!
                  </td>
                </tr>
              ) : (
                paginatedReminders.map((r: any) => (
                  <tr key={r.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4">
                      <p className="font-bold text-slate-900">{r.studentName}</p>
                      <p className="text-[11px] text-slate-500 font-mono">
                        {r.rollNumber} • {r.courseCode}
                      </p>
                      <p className="text-[10px] text-slate-400">{r.email}</p>
                    </td>

                    <td className="py-3.5 px-4 font-semibold text-slate-800">
                      {r.title}
                    </td>

                    <td className="py-3.5 px-4 font-bold text-rose-600 text-sm">
                      ₹{r.remainingAmount.toLocaleString('en-IN')}
                    </td>

                    <td className="py-3.5 px-4 font-mono text-slate-600">
                      {new Date(r.dueDate).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </td>

                    <td className="py-3.5 px-4">
                      {r.isOverdue ? (
                        <span className="inline-flex items-center gap-1 font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2.5 py-0.5 rounded-full">
                          <AlertTriangle className="w-3 h-3 text-rose-500" />
                          <span>{r.daysOverdue} Days Overdue</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-semibold text-blue-700 bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-full">
                          <Clock className="w-3 h-3 text-blue-500" />
                          <span>Due in {r.daysUntilDue} Days</span>
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => handleSendSingle(r)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-100 text-slate-900 font-bold rounded-lg text-xs transition-colors"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        <span>Send Notice</span>
                      </button>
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
          totalItems={reminders.length}
          limit={pageLimit}
          onPageChange={setPage}
        />
      </div>

      {/* Reminder Dispatch Logs History */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="p-6 pb-4">
        <h3 className="text-base font-bold text-slate-900 mb-1">Recent Reminder Logs</h3>
        <p className="text-xs text-slate-500 mb-4">Official notices generated and dispatched</p>

        <div className="space-y-3">
          {history.length === 0 ? (
            <p className="text-xs text-slate-400">No reminder notices dispatched yet.</p>
          ) : (
            paginatedHistory.map((log: any) => (
              <div
                key={log.id}
                className="p-3 bg-slate-50 rounded-xl border border-slate-100 flex items-center justify-between text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-800">
                      {log.student?.firstName} {log.student?.lastName} ({log.student?.rollNumber})
                    </span>
                    <span className="px-2 py-0.2 rounded bg-purple-100 text-purple-700 text-[10px] font-semibold">
                      {log.channel}
                    </span>
                  </div>
                  <p className="text-slate-600 mt-1 line-clamp-1">{log.message}</p>
                </div>
                <div className="text-right shrink-0">
                  <span className="font-bold text-rose-600 block">₹{log.pendingAmount.toLocaleString('en-IN')}</span>
                  <span className="text-[10px] text-slate-400">
                    {new Date(log.sentAt || log.createdAt).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                    })}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
        </div>
        <Pagination
          currentPage={safeHistoryPage}
          totalPages={historyTotalPages}
          totalItems={history.length}
          limit={historyLimit}
          onPageChange={setHistoryPage}
        />
      </div>
    </div>
  );
};
