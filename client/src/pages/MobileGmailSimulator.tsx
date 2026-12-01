import React, { useState } from 'react';
import { Send, ArrowLeft, Paperclip, MoreVertical, CheckCircle2, AlertCircle, Mail } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export const MobileGmailSimulator: React.FC = () => {
  const navigate = useNavigate();
  const [fromEmail, setFromEmail] = useState('aarav.sharma@campuspay.edu');
  const [subject, setSubject] = useState('Need my semester fee receipt');
  const [message, setMessage] = useState('Sir maine fee pay kar di hai, please mera fee receipt email kardo.');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ type: 'success' | 'error'; text: string; ticketNumber?: string } | null>(null);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fromEmail.trim() || !message.trim()) {
      setResult({ type: 'error', text: 'Please enter From email and message.' });
      return;
    }

    setLoading(true);
    setResult(null);

    try {
      const res = await fetch('/api/enquiries/sendgrid-inbound', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: fromEmail.trim(),
          to: 'gepic3287@gmail.com',
          subject: subject.trim() || 'Student Fee Inquiry',
          text: message.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to dispatch email.');

      setResult({
        type: 'success',
        text: `Email dispatched successfully! Ticket #${data.ticketNumber || 'CREATED'} generated in Principal Desk.`,
        ticketNumber: data.ticketNumber,
      });
      setMessage('');
    } catch (err: any) {
      setResult({ type: 'error', text: err.message || 'Error sending email.' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col items-center justify-center p-3 sm:p-6 font-sans">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-300 overflow-hidden flex flex-col min-h-[640px]">
        {/* Mobile Status Bar Simulation */}
        <div className="bg-slate-900 text-white px-6 py-2 flex items-center justify-between text-[11px] font-mono">
          <span>9:41 AM</span>
          <div className="flex items-center gap-1.5">
            <span>5G</span>
            <span>100%</span>
          </div>
        </div>

        {/* Gmail App Bar */}
        <div className="bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/admin/enquiries')}
              className="p-1 hover:bg-slate-100 rounded-full text-slate-700"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h1 className="text-base font-bold text-slate-800">Compose</h1>
          </div>

          <div className="flex items-center gap-3 text-slate-600">
            <Paperclip className="w-4 h-4 cursor-pointer" />
            <button
              type="button"
              onClick={handleSend}
              disabled={loading}
              className="p-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-full shadow transition-all"
              title="Send Email"
            >
              <Send className="w-4 h-4" />
            </button>
            <MoreVertical className="w-4 h-4" />
          </div>
        </div>

        {/* Result Banner */}
        {result && (
          <div
            className={`p-4 text-xs font-semibold flex items-start gap-2.5 border-b ${
              result.type === 'success'
                ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                : 'bg-rose-50 text-rose-900 border-rose-200'
            }`}
          >
            {result.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            )}
            <div className="flex-1">
              <p>{result.text}</p>
              {result.type === 'success' && (
                <button
                  onClick={() => navigate('/admin/enquiries')}
                  className="mt-2 inline-flex items-center gap-1.5 font-bold text-blue-700 underline text-xs"
                >
                  Go to Principal Enquiries Desk →
                </button>
              )}
            </div>
          </div>
        )}

        {/* Form Body */}
        <form onSubmit={handleSend} className="flex-1 flex flex-col p-4 space-y-3">
          {/* From */}
          <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
            <span className="text-xs text-slate-400 w-12 font-medium">From:</span>
            <input
              type="text"
              required
              value={fromEmail}
              onChange={(e) => setFromEmail(e.target.value)}
              placeholder="student@gmail.com"
              className="flex-1 text-xs text-slate-800 font-semibold focus:outline-none bg-transparent"
            />
          </div>

          {/* Quick presets for From */}
          <div className="flex flex-wrap gap-1 pb-1">
            <span className="text-[10px] text-slate-400">Presets:</span>
            <button
              type="button"
              onClick={() => setFromEmail('aarav.sharma@campuspay.edu')}
              className="text-[10px] bg-slate-100 hover:bg-slate-200 text-slate-700 px-2 py-0.5 rounded"
            >
              Aarav
            </button>
            <button
              type="button"
              onClick={() => setFromEmail('rudrahalpati20@gmail.com')}
              className="text-[10px] bg-slate-100 hover:bg-slate-200 text-slate-700 px-2 py-0.5 rounded"
            >
              Rudra
            </button>
            <button
              type="button"
              onClick={() => setFromEmail('abhibhaioffic88@gmail.com')}
              className="text-[10px] bg-slate-100 hover:bg-slate-200 text-slate-700 px-2 py-0.5 rounded"
            >
              Alok
            </button>
          </div>

          {/* To */}
          <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
            <span className="text-xs text-slate-400 w-12 font-medium">To:</span>
            <span className="text-xs font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
              gepic3287@gmail.com
            </span>
          </div>

          {/* Subject */}
          <div className="border-b border-slate-200 pb-2">
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Subject"
              className="w-full text-xs text-slate-800 font-medium focus:outline-none bg-transparent placeholder-slate-400"
            />
          </div>

          {/* Message Area */}
          <div className="flex-1 flex flex-col pt-2">
            <textarea
              required
              rows={10}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Compose email (e.g. Sir maine fee pay kardi hai, mera receipt bhej do)..."
              className="w-full flex-1 text-xs text-slate-800 focus:outline-none resize-none leading-relaxed placeholder-slate-400"
            />
          </div>

          {/* Send Button at bottom */}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow flex items-center justify-center gap-2 transition-all mt-auto"
          >
            {loading ? (
              <span>Dispatching via SendGrid...</span>
            ) : (
              <>
                <Send className="w-4 h-4" />
                <span>Send Email (SendGrid Inbound)</span>
              </>
            )}
          </button>
        </form>
      </div>

      <p className="text-[11px] text-slate-400 mt-4 text-center max-w-sm">
        📱 Mobile Gmail Interface: Simulates a student sending an email from their phone. Submits directly into SendGrid Inbound Parse.
      </p>
    </div>
  );
};

export default MobileGmailSimulator;
