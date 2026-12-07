import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Calendar, Shield, Menu, Search, ArrowRight, X } from 'lucide-react';

interface NavbarProps {
  title?: string;
  subtitle?: string;
  onMenuClick?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ title = 'Overview', subtitle, onMenuClick }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdSearch, setCmdSearch] = useState('');

  const isPrincipal = user?.role === 'PRINCIPAL' || user?.role === 'ADMIN' || user?.role === 'STAFF';

  const quickRoutes = isPrincipal
    ? [
        { label: 'Finance Dashboard', path: '/admin/dashboard', tag: 'Overview' },
        { label: 'AI Finance CFO & Risk Radar', path: '/admin/ai-finance', tag: 'AI Copilot' },
        { label: 'Students Directory', path: '/admin/students', tag: 'Students' },
        { label: 'Fee Structures & Courses', path: '/admin/fee-structures', tag: 'Courses' },
        { label: 'Payment Ledger', path: '/admin/payments', tag: 'Transactions' },
        { label: 'Fee Receipts Archive', path: '/admin/receipts', tag: 'Receipts' },
        { label: 'Due Reminders & Overdue', path: '/admin/reminders', tag: 'Notices' },
        { label: 'Student Enquiries Desk', path: '/admin/enquiries', tag: 'Helpdesk' },
      ]
    : [
        { label: 'My Fee Dashboard', path: '/student/dashboard', tag: 'Overview' },
        { label: 'Installment Plan & Smart EMI', path: '/student/installments', tag: 'EMI' },
        { label: 'Payment History', path: '/student/payments', tag: 'Ledger' },
        { label: 'My Receipts', path: '/student/receipts', tag: 'PDF' },
        { label: 'Email & Notices', path: '/student/notifications', tag: 'Inbox' },
      ];

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setCmdOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const filteredRoutes = quickRoutes.filter(
    (r) =>
      r.label.toLowerCase().includes(cmdSearch.toLowerCase()) ||
      r.tag.toLowerCase().includes(cmdSearch.toLowerCase())
  );

  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <>
      <header className="h-16 bg-[#FAF6EF]/90 backdrop-blur-md border-b border-[#EAE1D3] px-4 sm:px-6 flex items-center justify-between sticky top-0 z-20">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          {onMenuClick && (
            <button
              type="button"
              onClick={onMenuClick}
              aria-label="Open navigation menu"
              className="md:hidden p-2 -ml-1 rounded-full text-[#181512] hover:bg-[#F3ECE1] transition-colors shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
          )}
          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-extrabold text-[#181512] tracking-tight truncate">{title}</h1>
            {subtitle && <p className="text-xs text-[#6E655D] font-medium truncate">{subtitle}</p>}
          </div>
        </div>

        <div className="flex items-center gap-3 sm:gap-4">
          {/* Quick Command Search (Ctrl+K) */}
          <button
            type="button"
            onClick={() => setCmdOpen(true)}
            className="hidden sm:inline-flex items-center gap-2 px-3.5 py-1.5 text-xs text-[#575049] bg-[#FFFDF9] hover:bg-[#F3ECE1] border border-[#EAE1D3] rounded-full transition-colors cursor-pointer shadow-2xs"
          >
            <Search className="w-3.5 h-3.5 text-orange-500" />
            <span>Quick Jump...</span>
            <kbd className="px-2 py-0.5 text-[10px] font-mono font-bold bg-[#FAF6EF] border border-[#EAE1D3] rounded-full text-[#575049]">
              Ctrl K
            </kbd>
          </button>

          {/* Date Display */}
          <div className="hidden lg:flex items-center gap-2 text-xs font-medium text-[#575049] bg-[#FFFDF9] px-3.5 py-1.5 rounded-full border border-[#EAE1D3]">
            <Calendar className="w-3.5 h-3.5 text-orange-500" />
            <span>{today}</span>
          </div>

          {/* Role Pill */}
          <div className="hidden md:flex items-center gap-1.5 text-xs bg-[#FFF4EB] text-orange-700 px-3 py-1 rounded-full font-bold border border-orange-200">
            <Shield className="w-3 h-3 text-orange-500" />
            <span>Role: {user?.role}</span>
          </div>

          {/* User avatar indicator */}
          <div className="flex items-center gap-2.5 pl-2 border-l border-[#EAE1D3]">
            <div className="w-8 h-8 rounded-full bg-orange-500 text-white flex items-center justify-center font-bold text-xs shadow-sm shadow-orange-500/25">
              {user?.name?.charAt(0) || 'U'}
            </div>
            <div className="hidden lg:block text-left">
              <p className="text-xs font-bold text-[#181512] leading-tight">{user?.name}</p>
              <p className="text-[11px] text-[#6E655D] leading-tight">{user?.email}</p>
            </div>
          </div>
        </div>
      </header>

      {/* Ctrl+K Command Palette Modal */}
      {cmdOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-start justify-center pt-20 p-4"
          onClick={() => setCmdOpen(false)}
        >
          <div
            className="bg-[#FFFDF9] rounded-3xl max-w-lg w-full shadow-elevated border border-[#EAE1D3] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 px-5 py-3.5 border-b border-[#EAE1D3]">
              <Search className="w-4 h-4 text-orange-500" />
              <input
                type="text"
                autoFocus
                value={cmdSearch}
                onChange={(e) => setCmdSearch(e.target.value)}
                placeholder="Jump to AI CFO, Students, EMI, Receipts..."
                className="flex-1 text-xs text-[#181512] bg-transparent placeholder-[#857B70] focus:outline-none"
              />
              <button onClick={() => setCmdOpen(false)} className="p-1 text-[#857B70] hover:text-[#181512] rounded-full">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-2.5 max-h-72 overflow-y-auto space-y-1">
              {filteredRoutes.map((item) => (
                <button
                  key={item.path}
                  onClick={() => {
                    navigate(item.path);
                    setCmdOpen(false);
                    setCmdSearch('');
                  }}
                  className="w-full flex items-center justify-between px-4 py-2.5 rounded-full hover:bg-[#FFF4EB] text-left text-xs transition-colors cursor-pointer"
                >
                  <span className="font-semibold text-[#181512]">{item.label}</span>
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-[#6E655D]">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#F3ECE1] border border-[#EAE1D3]">{item.tag}</span>
                    <ArrowRight className="w-3 h-3 text-orange-500" />
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
