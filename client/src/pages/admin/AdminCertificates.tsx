import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { Award, CheckCircle2, XCircle, Clock, ShieldCheck } from 'lucide-react';

export const AdminCertificates: React.FC = () => {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('ALL');
  const [toast, setToast] = useState<string | null>(null);

  const { data: certs = [], isLoading } = useQuery({
    queryKey: ['adminCertificates'],
    queryFn: () => api.getCertificates(),
  });

  const reviewMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'APPROVED' | 'REJECTED' }) =>
      api.reviewCertificate(id, { status }),
    onSuccess: (res) => {
      setToast(`Certificate ${res.certificateNo} marked ${res.status}!`);
      queryClient.invalidateQueries({ queryKey: ['adminCertificates'] });
      setTimeout(() => setToast(null), 4000);
    },
  });

  const filtered = certs.filter((c: any) => (filter === 'ALL' ? true : c.status === filter));

  return (
    <div className="p-4 sm:p-8 space-y-6 max-w-7xl mx-auto">
      <div>
        <h2 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
          <Award className="w-6 h-6 text-slate-900" />
          <span>Certificates &amp; No-Dues Approval Desk</span>
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          Verify live student fee balance and approve QR-verified Bonafide, No-Dues &amp; Fee Structure certificates
        </p>
      </div>

      {toast && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center gap-2 font-medium">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>{toast}</span>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {(['ALL', 'PENDING', 'APPROVED', 'REJECTED'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setFilter(tab)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
              filter === tab ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {isLoading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-400">
            Loading certificate requests...
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">
            No certificate requests found.
          </div>
        ) : (
          filtered.map((c: any) => (
            <div
              key={c.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-black text-slate-900">{c.certificateNo}</span>
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 text-[10px] font-bold">
                    {c.type.replace('_', ' ')}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase inline-flex items-center gap-1 ${
                      c.status === 'APPROVED'
                        ? 'bg-emerald-100 text-emerald-900'
                        : c.status === 'REJECTED'
                        ? 'bg-rose-100 text-rose-800'
                        : 'bg-amber-100 text-amber-900'
                    }`}
                  >
                    {c.status === 'APPROVED' ? <CheckCircle2 className="w-3 h-3" /> : c.status === 'REJECTED' ? <XCircle className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                    {c.status}
                  </span>
                </div>

                <h3 className="text-sm font-bold text-slate-900">
                  {c.student?.firstName} {c.student?.lastName}{' '}
                  <span className="text-xs font-normal text-slate-500">
                    ({c.student?.rollNumber} • {c.student?.course?.code})
                  </span>
                </h3>
                <p className="text-xs text-slate-600">Purpose: {c.purpose}</p>
              </div>

              <div className="flex flex-wrap items-center gap-4 border-t lg:border-t-0 pt-3 lg:pt-0 border-slate-100">
                <div className="text-xs bg-slate-50 px-3 py-2 rounded-xl border border-slate-200">
                  <span className="text-slate-500 block text-[10px] font-bold uppercase">Live Fee Balance</span>
                  <span className={`font-black ${c.ledger?.balanceRemaining > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
                    {c.ledger?.balanceRemaining > 0
                      ? `₹${c.ledger.balanceRemaining.toLocaleString('en-IN')} Pending`
                      : '₹0 (All Clear)'}
                  </span>
                </div>

                {c.status === 'PENDING' ? (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => reviewMutation.mutate({ id: c.id, status: 'APPROVED' })}
                      disabled={reviewMutation.isPending}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold cursor-pointer"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Approve &amp; Issue</span>
                    </button>
                    <button
                      onClick={() => reviewMutation.mutate({ id: c.id, status: 'REJECTED' })}
                      disabled={reviewMutation.isPending}
                      className="inline-flex items-center gap-1.5 px-3 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Reject</span>
                    </button>
                  </div>
                ) : (
                  <a
                    href={`/verify/cert/${c.certificateNo}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-bold text-slate-700 underline hover:text-slate-900"
                  >
                    Verify QR Record →
                  </a>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
