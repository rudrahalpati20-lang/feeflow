import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { Pagination } from '../../components/Pagination';
import {
  Mail,
  Search,
  Sparkles,
  Send,
  CheckCircle2,
  FileText,
  AlertCircle,
  PlusCircle,
  Clock,
  ChevronRight,
  ArrowLeft,
  RefreshCw,
  X,
  InboxIcon,
  User,
  GraduationCap,
  CreditCard,
  ExternalLink,
} from 'lucide-react';

export const StudentEnquiries: React.FC = () => {
  const queryClient = useQueryClient();

  const [filterStatus, setFilterStatus] = useState<'ALL' | 'OPEN' | 'RESOLVED'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const pageLimit = 8;
  // When null, show the BIG spacious Inbox. When set, show the BIG detailed view!
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [inboundStudentId, setInboundStudentId] = useState('');
  const [inboundSubject, setInboundSubject] = useState('');
  const [inboundMessage, setInboundMessage] = useState('');

  const [replyText, setReplyText] = useState('');
  const [attachReceipt, setAttachReceipt] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const showToast = (type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 5000);
  };

  const { data: tickets = [], isLoading, refetch } = useQuery({
    queryKey: ['helpdeskTickets', filterStatus],
    queryFn: () => api.getEnquiries(filterStatus === 'ALL' ? undefined : filterStatus),
  });

  const { data: studentsRes } = useQuery({
    queryKey: ['studentsForHelpdesk'],
    queryFn: () => api.getStudents({ limit: '50' }),
  });
  const students = studentsRes?.data || [];

  const filteredTickets = tickets.filter((t: any) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    const name = `${t.student?.firstName || ''} ${t.student?.lastName || ''}`.toLowerCase();
    return (
      name.includes(q) ||
      (t.student?.rollNumber || '').toLowerCase().includes(q) ||
      (t.ticketNumber || '').toLowerCase().includes(q) ||
      (t.studentQuery || '').toLowerCase().includes(q) ||
      (t.subject || '').toLowerCase().includes(q)
    );
  });

  const activeTicket = tickets.find((t: any) => t.id === selectedTicketId) || null;
  const totalPages = Math.max(1, Math.ceil(filteredTickets.length / pageLimit));
  const safePage = Math.min(page, totalPages);
  const paginatedTickets = filteredTickets.slice((safePage - 1) * pageLimit, safePage * pageLimit);

  React.useEffect(() => {
    if (activeTicket) {
      setReplyText(activeTicket.aiAutoReply || '');
      const isReceipt =
        activeTicket.category === 'RECEIPT_REQUEST' ||
        (activeTicket.studentQuery || '').toLowerCase().includes('receipt');
      setAttachReceipt(isReceipt && !!activeTicket.latestReceipt);
    }
  }, [activeTicket?.id]);

  const createMutation = useMutation({
    mutationFn: (d: { studentId: string; subject: string; message: string }) =>
      api.createInboundEmailTicket(d),
    onSuccess: (res) => {
      showToast('success', res.message || 'Ticket created & confirmation email sent!');
      setIsModalOpen(false);
      setInboundSubject('');
      setInboundMessage('');
      setInboundStudentId('');
      refetch();
      queryClient.invalidateQueries({ queryKey: ['helpdeskTickets'] });
      if (res.ticket?.id) setSelectedTicketId(res.ticket.id);
    },
    onError: (err: any) => showToast('error', err.message || 'Failed to create ticket.'),
  });

  const replyMutation = useMutation({
    mutationFn: (d: any) => api.replyEmailTicket(d),
    onSuccess: (res) => {
      showToast('success', res.message || 'Official email reply dispatched & ticket marked RESOLVED!');
      refetch();
      queryClient.invalidateQueries({ queryKey: ['helpdeskTickets'] });
    },
    onError: (err: any) => showToast('error', err.message || 'Failed to send reply.'),
  });

  const totalCount = tickets.length;
  const openCount = tickets.filter((t: any) => t.status === 'OPEN').length;
  const resolvedCount = tickets.filter((t: any) => t.status === 'RESOLVED' || t.status === 'AUTO_ANSWERED').length;

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      {/* ── Top Bar Header ─────────────────────────────────────── */}
      <div className="bg-white border-b border-slate-200 px-8 py-5 sticky top-0 z-20 shadow-xs">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            {selectedTicketId && (
              <button
                onClick={() => setSelectedTicketId(null)}
                className="inline-flex items-center gap-2 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold transition-all"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to Inbox</span>
              </button>
            )}
            <div>
              <div className="flex items-center gap-2 text-slate-500 text-xs font-semibold uppercase tracking-wider">
                <Mail className="w-4 h-4 text-slate-900" />
                <span>Principal Email Enquiry Desk</span>
              </div>
              <h1 className="text-xl font-black text-slate-900 tracking-tight">
                {selectedTicketId && activeTicket
                  ? `Ticket #${activeTicket.ticketNumber} – ${activeTicket.student?.firstName} ${activeTicket.student?.lastName}`
                  : 'Student Email Enquiries'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => refetch()}
              className="p-2.5 bg-white border border-slate-200 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors"
              title="Refresh Emails"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              onClick={() => setIsModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-900 hover:bg-black text-white rounded-xl text-xs font-bold shadow-xs transition-all"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Simulate Inbound Email</span>
            </button>
          </div>
        </div>
      </div>

      {/* ── Toast Alert ───────────────────────────────────────────── */}
      {toast && (
        <div
          className={`mx-8 mt-4 max-w-6xl mx-auto px-5 py-3.5 rounded-xl border flex items-center justify-between gap-3 text-xs font-semibold shadow-sm ${
            toast.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{toast.text}</span>
          </div>
          <button onClick={() => setToast(null)} className="text-current opacity-60 hover:opacity-100">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════
          VIEW 1: BIG SPACIOUS INBOX (When no ticket is selected)
      ══════════════════════════════════════════════════════════════ */}
      {!selectedTicketId && (
        <div className="max-w-6xl mx-auto px-8 py-6 space-y-6">
          {/* Top 3 Metric Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">Total Email Tickets</p>
                <p className="text-3xl font-black text-slate-900">{totalCount}</p>
                <p className="text-[11px] text-slate-400 mt-1">All logged inquiries</p>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-800">
                <Mail className="w-6 h-6" />
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-amber-600 mb-1">Open / Needs Action</p>
                <p className="text-3xl font-black text-slate-900">{openCount}</p>
                <p className="text-[11px] text-amber-600 mt-1">🟡 Awaiting official email reply</p>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-amber-50 flex items-center justify-center text-amber-600">
                <Clock className="w-6 h-6" />
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-600 mb-1">Resolved & Emailed</p>
                <p className="text-3xl font-black text-slate-900">{resolvedCount}</p>
                <p className="text-[11px] text-emerald-600 mt-1">🟢 Response & receipt dispatched</p>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-600">
                <CheckCircle2 className="w-6 h-6" />
              </div>
            </div>
          </div>

          {/* Search Bar & Status Filters */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="relative w-full md:w-96">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Search by student name, roll #, ticket #, or query..."
                className="w-full pl-10 pr-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-slate-900 focus:bg-white transition-all"
              />
            </div>

            <div className="flex gap-2 w-full md:w-auto">
              {(['ALL', 'OPEN', 'RESOLVED'] as const).map((s) => (
                <button
                  key={s}
                  onClick={() => {
                    setFilterStatus(s);
                    setPage(1);
                  }}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
                    filterStatus === s
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {s === 'ALL' ? `All (${totalCount})` : s === 'OPEN' ? `🟡 Open (${openCount})` : `🟢 Resolved (${resolvedCount})`}
                </button>
              ))}
            </div>
          </div>

          {/* BIG Spacious Student Email List */}
          <div className="space-y-3">
            {isLoading ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-400 text-sm">
                Loading student emails...
              </div>
            ) : filteredTickets.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center space-y-3">
                <InboxIcon className="w-12 h-12 text-slate-300 mx-auto" />
                <h3 className="text-base font-bold text-slate-800">No Student Emails Found</h3>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  When students send an email from mobile Gmail, it will appear here as a ticket. Click "Simulate Inbound Email" above to test.
                </p>
              </div>
            ) : (
              paginatedTickets.map((t: any) => {
                const isOpen = t.status === 'OPEN';
                return (
                  <div
                    key={t.id}
                    onClick={() => setSelectedTicketId(t.id)}
                    className="bg-white hover:bg-slate-50/80 rounded-2xl border border-slate-200 hover:border-slate-400/80 p-5 shadow-xs transition-all cursor-pointer group flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-4 flex-1 min-w-0">
                      {/* Avatar */}
                      <div className="w-11 h-11 rounded-2xl bg-slate-900 text-white flex items-center justify-center font-bold text-sm shrink-0 shadow-xs">
                        {t.student?.firstName ? t.student.firstName.charAt(0).toUpperCase() : 'S'}
                      </div>

                      {/* Content */}
                      <div className="space-y-1.5 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-black text-slate-900">
                            {t.ticketNumber}
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase inline-flex items-center gap-1 ${
                              isOpen
                                ? 'bg-amber-100 text-amber-900 border border-amber-200'
                                : 'bg-emerald-100 text-emerald-900 border border-emerald-200'
                            }`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${isOpen ? 'bg-amber-500' : 'bg-emerald-500'}`} />
                            {isOpen ? 'OPEN (Pending Reply)' : 'RESOLVED'}
                          </span>
                          {t.receiptNumber && (
                            <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-slate-900 text-white">
                              Receipt: {t.receiptNumber}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-bold text-slate-900 group-hover:text-slate-800 transition-colors">
                            {t.student?.firstName} {t.student?.lastName}
                          </h3>
                          <span className="text-xs text-slate-500 font-medium">
                            ({t.student?.rollNumber} · {t.student?.course?.code || 'Student'})
                          </span>
                          <span className="text-xs text-slate-400">• {t.student?.email}</span>
                        </div>

                        {t.subject && (
                          <div className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                            <span className="text-[10px] font-bold px-1.5 py-0.5 bg-slate-100 text-slate-600 rounded">Subject:</span>
                            <span className="line-clamp-1">{t.subject}</span>
                          </div>
                        )}

                        <p className="text-xs text-slate-600 line-clamp-1 italic">
                          "{t.studentQuery}"
                        </p>
                      </div>
                    </div>

                    {/* Right side status & action */}
                    <div className="flex items-center justify-between md:justify-end gap-4 shrink-0 border-t md:border-t-0 pt-3 md:pt-0 border-slate-100">
                      <div className="text-right">
                        <span className="text-[11px] text-slate-400 block font-medium">
                          {new Date(t.createdAt).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        <span className="text-[10px] text-slate-500 font-semibold group-hover:text-slate-900 transition-colors">
                          Click to view details & reply →
                        </span>
                      </div>
                      <div className="w-8 h-8 rounded-xl bg-slate-100 group-hover:bg-slate-900 group-hover:text-white flex items-center justify-center text-slate-400 transition-colors">
                        <ChevronRight className="w-4 h-4" />
                      </div>
                    </div>
                  </div>
                );
              })
            )}
            <div className="rounded-2xl overflow-hidden border border-slate-200 shadow-xs">
              <Pagination
                currentPage={safePage}
                totalPages={totalPages}
                totalItems={filteredTickets.length}
                limit={pageLimit}
                onPageChange={setPage}
              />
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════
          VIEW 2: BIG DETAILED VIEW (When user clicks an email)
      ══════════════════════════════════════════════════════════════ */}
      {selectedTicketId && activeTicket && (
        <div className="max-w-5xl mx-auto px-8 py-6 space-y-6">
          {/* Back button link */}
          <div className="flex items-center justify-between">
            <button
              onClick={() => setSelectedTicketId(null)}
              className="inline-flex items-center gap-2 text-xs font-bold text-slate-600 hover:text-slate-900 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to all student emails</span>
            </button>
            <span className="text-xs text-slate-400 font-mono">
              Received: {new Date(activeTicket.createdAt).toLocaleString('en-IN', {
                day: '2-digit', month: 'short', year: 'numeric',
                hour: '2-digit', minute: '2-digit',
              })}
            </span>
          </div>

          {/* ── CARD 1: Student Profile & Live College Ledger ── */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-slate-900 text-white flex items-center justify-center font-bold text-base shrink-0">
                  {activeTicket.student?.firstName?.charAt(0).toUpperCase()}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-black text-slate-900">
                      {activeTicket.student?.firstName} {activeTicket.student?.lastName}
                    </h2>
                    <span
                      className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase ${
                        activeTicket.status === 'OPEN'
                          ? 'bg-amber-100 text-amber-900 border border-amber-200'
                          : 'bg-emerald-100 text-emerald-900 border border-emerald-200'
                      }`}
                    >
                      {activeTicket.status === 'OPEN' ? '🟡 OPEN TICKET' : '🟢 RESOLVED & EMAILED'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Roll: <strong className="text-slate-900 font-mono">{activeTicket.student?.rollNumber}</strong> • Course: <strong>{activeTicket.student?.course?.name} ({activeTicket.student?.course?.code})</strong> • Semester {activeTicket.student?.currentSemester}
                  </p>
                </div>
              </div>

              <div className="text-left sm:text-right text-xs text-slate-500">
                <span>Student Email: </span>
                <strong className="text-slate-900 block font-mono">{activeTicket.student?.email}</strong>
              </div>
            </div>

            {/* Live Fee Ledger Figures */}
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                Live College Fee Ledger Status
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-slate-50 rounded-xl p-4 border border-slate-100">
                <div>
                  <span className="text-[10px] font-bold text-slate-500 uppercase">Total Agreed Program Fee</span>
                  <p className="text-lg font-black text-slate-900 mt-0.5">
                    ₹{(activeTicket.student?.totalAgreedFee || 0).toLocaleString('en-IN')}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-emerald-700 uppercase">Total Fees Paid To Date</span>
                  <p className="text-lg font-black text-emerald-700 mt-0.5">
                    ₹{(activeTicket.totalPaid || 0).toLocaleString('en-IN')}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-rose-700 uppercase">Remaining Pending Balance</span>
                  <p className="text-lg font-black text-rose-700 mt-0.5">
                    ₹{(activeTicket.balanceRemaining || 0).toLocaleString('en-IN')}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* ── CARD 2: Student's Incoming Email Message (From Mobile Gmail) ── */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-slate-100 flex items-center justify-center text-slate-700">
                <Mail className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Student's Email Subject & Message (Inbound)</h3>
                <p className="text-[11px] text-slate-500">Sent by student via mobile Gmail</p>
              </div>
            </div>

            {/* Email Subject Box */}
            <div className="bg-slate-100/70 border border-slate-200 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 bg-white px-2 py-0.5 rounded border border-slate-200">
                  Email Subject
                </span>
                <span className="text-xs font-black text-slate-900">
                  {activeTicket.subject || 'Academic & Fee Inquiry'}
                </span>
              </div>
              <span className="text-[11px] text-slate-500 font-mono">
                From: {activeTicket.student?.email}
              </span>
            </div>

            {/* Original Question Body */}
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                Student's Question / Query:
              </span>
              <div className="bg-slate-50 border-l-4 border-slate-900 rounded-r-xl p-5 text-sm text-slate-800 leading-relaxed italic">
                "{activeTicket.studentQuery}"
              </div>
            </div>

            {/* Instant AI Auto-Answer Sent to Student */}
            {activeTicket.aiAutoReply && (
              <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-4 text-emerald-950 flex items-start gap-3">
                <Sparkles className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 block">
                    🤖 Instant AI Auto-Reply Emailed Back to Student:
                  </span>
                  <p className="text-xs text-emerald-900 leading-relaxed font-medium">
                    {activeTicket.aiAutoReply}
                  </p>
                </div>
              </div>
            )}

            {/* AI Polished formal version */}
            {activeTicket.aiPolishedQuery && (
              <div className="bg-slate-900 rounded-xl p-4 text-white flex items-start gap-3">
                <Sparkles className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                    ⚡ Groq AI Polished (Formal English Translation):
                  </span>
                  <p className="text-xs text-white leading-relaxed">
                    {activeTicket.aiPolishedQuery}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* ── CARD 3: Official Email Reply (SendGrid Outbound) ── */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-slate-100 flex items-center justify-center text-slate-700">
                  <Send className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Official Email Response to Student</h3>
                  <p className="text-[11px] text-slate-500">Auto-calculated by AI from live college ledger</p>
                </div>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 bg-slate-100 text-slate-600 rounded">
                Delivered via SendGrid
              </span>
            </div>

            <textarea
              rows={6}
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder="Official reply message that will be delivered to student's email..."
              className="w-full p-4 text-xs font-sans bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:bg-white focus:border-slate-900 focus:outline-none transition-all leading-relaxed resize-none"
            />
          </div>

          {/* ── CARD 4: Verified Fee Receipt Attachment (If requested) ── */}
          {activeTicket.latestReceipt && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-800">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">
                      Official Fee Receipt: {activeTicket.latestReceipt.receiptNumber}
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      Paid: <strong>₹{activeTicket.latestReceipt.amountPaid?.toLocaleString('en-IN')}</strong> via {activeTicket.latestReceipt.paymentMethod}
                    </p>
                  </div>
                </div>

                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={attachReceipt}
                    onChange={(e) => setAttachReceipt(e.target.checked)}
                    className="w-4 h-4 text-slate-900 rounded border-slate-300 focus:ring-slate-900"
                  />
                  <span className="text-xs font-bold text-slate-900">
                    Attach Stamped Receipt in Email
                  </span>
                </label>
              </div>

              {attachReceipt && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5 text-xs text-emerald-800 font-medium">
                  ✅ The official printable stamped certificate box and PDF download link will be embedded into this email response.
                </div>
              )}
            </div>
          )}

          {/* ── CARD 5: Send Action Bar ── */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="text-xs text-slate-500">
              Recipient Email: <strong className="text-slate-900 font-mono">{activeTicket.student?.email}</strong>
            </div>

            <button
              type="button"
              disabled={!replyText.trim() || replyMutation.isPending}
              onClick={() =>
                replyMutation.mutate({
                  ticketId: activeTicket.id,
                  officialAnswer: replyText,
                  attachReceipt,
                  receiptId: activeTicket.latestReceipt?.id,
                })
              }
              className="inline-flex items-center justify-center gap-2.5 px-8 py-3 bg-slate-900 hover:bg-black text-white text-xs font-bold rounded-xl shadow-xs transition-all disabled:opacity-40"
            >
              <Send className="w-4 h-4" />
              <span>
                {replyMutation.isPending
                  ? 'Dispatching via SendGrid...'
                  : activeTicket.status === 'RESOLVED'
                  ? 'Resend Official Email Reply'
                  : 'Send Email Response & Resolve Ticket'}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* ══════════ MODAL: Inbound Student Email Simulator ══════════ */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full border border-slate-200 overflow-hidden animate-in fade-in duration-150">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Mail className="w-5 h-5 text-slate-900" />
                <h3 className="font-bold text-sm text-slate-900">Simulate Inbound Student Email</h3>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!inboundStudentId) return showToast('error', 'Please select a student.');
                if (!inboundMessage.trim()) return showToast('error', 'Please enter a message.');
                createMutation.mutate({
                  studentId: inboundStudentId,
                  subject: inboundSubject || 'Student Fee Inquiry',
                  message: inboundMessage,
                });
              }}
              className="p-6 space-y-4"
            >
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Student Sender *
                </label>
                <select
                  required
                  value={inboundStudentId}
                  onChange={(e) => setInboundStudentId(e.target.value)}
                  className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-slate-900"
                >
                  <option value="">-- Choose Student Sender --</option>
                  {students.map((s: any) => (
                    <option key={s.id} value={s.id}>
                      {s.firstName} {s.lastName} ({s.rollNumber}) – {s.email}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Email Subject
                </label>
                <input
                  type="text"
                  value={inboundSubject}
                  onChange={(e) => setInboundSubject(e.target.value)}
                  placeholder="e.g. Request for official fee receipt"
                  className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-slate-900"
                />
              </div>

              {/* Preset buttons */}
              <div>
                <span className="text-[11px] font-semibold text-slate-500">Quick Email Templates:</span>
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setInboundSubject('Need fee payment receipt on email');
                      setInboundMessage('Sir maine 5000 pay kiye the, mujhe mera fee receipt email par bhej do.');
                    }}
                    className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-medium"
                  >
                    📄 Request Fee Receipt
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setInboundSubject('Mera total fee aur pending balance kitna hai?');
                      setInboundMessage('Hello Sir, please check my account and let me know my remaining fee balance.');
                    }}
                    className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-medium"
                  >
                    💰 Balance Inquiry
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Student Email Message (Hindi / English) *
                </label>
                <textarea
                  rows={4}
                  required
                  value={inboundMessage}
                  onChange={(e) => setInboundMessage(e.target.value)}
                  placeholder="e.g. Sir maine fee pay kar di hai, please receipt bhej do..."
                  className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-slate-900 resize-none leading-relaxed"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-slate-900 hover:bg-black disabled:opacity-50"
                >
                  {createMutation.isPending ? 'Creating Ticket...' : 'Create Email Ticket'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default StudentEnquiries;
