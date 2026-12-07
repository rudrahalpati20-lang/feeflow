import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { Megaphone, Pin, PlusCircle, Trash2, CheckCircle2, AlertCircle, Send, Mail } from 'lucide-react';

export const CampusNotices: React.FC = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isAdminOrStaff = user?.role === 'PRINCIPAL' || user?.role === 'ADMIN' || user?.role === 'STAFF';

  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [isComposerOpen, setIsComposerOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState('GENERAL');
  const [priority, setPriority] = useState('NORMAL');
  const [targetCourse, setTargetCourse] = useState('ALL');
  const [pinned, setPinned] = useState(false);
  const [sendEmailBlast, setSendEmailBlast] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const { data: notices = [], isLoading } = useQuery({
    queryKey: ['campusNotices'],
    queryFn: () => api.getNotices(),
  });

  const createMutation = useMutation({
    mutationFn: (payload: any) => api.createNotice(payload),
    onSuccess: () => {
      setTitle('');
      setContent('');
      setPinned(false);
      setSendEmailBlast(false);
      setIsComposerOpen(false);
      setError(null);
      setToast('Notice published to Campus Notice Board!');
      queryClient.invalidateQueries({ queryKey: ['campusNotices'] });
      setTimeout(() => setToast(null), 4000);
    },
    onError: (err: any) => setError(err.message || 'Failed to publish notice'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.deleteNotice(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['campusNotices'] });
    },
  });

  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (title.trim().length < 4) {
      setError('Please enter a notice title (at least 4 characters).');
      return;
    }
    if (content.trim().length < 10) {
      setError('Please enter circular details (at least 10 characters).');
      return;
    }
    createMutation.mutate({ title, content, category, priority, targetCourse, pinned, sendEmailBlast });
  };

  const filteredNotices = notices.filter((n: any) =>
    categoryFilter === 'ALL' ? true : n.category === categoryFilter
  );

  return (
    <div className="p-4 sm:p-8 space-y-6 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
            <Megaphone className="w-6 h-6 text-slate-900" />
            <span>Digital Notice Board &amp; Circulars</span>
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Official academic circulars, examination dates, scholarship alerts &amp; fee notices
          </p>
        </div>

        {isAdminOrStaff && (
          <button
            onClick={() => setIsComposerOpen((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold shadow-xs transition-all self-start sm:self-auto cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            <span>{isComposerOpen ? 'Close Composer' : 'Publish Circular'}</span>
          </button>
        )}
      </div>

      {toast && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center gap-2 font-medium">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>{toast}</span>
        </div>
      )}

      {/* Admin Circular Composer */}
      {isAdminOrStaff && isComposerOpen && (
        <form onSubmit={handlePublish} noValidate className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
          <h3 className="text-sm font-bold text-slate-900">Publish New Academic Circular</h3>
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-3">
              <label className="block text-xs font-bold text-slate-700 mb-1">Circular Title *</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Semester End Exam Form & Fee Submission Notice"
                className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl"
              >
                <option value="GENERAL">General</option>
                <option value="EXAM">Examination</option>
                <option value="FEES">Fees &amp; Accounts</option>
                <option value="SCHOLARSHIP">Scholarship</option>
                <option value="EVENT">Event / Viva</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl"
              >
                <option value="NORMAL">Normal</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Target Course</label>
              <select
                value={targetCourse}
                onChange={(e) => setTargetCourse(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl"
              >
                <option value="ALL">All Courses</option>
                <option value="BCA">BCA</option>
                <option value="BBA">BBA</option>
                <option value="BCOM">BCOM</option>
                <option value="BTECH-CSE">BTECH-CSE</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Notice Details *</label>
            <textarea
              rows={3}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write full details of the circular..."
              className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
            <div className="flex flex-wrap items-center gap-5 text-xs text-slate-700">
              <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} className="rounded" />
                <span>Pin to top</span>
              </label>
              <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={sendEmailBlast}
                  onChange={(e) => setSendEmailBlast(e.target.checked)}
                  className="rounded"
                />
                <Mail className="w-3.5 h-3.5 text-slate-500" />
                <span>Email students via SendGrid</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={createMutation.isPending}
              className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{createMutation.isPending ? 'Publishing...' : 'Publish Now'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Category Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {['ALL', 'EXAM', 'FEES', 'SCHOLARSHIP', 'EVENT', 'GENERAL'].map((cat) => (
          <button
            key={cat}
            onClick={() => setCategoryFilter(cat)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              categoryFilter === cat ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Notices Feed */}
      <div className="space-y-3">
        {isLoading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-400">
            Loading notices...
          </div>
        ) : filteredNotices.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">
            No notices in this category.
          </div>
        ) : (
          filteredNotices.map((n: any) => (
            <div
              key={n.id}
              className={`bg-white rounded-2xl border p-5 shadow-xs space-y-2.5 ${
                n.pinned ? 'border-slate-400 ring-1 ring-slate-200' : 'border-slate-200'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {n.pinned && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-900 text-white text-[10px] font-bold">
                      <Pin className="w-3 h-3" />
                      PINNED
                    </span>
                  )}
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                      n.priority === 'URGENT'
                        ? 'bg-rose-100 text-rose-800'
                        : n.priority === 'HIGH'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {n.priority}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold">
                    {n.category}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                    {n.targetCourse === 'ALL' ? 'All Courses' : n.targetCourse}
                  </span>
                </div>

                <div className="flex items-center gap-2 text-[11px] text-slate-400">
                  <span>
                    {new Date(n.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                  </span>
                  {isAdminOrStaff && (
                    <button
                      onClick={() => deleteMutation.mutate(n.id)}
                      title="Delete circular"
                      className="p-1 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <h3 className="text-base font-black text-slate-900">{n.title}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{n.content}</p>
              <p className="text-[11px] text-slate-400 font-medium">Published by: {n.publishedBy}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
