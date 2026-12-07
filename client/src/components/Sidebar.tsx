import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Layers,
  CreditCard,
  FileText,
  BellRing,
  GraduationCap,
  LogOut,
  ShieldCheck,
  ChevronRight,
  Bot,
  Mail,
  X,
  BrainCircuit,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface SidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ isOpen = false, onClose }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const isPrincipal = user?.role === 'PRINCIPAL' || user?.role === 'ADMIN' || user?.role === 'STAFF';

  const adminNav = [
    { name: 'Dashboard', path: '/admin/dashboard', icon: LayoutDashboard },
    { name: 'AI Finance & EMI', path: '/admin/ai-finance', icon: BrainCircuit, badge: 'AI' },
    { name: 'Students Directory', path: '/admin/students', icon: Users },
    { name: 'Fee Structures', path: '/admin/fee-structures', icon: Layers },
    { name: 'Payment Ledger', path: '/admin/payments', icon: CreditCard },
    { name: 'Fee Receipts', path: '/admin/receipts', icon: FileText },
    { name: 'Due Reminders', path: '/admin/reminders', icon: BellRing },
    { name: 'Student Enquiries', path: '/admin/enquiries', icon: Mail },
  ];

  const studentNav = [
    { name: 'My Dashboard', path: '/student/dashboard', icon: LayoutDashboard },
    { name: 'Installment Plan', path: '/student/installments', icon: Layers },
    { name: 'Payment History', path: '/student/payments', icon: CreditCard },
    { name: 'My Receipts', path: '/student/receipts', icon: FileText },
    { name: 'Email & Notices', path: '/student/notifications', icon: Mail },
  ];

  const navItems = isPrincipal ? adminNav : studentNav;

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs md:hidden"
          onClick={onClose}
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-[#121110] text-white flex flex-col shrink-0 min-h-screen border-r border-white/10 transform transition-transform duration-200 ease-in-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        } md:translate-x-0 md:static md:inset-auto`}
      >
        {/* Brand Logo Header - Black Sidebar + Orange Primary Accent */}
        <div className="h-16 flex items-center justify-between gap-2 px-5 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-orange-500 text-white flex items-center justify-center shadow-lg shadow-orange-500/30">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <span className="text-base font-black text-white tracking-tight flex items-center gap-1.5">
                CampusPay
                <span className="text-[10px] uppercase font-bold px-2 py-0.5 bg-orange-500/20 text-orange-300 rounded-full border border-orange-500/30">
                  ERP
                </span>
              </span>
              <p className="text-[11px] text-white/55 font-medium">Smart Fee Management</p>
            </div>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close navigation menu"
              className="md:hidden p-1.5 rounded-full text-white/70 hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Role Pill Banner */}
        <div className="px-4 pt-4 pb-2">
          <div className="flex items-center justify-between px-3.5 py-2 rounded-full bg-white/[0.06] border border-white/10 text-[11px] font-semibold text-white/90">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-orange-400" />
              {isPrincipal ? 'PRINCIPAL CONSOLE' : 'STUDENT PORTAL'}
            </span>
            <span className="w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-emerald-400/25" />
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-3 space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={() => onClose?.()}
                className={({ isActive }) =>
                  `flex items-center justify-between px-4 py-2.5 rounded-full text-xs font-semibold transition-all ${
                    isActive
                      ? 'bg-orange-500 text-white shadow-lg shadow-orange-500/25'
                      : 'text-white/75 hover:text-white hover:bg-white/10'
                  }`
                }
              >
                <div className="flex items-center gap-3">
                  <Icon className="w-4 h-4" />
                  <span>{item.name}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  {(item as any).badge && (
                    <span className="text-[9px] font-extrabold px-2 py-0.5 rounded-full bg-amber-300 text-[#121110]">
                      {(item as any).badge}
                    </span>
                  )}
                  <ChevronRight className="w-3 h-3 opacity-50" />
                </div>
              </NavLink>
            );
          })}
        </nav>

        {/* User Footer Profile */}
        <div className="p-4 border-t border-white/10 bg-[#191715]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div className="w-8 h-8 rounded-full bg-orange-500/20 text-orange-300 flex items-center justify-center font-bold text-xs shrink-0 border border-orange-500/30">
                {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
              </div>
              <div className="truncate">
                <p className="text-xs font-bold text-white truncate">{user?.name || 'User'}</p>
                <p className="text-[10px] text-white/55 truncate">{user?.email}</p>
              </div>
            </div>
            <button
              onClick={handleLogout}
              title="Sign Out"
              className="p-2 text-white/70 hover:text-white hover:bg-white/10 rounded-full transition-colors shrink-0 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};
