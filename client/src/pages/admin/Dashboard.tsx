import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { StatCard } from '../../components/StatCard';
import { StatusBadge } from '../../components/Badge';
import { RecordPaymentModal } from '../../components/RecordPaymentModal';
import { ReceiptModal } from '../../components/ReceiptModal';
import {
  Users,
  CreditCard,
  Clock,
  AlertTriangle,
  PlusCircle,
  FileText,
  Calendar,
  CheckCircle2,
  HelpCircle,
  Mail,
  Sparkles,
  BrainCircuit,
  TrendingUp,
  ArrowRight,
  Send,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';

export const AdminDashboard: React.FC = () => {
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [selectedReceipt, setSelectedReceipt] = useState<any | null>(null);
  const [cfoQuery, setCfoQuery] = useState('');
  const [cfoAnswer, setCfoAnswer] = useState<string | null>(null);
  const [cfoLoading, setCfoLoading] = useState(false);

  const { data: stats, isLoading, refetch } = useQuery({
    queryKey: ['adminDashboardStats'],
    queryFn: () => api.getStats(),
  });

  const { data: riskData } = useQuery({
    queryKey: ['financeRiskInsights'],
    queryFn: () => api.getFinanceRiskInsights(),
  });

  const handleQuickCfo = async (q: string) => {
    if (!q.trim()) return;
    setCfoLoading(true);
    try {
      const res = await api.askCfoCopilot(q.trim());
      setCfoAnswer(res.answer);
    } catch {}
    setCfoLoading(false);
  };

  // Orange Primary + Pastel Purple, Blue, Yellow & Green secondary chart palette
  const COLORS = ['#F97316', '#A78BFA', '#60A5FA', '#4ADE80', '#FBBF24'];

  if (isLoading) {
    return (
      <div className="p-8 space-y-6 animate-pulse">
        <div className="h-8 bg-slate-200 rounded w-1/4" />
        <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-slate-200 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="p-8 space-y-8 max-w-7xl mx-auto">
      {/* Top Banner & Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-slate-900 tracking-tight">Finance & Fee Analytics</h2>
          <p className="text-xs text-slate-500 font-medium mt-0.5">
            Real-time fee collections, pending receivables, and student payment ledger
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            to="/admin/enquiries"
            className="ff-btn-secondary inline-flex items-center gap-2 px-4 py-2 text-xs shadow-xs"
          >
            <Mail className="w-4 h-4 text-[#575049]" />
            <span>Student Enquiry (Helpdesk)</span>
            <span className="text-[9px] font-bold px-2 py-0.5 bg-[#DCFCE7] text-[#15803D] rounded-full">
              Tickets
            </span>
          </Link>

          <button
            onClick={() => setIsPaymentModalOpen(true)}
            className="ff-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-xs cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Record Payment</span>
          </button>
        </div>
      </div>

      {/* 4 Key Metric Cards (Pastel Purple, Green, Blue, Yellow accents) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <StatCard
          title="Total Students"
          value={stats?.totalStudents || 0}
          subtitle="Enrolled active learners"
          icon={Users}
          iconBgColor="bg-[#EDE9FE]"
          iconColor="text-[#6D28D9]"
          trend={{ value: '+12%', isPositive: true, label: 'this semester' }}
        />

        <StatCard
          title="Total Fees Collected"
          value={`₹${(stats?.totalCollected || 0).toLocaleString('en-IN')}`}
          subtitle="Realized revenue"
          icon={CreditCard}
          iconBgColor="bg-[#DCFCE7]"
          iconColor="text-[#15803D]"
          trend={{ value: 'Realized', isPositive: true, label: 'deposited' }}
        />

        <StatCard
          title="Pending Fees"
          value={`₹${(stats?.totalPending || 0).toLocaleString('en-IN')}`}
          subtitle="Expected balance dues"
          icon={Clock}
          iconBgColor="bg-[#E0F2FE]"
          iconColor="text-[#0369A1]"
          trend={{ value: 'Scheduled', isPositive: true, label: 'installments' }}
        />

        <StatCard
          title="Overdue Dues"
          value={`₹${(stats?.totalOverdue || 0).toLocaleString('en-IN')}`}
          subtitle={`${stats?.overdueInstallmentsCount || 0} overdue installments`}
          icon={AlertTriangle}
          iconBgColor="bg-[#FEF3C7]"
          iconColor="text-[#B45309]"
          trend={{ value: 'Urgent', isPositive: false, label: 'past due dates' }}
        />
      </div>

      {/* AI Finance CFO Copilot & Risk Radar Strip */}
      <div className="bg-[#121110] text-white rounded-3xl p-5 sm:p-6 shadow-elevated border border-white/10 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-orange-500/20 border border-orange-500/30 flex items-center justify-center shrink-0">
              <BrainCircuit className="w-5 h-5 text-orange-400" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-black tracking-tight">AI Finance CFO &amp; Defaulter Predictor</h3>
                <span className="px-2.5 py-0.5 rounded-full bg-[#DCFCE7]/15 text-[#86EFAC] text-[10px] font-bold">
                  30-Day Forecast: ₹{(riskData?.summary?.forecast30Day || 0).toLocaleString('en-IN')}
                </span>
                {(riskData?.summary?.highRiskCount || 0) > 0 && (
                  <span className="px-2.5 py-0.5 rounded-full bg-orange-500/20 text-orange-300 text-[10px] font-bold">
                    {riskData.summary.highRiskCount} High-Risk
                  </span>
                )}
              </div>
              <p className="text-xs text-white/60 mt-0.5">
                Ask any fee analytics question directly on live ledger data, or inspect AI risk scores &amp; Smart EMI splits
              </p>
            </div>
          </div>

          <Link
            to="/admin/ai-finance"
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#FFFDF9] text-[#181512] hover:bg-[#F3ECE1] rounded-full text-xs font-bold shrink-0 self-start lg:self-auto transition-colors"
          >
            <TrendingUp className="w-3.5 h-3.5 text-orange-500" />
            <span>Open AI Risk Radar</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleQuickCfo(cfoQuery);
          }}
          className="flex flex-col sm:flex-row gap-2"
        >
          <input
            type="text"
            value={cfoQuery}
            onChange={(e) => setCfoQuery(e.target.value)}
            placeholder="Ask AI CFO e.g. 'Which course has the highest overdue fees?'"
            className="flex-1 px-4 py-2.5 rounded-full bg-white/10 border border-white/15 text-xs text-white placeholder-white/45 focus:outline-none focus:ring-2 focus:ring-orange-400"
          />
          <button
            type="submit"
            disabled={cfoLoading || !cfoQuery.trim()}
            className="ff-btn-primary px-5 py-2.5 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{cfoLoading ? 'Analyzing...' : 'Ask AI CFO'}</span>
          </button>
        </form>

        {cfoAnswer && (
          <div className="bg-white/10 border border-white/15 rounded-2xl p-4 text-xs text-slate-100 leading-relaxed whitespace-pre-line">
            {cfoAnswer}
          </div>
        )}
      </div>

      {/* Analytics Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Monthly Collection Trend */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Fee Collection Trend</h3>
              <p className="text-xs text-slate-500">Monthly payment volumes received</p>
            </div>
            <span className="text-xs font-semibold px-2 py-0.5 bg-slate-100 text-slate-800 rounded-md">
              INR (₹)
            </span>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats?.collectionTrend || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748b' }} />
                <YAxis
                  tick={{ fontSize: 12, fill: '#64748b' }}
                  tickFormatter={(val) => `₹${val / 1000}k`}
                />
                <Tooltip
                  formatter={(val: any) => [`₹${Number(val).toLocaleString('en-IN')}`, 'Collected']}
                  contentStyle={{
                    backgroundColor: '#121110',
                    borderRadius: '14px',
                    color: '#fff',
                    border: 'none',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="collected" fill="#F97316" radius={[10, 10, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Payment Methods Distribution */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="mb-4">
            <h3 className="text-sm font-bold text-slate-900">Payment Modes</h3>
            <p className="text-xs text-slate-500">UPI, Bank NEFT, Cash & Gateway</p>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={stats?.paymentMethods || []}
                  dataKey="amount"
                  nameKey="method"
                  cx="50%"
                  cy="50%"
                  outerRadius={75}
                  innerRadius={45}
                  paddingAngle={4}
                >
                  {(stats?.paymentMethods || []).map((entry: any, index: number) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(val: any) => [`₹${Number(val).toLocaleString('en-IN')}`, 'Amount']}
                />
                <Legend
                  wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }}
                  formatter={(val) => <span className="text-slate-600 font-medium">{val}</span>}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Course-wise Breakdown & Recent Payments */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Course Fee Breakdown */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5">
          <h3 className="text-sm font-bold text-slate-900 mb-1">Course Distribution</h3>
          <p className="text-xs text-slate-500 mb-4">Total enrolled vs revenue collected</p>

          <div className="space-y-3">
            {(stats?.courseBreakdown || []).map((c: any) => (
              <div
                key={c.id}
                className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between"
              >
                <div>
                  <span className="font-bold text-xs text-slate-900 bg-white border border-slate-200 px-1.5 py-0.5 rounded mr-1.5">
                    {c.code}
                  </span>
                  <p className="text-xs font-semibold text-slate-800 mt-1 line-clamp-1">{c.name}</p>
                  <p className="text-[11px] text-slate-500">{c.studentsCount} Enrolled</p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-bold text-slate-900">
                    ₹{c.collected.toLocaleString('en-IN')}
                  </p>
                  <span className="text-[10px] text-emerald-700 font-semibold">Collected</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Payments Feed */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Recent Fee Payments</h3>
              <p className="text-xs text-slate-500">Live collection feed with receipts</p>
            </div>
            <span className="text-xs font-semibold text-slate-600">Latest Collections</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="text-slate-500 uppercase bg-slate-50 font-semibold border-y border-slate-200">
                <tr>
                  <th className="py-2.5 px-3">Student</th>
                  <th className="py-2.5 px-3">Course</th>
                  <th className="py-2.5 px-3">Amount</th>
                  <th className="py-2.5 px-3">Mode</th>
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3 text-right">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(stats?.recentPayments || []).map((p: any) => (
                  <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-3">
                      <p className="font-bold text-slate-900">
                        {p.student?.firstName} {p.student?.lastName}
                      </p>
                      <p className="text-[11px] text-slate-500 font-mono">{p.student?.rollNumber}</p>
                    </td>
                    <td className="py-3 px-3">
                      <span className="font-semibold text-slate-700">{p.student?.course?.code}</span>
                    </td>
                    <td className="py-3 px-3">
                      <span className="font-bold text-slate-900">
                        ₹{p.amount.toLocaleString('en-IN')}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 font-semibold text-[10px]">
                        {p.paymentMethod}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-slate-500 font-mono">
                      {new Date(p.paymentDate).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                      })}
                    </td>
                    <td className="py-3 px-3 text-right">
                      {p.receipt ? (
                        <button
                          onClick={() => {
                            api.getReceiptById(p.receipt.id).then(setSelectedReceipt);
                          }}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-900 hover:text-black bg-slate-100 hover:bg-slate-200 px-2 py-1 rounded-lg transition-colors"
                        >
                          <FileText className="w-3 h-3" />
                          <span>{p.receipt.receiptNumber}</span>
                        </button>
                      ) : (
                        <span className="text-slate-400">N/A</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Record Payment Modal */}
      <RecordPaymentModal
        isOpen={isPaymentModalOpen}
        onClose={() => setIsPaymentModalOpen(false)}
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
