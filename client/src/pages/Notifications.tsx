import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { Mail, Send, CheckCircle2, AlertCircle, Clock, ShieldCheck, RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Pagination } from '../components/Pagination';

export const Notifications: React.FC = () => {
  const { user } = useAuth();
  const [testEmail, setTestEmail] = useState('');
  const [testLoading, setTestLoading] = useState(false);
  const [testMsg, setTestMsg] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const pageLimit = 10;

  const { data: emails = [], isLoading, refetch } = useQuery({
    queryKey: ['emailNotificationsHistory'],
    queryFn: () => api.getEmailHistory(),
  });

  const totalPages = Math.max(1, Math.ceil(emails.length / pageLimit));
  const safePage = Math.min(page, totalPages);
  const paginatedEmails = emails.slice((safePage - 1) * pageLimit, safePage * pageLimit);

  const handleSendTest = async (e: React.FormEvent) => {
    e.preventDefault();
    setTestLoading(true);
    setTestMsg(null);
    try {
      const res = await api.testSendEmail(testEmail || undefined);
      if (res.success) {
        setTestMsg('✅ Live email successfully dispatched via SendGrid (Sender: gepic3287@gmail.com)!');
      } else {
        setTestMsg(`⚠️ SendGrid status: ${res.error || 'Check email logs'}`);
      }
      refetch();
    } catch (err: any) {
      setTestMsg(`❌ Error: ${err.message}`);
    } finally {
      setTestLoading(false);
    }
  };

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Email Notifications & SendGrid Audit</h2>
          <p className="text-xs text-slate-500 font-medium mt-0.5">
            Real-time delivery log for transactional payment receipts, fee reminders, and AI auto-replies
          </p>
        </div>

        <button
          onClick={() => refetch()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold rounded-lg shadow-2xs"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh Logs</span>
        </button>
      </div>

      {/* Admin Test Send Box */}
      {user?.role === 'PRINCIPAL' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
          <div className="flex items-center gap-2">
            <Mail className="w-4 h-4 text-slate-900" />
            <h3 className="text-sm font-bold text-slate-900">SendGrid Live Dispatch Tester</h3>
          </div>
          <p className="text-xs text-slate-500">
            Send a live verification email using your configured SendGrid API key and sender <strong>gepic3287@gmail.com</strong>.
          </p>

          <form onSubmit={handleSendTest} className="flex flex-col sm:flex-row gap-2 max-w-lg">
            <input
              type="email"
              value={testEmail}
              onChange={(e) => setTestEmail(e.target.value)}
              placeholder="Enter destination email address..."
              className="flex-1 text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
            <button
              type="submit"
              disabled={testLoading}
              className="ff-btn-primary px-5 py-2 text-xs shrink-0 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{testLoading ? 'Sending...' : 'Send Live Test Email'}</span>
            </button>
          </form>

          {testMsg && <p className="text-xs font-medium text-slate-700">{testMsg}</p>}
        </div>
      )}

      {/* Email Logs Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 uppercase font-semibold border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Recipient</th>
                <th className="py-3 px-4">Subject</th>
                <th className="py-3 px-4">Email Type</th>
                <th className="py-3 px-4">Channel / Gateway</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    Loading SendGrid logs...
                  </td>
                </tr>
              ) : emails.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    No email notifications logged yet.
                  </td>
                </tr>
              ) : (
                paginatedEmails.map((e: any) => (
                  <tr key={e.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-semibold text-slate-900">
                      {e.recipientEmail}
                      {e.student && (
                        <span className="block text-[11px] text-slate-500 font-normal">
                          {e.student.firstName} {e.student.lastName} ({e.student.rollNumber})
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-slate-700 font-medium max-w-xs truncate">
                      {e.subject}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 font-semibold text-[10px]">
                        {e.type}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[11px] text-slate-500">
                      SendGrid v3
                    </td>
                    <td className="py-3.5 px-4">
                      {e.status === 'SENT' ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full font-bold text-[10px]">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          <span>Sent</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-full font-bold text-[10px]">
                          <AlertCircle className="w-3 h-3 text-rose-600" />
                          <span>{e.status}</span>
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right text-slate-500 font-mono text-[11px]">
                      {new Date(e.sentAt).toLocaleString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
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
          totalItems={emails.length}
          limit={pageLimit}
          onPageChange={setPage}
        />
      </div>
    </div>
  );
};
