import React, { useState } from 'react';
import {
  Sparkles,
  Send,
  Bot,
  User,
  CheckCircle2,
  AlertCircle,
  Clock,
  Ticket,
  Mail,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { api } from '../lib/api';

interface AIAssistantWidgetProps {
  student: any;
}

export const AIAssistantWidget: React.FC<AIAssistantWidgetProps> = ({ student }) => {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [conversations, setConversations] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);

  const sampleQueries = [
    'Mera total fee aur pending balance kitna hai?',
    'Sem 1 ki receipt kahan se download karoon?',
    'Payment submit karne ki last date kab hai?',
    'Payment cut gaya par fee ledger me update nahi hua',
  ];

  const handleAsk = async (questionText?: string) => {
    const textToSend = questionText || query;
    if (!textToSend.trim()) return;

    setError(null);
    setLoading(true);

    try {
      const res = await api.askAI(textToSend.trim());
      setConversations((prev) => [
        {
          id: Date.now(),
          studentQuery: textToSend.trim(),
          polishedQuery: res.polishedQuery,
          autoReply: res.autoReply,
          ticketNumber: res.ticket?.ticketNumber,
          category: res.category,
          status: res.status,
          createdAt: new Date(),
        },
        ...prev,
      ]);
      setQuery('');
    } catch (err: any) {
      setError(err.message || 'AI Assistant could not process this request right now.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
      {/* Header */}
      <div className="p-5 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center shadow-sm">
            <Bot className="w-5 h-5 text-emerald-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-sm text-slate-900 tracking-tight">AI Fee Assistant & Support Desk</h3>
              <span className="text-[10px] bg-slate-200 text-slate-800 px-2 py-0.2 rounded font-semibold">
                Auto-Polisher & Email Sync
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Ask any fee question in Hindi or English. AI will polish your query and provide instant verified answers.
            </p>
          </div>
        </div>
      </div>

      <div className="p-6 space-y-6">
        {/* Quick Sample Questions */}
        <div>
          <span className="text-xs font-semibold text-slate-500 block mb-2">Common Quick Questions:</span>
          <div className="flex flex-wrap gap-2">
            {sampleQueries.map((sq, i) => (
              <button
                key={i}
                type="button"
                onClick={() => handleAsk(sq)}
                disabled={loading}
                className="px-3 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg text-xs text-slate-700 transition-colors text-left font-medium"
              >
                {sq}
              </button>
            ))}
          </div>
        </div>

        {/* Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAsk();
          }}
          className="space-y-3"
        >
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="relative">
            <textarea
              rows={2}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Type your fee question or report an issue here (e.g. mera kitna fee bacha hai?)..."
              className="w-full p-3.5 pr-28 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-slate-900 text-slate-900 resize-none"
            />
            <button
              type="submit"
              disabled={loading || !query.trim()}
              className="absolute right-2.5 bottom-3.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white rounded-lg text-xs font-bold transition-all shadow-sm flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              <span>{loading ? 'Analyzing...' : 'Ask AI'}</span>
            </button>
          </div>
        </form>

        {/* Response Feed */}
        <div className="space-y-4">
          {conversations.length === 0 ? (
            <div className="p-6 bg-slate-50/60 rounded-xl border border-dashed border-slate-200 text-center text-xs text-slate-500">
              <Bot className="w-8 h-8 text-slate-400 mx-auto mb-2" />
              <p className="font-semibold text-slate-700">No questions asked yet in this session.</p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Try asking one of the quick questions above or enter your own query.
              </p>
            </div>
          ) : (
            conversations.map((c) => (
              <div
                key={c.id}
                className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-xs animate-in fade-in-50 duration-200"
              >
                {/* Student Query */}
                <div className="flex items-start gap-2.5">
                  <div className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center text-slate-700 font-bold text-[10px] shrink-0 mt-0.5">
                    <User className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <span className="text-[11px] font-semibold text-slate-500">You asked:</span>
                    <p className="text-xs font-semibold text-slate-900 mt-0.5">"{c.studentQuery}"</p>
                  </div>
                </div>

                {/* AI Polished Query Badge */}
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs text-slate-700">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-900 mb-1">
                    <Sparkles className="w-3.5 h-3.5 text-slate-900" />
                    <span>AI Formatted & Polished Query:</span>
                  </div>
                  <p className="text-[11px] text-slate-600 font-medium italic">"{c.polishedQuery}"</p>
                </div>

                {/* AI Verified Auto-Reply */}
                <div className="bg-slate-900 text-slate-100 rounded-xl p-4 text-xs space-y-2">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                    <span className="flex items-center gap-1.5 font-bold text-emerald-400 text-[11px]">
                      <Bot className="w-4 h-4" />
                      <span>Verified Ledger Answer</span>
                    </span>
                    <span className="font-mono text-[10px] text-slate-400 bg-slate-800 px-2 py-0.5 rounded">
                      Ticket #{c.ticketNumber}
                    </span>
                  </div>

                  <p className="leading-relaxed whitespace-pre-line text-slate-200 text-xs">
                    {c.autoReply}
                  </p>
                </div>

                {/* Ticket & SendGrid Email Notice */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between text-[11px] text-slate-500 pt-1 border-t border-slate-100 gap-2">
                  <span className="flex items-center gap-1 text-emerald-700 font-medium">
                    <Mail className="w-3.5 h-3.5" />
                    <span>Auto-reply dispatched via SendGrid to your email & accounts admin</span>
                  </span>
                  <span className="text-slate-400 font-mono">
                    {new Date(c.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
