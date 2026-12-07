import React, { useState } from 'react';
import { X, Layers, AlertCircle } from 'lucide-react';
import { api } from '../lib/api';

interface AddCourseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCourseAdded: () => void;
}

export const AddCourseModal: React.FC<AddCourseModalProps> = ({
  isOpen,
  onClose,
  onCourseAdded,
}) => {
  const [formData, setFormData] = useState({
    code: '',
    name: '',
    department: '',
    durationYears: 4,
    totalSemesters: 8,
    annualTuition: 120000,
    semesterFee: 60000,
    admissionFee: 5000,
    examFeePerSem: 2000,
    libraryFeePerSem: 1500,
    hostelFeePerSem: 18000,
    cautionDeposit: 2500,
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      await api.createCourse({
        ...formData,
        durationYears: Number(formData.durationYears),
        totalSemesters: Number(formData.totalSemesters),
        annualTuition: Number(formData.annualTuition),
        semesterFee: Number(formData.semesterFee),
        admissionFee: Number(formData.admissionFee),
        examFeePerSem: Number(formData.examFeePerSem),
        libraryFeePerSem: Number(formData.libraryFeePerSem),
        hostelFeePerSem: Number(formData.hostelFeePerSem),
        cautionDeposit: Number(formData.cautionDeposit),
      });

      onCourseAdded();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to create course fee structure');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl max-w-xl w-full border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="bg-slate-900 px-6 py-4 flex items-center justify-between text-white">
          <div className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-slate-300" />
            <h3 className="font-bold text-lg">Define Course Fee Structure</h3>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-300 hover:text-white hover:bg-white/10">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Course Code *</label>
              <input
                type="text"
                required
                value={formData.code}
                onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                placeholder="e.g. BTECH-AI"
                className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-slate-900 uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Course Name *</label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g. B.Tech in Artificial Intelligence"
                className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Hostel Fee / Sem (Optional)</label>
              <input
                type="number"
                value={formData.hostelFeePerSem}
                onChange={(e) => setFormData({ ...formData, hostelFeePerSem: parseFloat(e.target.value) || 0 })}
                className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Refundable Caution Deposit</label>
              <input
                type="number"
                value={formData.cautionDeposit}
                onChange={(e) => setFormData({ ...formData, cautionDeposit: parseFloat(e.target.value) || 0 })}
                className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Department *</label>
            <input
              type="text"
              required
              value={formData.department}
              onChange={(e) => setFormData({ ...formData, department: e.target.value })}
              placeholder="e.g. School of Computer Engineering"
              className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Duration (Years)</label>
              <input
                type="number"
                min="1"
                max="6"
                value={formData.durationYears}
                onChange={(e) => setFormData({ ...formData, durationYears: parseInt(e.target.value) || 1 })}
                className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Total Semesters</label>
              <input
                type="number"
                min="1"
                max="12"
                value={formData.totalSemesters}
                onChange={(e) => setFormData({ ...formData, totalSemesters: parseInt(e.target.value) || 1 })}
                className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Hostel Fee / Sem (Optional)</label>
              <input
                type="number"
                value={formData.hostelFeePerSem}
                onChange={(e) => setFormData({ ...formData, hostelFeePerSem: parseFloat(e.target.value) || 0 })}
                className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Refundable Caution Deposit</label>
              <input
                type="number"
                value={formData.cautionDeposit}
                onChange={(e) => setFormData({ ...formData, cautionDeposit: parseFloat(e.target.value) || 0 })}
                className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-slate-900"
              />
            </div>
          </div>

          <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Semester Fee (INR) *</label>
              <input
                type="number"
                required
                value={formData.semesterFee}
                onChange={(e) => setFormData({ ...formData, semesterFee: parseFloat(e.target.value) || 0 })}
                className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Annual Tuition (INR) *</label>
              <input
                type="number"
                required
                value={formData.annualTuition}
                onChange={(e) => setFormData({ ...formData, annualTuition: parseFloat(e.target.value) || 0 })}
                className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">One-time Admission Fee</label>
              <input
                type="number"
                value={formData.admissionFee}
                onChange={(e) => setFormData({ ...formData, admissionFee: parseFloat(e.target.value) || 0 })}
                className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Exam & Library Fee / Sem</label>
              <input
                type="number"
                value={formData.examFeePerSem + formData.libraryFeePerSem}
                onChange={(e) => {
                  const val = parseFloat(e.target.value) || 0;
                  setFormData({
                    ...formData,
                    examFeePerSem: Math.round(val * 0.6),
                    libraryFeePerSem: Math.round(val * 0.4),
                  });
                }}
                className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Hostel Fee / Sem (Optional)</label>
              <input
                type="number"
                value={formData.hostelFeePerSem}
                onChange={(e) => setFormData({ ...formData, hostelFeePerSem: parseFloat(e.target.value) || 0 })}
                className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Refundable Caution Deposit</label>
              <input
                type="number"
                value={formData.cautionDeposit}
                onChange={(e) => setFormData({ ...formData, cautionDeposit: parseFloat(e.target.value) || 0 })}
                className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-slate-900"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-[#EAE1D3] flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="ff-btn-secondary px-4 py-2 text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="ff-btn-primary px-5 py-2 text-xs"
            >
              {loading ? 'Saving...' : 'Save Fee Structure'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
