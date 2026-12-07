import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { Pagination } from '../../components/Pagination';
import {
  Sparkles,
  BrainCircuit,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Send,
  Download,
  BadgePercent,
  Split,
  XCircle,
  ShieldCheck,
  ShieldAlert,
  Clock,
  Award,
  X,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';

export const AdminFinanceAI: React.FC = () => {
  const queryClient = useQueryClient();
  const [question, setQuestion] = useState('');
  const [copilotHistory, setCopilotHistory] = useState<
    Array<{ q: string; a: string; matchedStudents?: any[] }>
  >([]);
  const [riskFilter, setRiskFilter] = useState<'ALL' | 'HIGH' | 'MEDIUM' | 'LOW'>('ALL');
  const [toast, setToast] = useState<string | null>(null);
  const [perDayFine, setPerDayFine] = useState('50');
  const [fineCap, setFineCap] = useState('1000');
  const [riskPage, setRiskPage] = useState(1);
  const [emiPage, setEmiPage] = useState(1);
  const riskLimit = 8;
  const emiLimit = 5;

  // Scholarship / Concession Modal state
  const [concessionStudent, setConcessionStudent] = useState<any | null>(null);
  const [concessionAmount, setConcessionAmount] = useState('');
  const [concessionNote, setConcessionNote] = useState('Merit Scholarship Concession');

  const { data: riskData, isLoading: riskLoading } = useQuery({
    queryKey: ['financeRiskInsights'],
    queryFn: () => api.getFinanceRiskInsights(),
  });

  const { data: emiRequests = [], isLoading: emiLoading } = useQuery({
    queryKey: ['adminEmiRequests'],
    queryFn: () => api.getEmiRequests(),
  });

  const copilotMutation = useMutation({
    mutationFn: (q: string) => api.askCfoCopilot(q),
    onSuccess: (res, q) => {
      setCopilotHistory((prev) => [
        { q, a: res.answer, matchedStudents: res.matchedStudents || [] },
        ...prev,
      ]);
      setQuestion('');
    },
  });

  const applyLateFineMutation = useMutation({
    mutationFn: () =>
      api.applyLateFines({ perDayFine: Number(perDayFine) || 50, maxCap: Number(fineCap) || 1000 }),
    onSuccess: (res) => {
      setToast(res.message);
      queryClient.invalidateQueries({ queryKey: ['financeRiskInsights'] });
      setTimeout(() => setToast(null), 5000);
    },
  });

  const emiReviewMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'APPROVED' | 'REJECTED' }) =>
      api.reviewEmiRequest(id, status),
    onSuccess: (res) => {
      setToast(`Smart EMI ${res.requestNumber} marked ${res.status}!`);
      queryClient.invalidateQueries({ queryKey: ['adminEmiRequests'] });
      queryClient.invalidateQueries({ queryKey: ['financeRiskInsights'] });
      setTimeout(() => setToast(null), 4000);
    },
  });

  const concessionMutation = useMutation({
    mutationFn: (payload: { studentId: string; amount: number; note: string }) => api.applyConcession(payload),
    onSuccess: (res) => {
      setToast(res.message);
      setConcessionStudent(null);
      setConcessionAmount('');
      queryClient.invalidateQueries({ queryKey: ['financeRiskInsights'] });
      setTimeout(() => setToast(null), 4000);
    },
  });

  const handleDownloadCsv = async () => {
    const token = localStorage.getItem('campuspay_token') || localStorage.getItem('feeflow_token');
    const res = await fetch(api.getAuditCsvUrl(), {
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `feeflow-audit-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const summary = riskData?.summary || {
    totalStudents: 0,
    highRiskCount: 0,
    mediumRiskCount: 0,
    lowRiskCount: 0,
    atRiskRevenue: 0,
    forecast30Day: 0,
    forecast60Day: 0,
    forecast90Day: 0,
  };
  const cashflowSeries = riskData?.cashflowSeries || [];
  const anomalies = riskData?.anomalies || [];
  const scholarshipRecommendations = riskData?.scholarshipRecommendations || [];
  const students = (riskData?.students || []).filter((s: any) =>
    riskFilter === 'ALL' ? true : s.riskLevel === riskFilter
  );
  const riskTotalPages = Math.max(1, Math.ceil(students.length / riskLimit));
  const safeRiskPage = Math.min(riskPage, riskTotalPages);
  const paginatedStudents = students.slice((safeRiskPage - 1) * riskLimit, safeRiskPage * riskLimit);

  const emiTotalPages = Math.max(1, Math.ceil(emiRequests.length / emiLimit));
  const safeEmiPage = Math.min(emiPage, emiTotalPages);
  const paginatedEmiRequests = emiRequests.slice((safeEmiPage - 1) * emiLimit, safeEmiPage * emiLimit);

  const quickPrompts = [
    'Which course has the highest overdue fees?',
    'BCA me kis-kis ka 15000 se zyada due hai?',
    'Summarize our total collected vs pending revenue.',
  ];

  return (
    <div className="p-4 sm:p-8 space-y-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-orange-700 bg-[#FFF4EB] border border-orange-200 px-3 py-1 rounded-full mb-2">
            <BrainCircuit className="w-3.5 h-3.5" />
            <span>Core Fee Intelligence</span>
          </div>
          <h2 className="text-2xl font-black text-[#181512] tracking-tight">
            AI Finance CFO, Risk Radar &amp; Smart EMI
          </h2>
          <p className="text-xs text-[#6E655D] mt-0.5">
            AI-powered cashflow forecasting, defaulter prediction, custom EMI underwriting &amp; scholarship waivers
          </p>
        </div>

        <button
          onClick={handleDownloadCsv}
          className="ff-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-xs self-start sm:self-auto cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>Export Audit CSV</span>
        </button>
      </div>

      {toast && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs rounded-xl flex items-center gap-2 font-semibold">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Forecast & Risk KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-500">30-Day AI Cashflow Forecast</p>
            <p className="text-2xl font-black text-slate-900 mt-1">
              ₹{summary.forecast30Day.toLocaleString('en-IN')}
            </p>
            <p className="text-[11px] text-emerald-600 font-semibold mt-0.5">Risk-weighted expected recovery</p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
            <TrendingUp className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-500">High-Risk Defaulters</p>
            <p className="text-2xl font-black text-rose-700 mt-1">{summary.highRiskCount} Students</p>
            <p className="text-[11px] text-slate-500 mt-0.5">{summary.mediumRiskCount} Medium Risk monitored</p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-rose-50 text-rose-700 flex items-center justify-center">
            <AlertTriangle className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-500">At-Risk Pending Revenue</p>
            <p className="text-2xl font-black text-slate-900 mt-1">
              ₹{summary.atRiskRevenue.toLocaleString('en-IN')}
            </p>
            <p className="text-[11px] text-amber-700 font-semibold mt-0.5">Eligible for Smart EMI Split</p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center">
            <Split className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Principal AI Finance CFO Copilot */}
      <div className="bg-[#121110] text-white rounded-3xl p-6 shadow-elevated border border-white/10 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-orange-500/20 flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-orange-400" />
            </div>
            <div>
              <h3 className="text-base font-black tracking-tight">AI Finance CFO Copilot</h3>
              <p className="text-xs text-white/60">
                Ask any financial, course-wise pending, or defaulter question grounded in live ledger records
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {quickPrompts.map((qp) => (
            <button
              key={qp}
              type="button"
              onClick={() => copilotMutation.mutate(qp)}
              disabled={copilotMutation.isPending}
              className="px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs text-white/85 font-medium transition-colors cursor-pointer"
            >
              {qp}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (question.trim().length >= 2) copilotMutation.mutate(question.trim());
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask AI CFO e.g. 'Which BCA students have overdue fees?'"
            className="flex-1 px-4 py-2.5 rounded-full bg-white/10 border border-white/15 text-xs text-white placeholder-white/45 focus:outline-none focus:ring-2 focus:ring-orange-400"
          />
          <button
            type="submit"
            disabled={copilotMutation.isPending || !question.trim()}
            className="ff-btn-primary px-5 py-2.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{copilotMutation.isPending ? 'Analyzing...' : 'Ask CFO'}</span>
          </button>
        </form>

        {copilotHistory.length > 0 && (
          <div className="space-y-3 pt-2 max-h-96 overflow-y-auto">
            {copilotHistory.map((item, idx) => (
              <div key={idx} className="bg-white/5 border border-white/10 rounded-2xl p-4 space-y-2.5">
                <p className="text-[11px] font-bold text-emerald-400">Q: {item.q}</p>
                <p className="text-xs text-slate-200 whitespace-pre-line leading-relaxed">{item.a}</p>
                {item.matchedStudents && item.matchedStudents.length > 0 && (
                  <div className="mt-2 bg-white/10 rounded-xl border border-white/10 overflow-hidden">
                    <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-orange-300 border-b border-white/10">
                      Ask Your Ledger • Matched Records ({item.matchedStudents.length})
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-[11px]">
                        <thead className="text-slate-400 border-b border-white/10">
                          <tr>
                            <th className="py-1.5 px-3">Student</th>
                            <th className="py-1.5 px-3">Course</th>
                            <th className="py-1.5 px-3">Paid</th>
                            <th className="py-1.5 px-3">Pending</th>
                            <th className="py-1.5 px-3">Overdue</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5 text-slate-200">
                          {item.matchedStudents.map((ms: any) => (
                            <tr key={ms.studentId}>
                              <td className="py-1.5 px-3 font-semibold">{ms.name} ({ms.rollNumber})</td>
                              <td className="py-1.5 px-3">{ms.courseCode}</td>
                              <td className="py-1.5 px-3 text-emerald-300">₹{ms.totalPaid.toLocaleString('en-IN')}</td>
                              <td className="py-1.5 px-3 font-bold">₹{ms.balanceRemaining.toLocaleString('en-IN')}</td>
                              <td className="py-1.5 px-3 text-rose-300">₹{ms.overdueAmount.toLocaleString('en-IN')}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
        <Pagination
          currentPage={safeEmiPage}
          totalPages={emiTotalPages}
          totalItems={emiRequests.length}
          limit={emiLimit}
          onPageChange={setEmiPage}
        />
      </div>

      {/* 30/60/90-Day Cashflow Forecast + AI Anomaly & Duplicate Guard */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-[#181512] flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-orange-500" />
                <span>30 / 60 / 90-Day Cashflow Forecast</span>
              </h3>
              <p className="text-xs text-[#6E655D]">
                Expected risk-weighted recovery vs gross scheduled installments
              </p>
            </div>
            <div className="text-right text-[11px] font-bold text-orange-700 bg-[#FFF4EB] border border-orange-200 px-3 py-1 rounded-full">
              90d: ₹{summary.forecast90Day.toLocaleString('en-IN')}
            </div>
          </div>

          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={cashflowSeries}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="horizon" axisLine={false} tickLine={false} fontSize={11} />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  fontSize={11}
                  tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`}
                />
                <Tooltip
                  formatter={(v: any) => `₹${Number(v).toLocaleString('en-IN')}`}
                  contentStyle={{ borderRadius: '12px', fontSize: '12px' }}
                />
                <Bar dataKey="expectedRecovery" name="AI Expected Recovery" fill="#F97316" radius={[8, 8, 0, 0]} />
                <Bar dataKey="grossScheduled" name="Gross Scheduled Due" fill="#A78BFA" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* AI Anomaly & Duplicate Guard */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-rose-600" />
                <span>AI Anomaly &amp; Duplicate Guard</span>
              </h3>
              <p className="text-xs text-slate-500">
                Scans duplicate UTR references, rapid double charges, &amp; excessive waivers
              </p>
            </div>
            <span
              className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase ${
                anomalies.length === 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
              }`}
            >
              {anomalies.length === 0 ? 'Ledger Clean' : `${anomalies.length} Alert(s)`}
            </span>
          </div>

          {anomalies.length === 0 ? (
            <div className="p-6 rounded-2xl bg-emerald-50/70 border border-emerald-200 text-center space-y-1.5">
              <ShieldCheck className="w-8 h-8 text-emerald-600 mx-auto" />
              <p className="text-xs font-bold text-emerald-900">Zero Duplicate UTRs or Payment Mismatches</p>
              <p className="text-[11px] text-emerald-700">
                All recorded transactions, concession ratios, and ledger balances passed automated AI audit checks.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-52 overflow-y-auto">
              {anomalies.map((an: any) => (
                <div
                  key={an.id}
                  className={`p-3 rounded-xl border text-xs ${
                    an.severity === 'HIGH' ? 'bg-rose-50 border-rose-200' : 'bg-amber-50 border-amber-200'
                  }`}
                >
                  <div className="flex items-center justify-between font-bold text-slate-900">
                    <span>{an.title}</span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 bg-white rounded border border-slate-200">
                      {an.rollNumber}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-700 mt-0.5">{an.detail}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* AI Scholarship Recommender & Automated Late-Fine Engine */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* AI Scholarship Recommender */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Award className="w-4 h-4 text-[#6D28D9]" />
              <span>AI Scholarship &amp; Concession Recommender</span>
            </h3>
            <p className="text-xs text-[#6E655D]">
              Students with zero overdue track &amp; strong payment discipline eligible for early-settlement concession
            </p>
          </div>

          {scholarshipRecommendations.length === 0 ? (
            <p className="text-xs text-[#6E655D] py-6 text-center bg-[#FAF6EF] rounded-2xl border border-[#EAE1D3]">
              No additional AI scholarship recommendations right now.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-60 overflow-y-auto">
              {scholarshipRecommendations.map((rec: any) => (
                <div
                  key={rec.studentId}
                  className="p-3.5 rounded-2xl border border-[#DDD6FE] bg-[#EDE9FE]/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-xs font-bold text-[#181512]">
                      {rec.name} <span className="font-mono text-orange-600">({rec.rollNumber} · {rec.courseCode})</span>
                    </p>
                    <p className="text-[11px] text-[#575049] mt-0.5">{rec.aiRationale}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      concessionMutation.mutate({
                        studentId: rec.studentId,
                        amount: rec.suggestedAmount,
                        note: rec.suggestedNote,
                      })
                    }
                    disabled={concessionMutation.isPending}
                    className="ff-btn-primary shrink-0 px-3.5 py-1.5 text-[11px] cursor-pointer"
                  >
                    Approve ₹{rec.suggestedAmount.toLocaleString('en-IN')}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Automated Late-Fine Rule Engine */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-600" />
              <span>Automated Late-Fine Rule Engine</span>
            </h3>
            <p className="text-xs text-slate-500">
              Auto-calculate daily overdue penalties across all past-due installments with maximum cap protection
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Per-Day Late Fine (₹)</label>
              <input
                type="number"
                min={10}
                max={500}
                value={perDayFine}
                onChange={(e) => setPerDayFine(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Maximum Fine Cap (₹)</label>
              <input
                type="number"
                min={100}
                max={10000}
                value={fineCap}
                onChange={(e) => setFineCap(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => applyLateFineMutation.mutate()}
            disabled={applyLateFineMutation.isPending}
            className="w-full py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold shadow-xs cursor-pointer disabled:opacity-50"
          >
            {applyLateFineMutation.isPending
              ? 'Recalculating Overdue Installments...'
              : 'Run Automated Late-Fine Engine Now'}
          </button>
          <p className="text-[11px] text-slate-500">
            Principal can waive individual late fines anytime from the Student Detail Ledger.
          </p>
        </div>
      </div>

      {/* Smart EMI Split Approval Queue */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Split className="w-4 h-4 text-slate-900" />
              <span>AI Smart EMI &amp; Fee Extension Approvals</span>
            </h3>
            <p className="text-xs text-slate-500">
              AI computes Student Trust Score &amp; recommends split schedule; 1 click updates installments
            </p>
          </div>
        </div>

        {emiLoading ? (
          <p className="text-xs text-slate-400 py-4">Loading EMI requests...</p>
        ) : emiRequests.length === 0 ? (
          <p className="text-xs text-slate-500 py-6 text-center bg-slate-50 rounded-xl border border-slate-100">
            No custom EMI split requests submitted yet. Students can request flexible installments from their Installment Plan tab.
          </p>
        ) : (
          <div className="space-y-3">
            {paginatedEmiRequests.map((req: any) => (
              <div
                key={req.id}
                className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-2 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-black text-slate-900">{req.requestNumber}</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-900 text-white">
                      AI Trust Score: {req.aiTrustScore}/100
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        req.status === 'APPROVED'
                          ? 'bg-emerald-100 text-emerald-900'
                          : req.status === 'REJECTED'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-amber-100 text-amber-900'
                      }`}
                    >
                      {req.status}
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-slate-900">
                    {req.student?.firstName} {req.student?.lastName} ({req.student?.rollNumber} · {req.student?.course?.code})
                  </h4>
                  <p className="text-xs text-slate-600">
                    <strong>Reason:</strong> "{req.reason}" • Requested Split: <strong>{req.requestedParts} Parts</strong>
                  </p>
                  <div className="bg-white border border-slate-200 rounded-xl p-3 text-xs text-slate-700">
                    <span className="text-[10px] font-bold uppercase text-emerald-700 block mb-0.5">
                      AI Underwriting Recommendation:
                    </span>
                    {req.aiRecommendation}
                  </div>
                </div>

                {req.status === 'PENDING' && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => emiReviewMutation.mutate({ id: req.id, status: 'APPROVED' })}
                      disabled={emiReviewMutation.isPending}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold cursor-pointer"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Approve &amp; Split</span>
                    </button>
                    <button
                      onClick={() => emiReviewMutation.mutate({ id: req.id, status: 'REJECTED' })}
                      disabled={emiReviewMutation.isPending}
                      className="inline-flex items-center gap-1.5 px-3 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Reject</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
        <Pagination
          currentPage={safeEmiPage}
          totalPages={emiTotalPages}
          totalItems={emiRequests.length}
          limit={emiLimit}
          onPageChange={setEmiPage}
        />
      </div>

      {/* AI Defaulter Risk Radar Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">AI Defaulter Risk Radar &amp; Scholarship Waivers</h3>
            <p className="text-xs text-slate-500">Students sorted by AI Risk Score with 1-click fee concession control</p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(['ALL', 'HIGH', 'MEDIUM', 'LOW'] as const).map((lvl) => (
              <button
                key={lvl}
                onClick={() => {
                  setRiskFilter(lvl);
                  setRiskPage(1);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  riskFilter === lvl ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>

        {riskLoading ? (
          <div className="p-10 text-center text-xs text-slate-400">Analyzing ledger risk scores...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-3 px-4 font-bold">Student</th>
                  <th className="py-3 px-4 font-bold">Pending / Overdue</th>
                  <th className="py-3 px-4 font-bold">AI Risk Score</th>
                  <th className="py-3 px-4 font-bold">AI Diagnosis &amp; Action</th>
                  <th className="py-3 px-4 font-bold text-right">Concession</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedStudents.map((st: any) => (
                  <tr key={st.studentId} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">{st.name}</div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        {st.rollNumber} · {st.courseCode}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">₹{st.balanceRemaining.toLocaleString('en-IN')}</div>
                      {st.overdueAmount > 0 && (
                        <div className="text-[11px] font-semibold text-rose-600">
                          ₹{st.overdueAmount.toLocaleString('en-IN')} overdue
                        </div>
                      )}
                      {st.scholarshipAmount > 0 && (
                        <div className="text-[10px] font-bold text-emerald-700">
                          Scholarship: -₹{st.scholarshipAmount.toLocaleString('en-IN')}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                            st.riskLevel === 'HIGH'
                              ? 'bg-rose-100 text-rose-800'
                              : st.riskLevel === 'MEDIUM'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {st.riskLevel} ({st.riskScore})
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-600 max-w-xs">
                      <p className="font-medium text-slate-800">{st.reasons.join(' · ')}</p>
                      <p className="text-[11px] text-slate-500">{st.recommendation}</p>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {st.balanceRemaining > 0 ? (
                        <button
                          onClick={() => {
                            setConcessionStudent(st);
                            setConcessionAmount('5000');
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-900 hover:text-white text-slate-800 font-bold text-[11px] transition-colors cursor-pointer"
                        >
                          <BadgePercent className="w-3.5 h-3.5" />
                          <span>Grant Waiver</span>
                        </button>
                      ) : (
                        <span className="text-[11px] font-bold text-emerald-600">Cleared</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination
              currentPage={safeRiskPage}
              totalPages={riskTotalPages}
              totalItems={students.length}
              limit={riskLimit}
              onPageChange={setRiskPage}
            />
          </div>
        )}
      </div>

      {/* Scholarship / Concession Modal */}
      {concessionStudent && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setConcessionStudent(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900">Apply Scholarship / Fee Waiver</h3>
              <button onClick={() => setConcessionStudent(null)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Student: <strong>{concessionStudent.name}</strong> ({concessionStudent.rollNumber}) • Current Balance:{' '}
              <strong>₹{concessionStudent.balanceRemaining.toLocaleString('en-IN')}</strong>
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                concessionMutation.mutate({
                  studentId: concessionStudent.studentId,
                  amount: Number(concessionAmount),
                  note: concessionNote,
                });
              }}
              className="space-y-3"
            >
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Waiver Amount (INR) *</label>
                <input
                  type="number"
                  required
                  min={100}
                  max={concessionStudent.balanceRemaining}
                  value={concessionAmount}
                  onChange={(e) => setConcessionAmount(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Scholarship / Concession Note *</label>
                <input
                  type="text"
                  required
                  value={concessionNote}
                  onChange={(e) => setConcessionNote(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                />
              </div>
              <button
                type="submit"
                disabled={concessionMutation.isPending}
                className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                {concessionMutation.isPending ? 'Applying...' : 'Apply Concession & Recalculate Ledger'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
