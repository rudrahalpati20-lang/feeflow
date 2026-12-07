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
  IdCard,
  Award,
  CalendarCheck2,
  Megaphone,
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
    { name: 'Students Directory', path: '/admin/students', icon: Users },
    { name: 'Fee Structures', path: '/admin/fee-structures', icon: Layers },
    { name: 'Payment Ledger', path: '/admin/payments', icon: CreditCard },
    { name: 'Fee Receipts', path: '/admin/receipts', icon: FileText },
    { name: 'Due Reminders', path: '/admin/reminders', icon: BellRing },
    { name: 'Attendance Desk', path: '/admin/attendance', icon: CalendarCheck2 },
    { name: 'Certificates Desk', path: '/admin/certificates', icon: Award },
    { name: 'Notice Board', path: '/admin/notices', icon: Megaphone },
    { name: 'Student Enquiries', path: '/admin/enquiries', icon: Mail },
  ];

  const studentNav = [
    { name: 'My Dashboard', path: '/student/dashboard', icon: LayoutDashboard },
    { name: 'Digital ID & Certs', path: '/student/id-card', icon: IdCard },
    { name: 'Smart Attendance', path: '/student/attendance', icon: CalendarCheck2 },
    { name: 'Notice Board', path: '/student/notices', icon: Megaphone },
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
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-xs md:hidden"
          onClick={onClose}
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-white text-slate-800 flex flex-col shrink-0 min-h-screen border-r border-slate-200 transform transition-transform duration-200 ease-in-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        } md:translate-x-0 md:static md:inset-auto`}
      >
        {/* Brand Logo Header - Clean White & Gray Minimalist */}
        <div className="h-16 flex items-center justify-between gap-2 px-5 border-b border-slate-200 bg-white">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center shadow-xs">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <span className="text-base font-black text-slate-900 tracking-tight flex items-center gap-1.5">
                CampusPay
                <span className="text-[10px] uppercase font-bold px-1.5 py-0.2 bg-slate-100 text-slate-700 rounded border border-slate-200">
                  ERP
                </span>
              </span>
              <p className="text-[11px] text-slate-500 font-medium">Smart Fee Management</p>
            </div>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close navigation menu"
              className="md:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

      {/* Role Pill Banner */}
      <div className="px-5 py-2.5 border-b border-slate-100 bg-slate-50">
        <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-slate-900" />
            {isPrincipal ? 'PRINCIPAL CONSOLE' : 'STUDENT PORTAL'}
          </span>
          <span className="w-2 h-2 rounded-full bg-emerald-500" />
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              onClick={() => onClose?.()}
              className={({ isActive }) =>
                `flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                  isActive
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`
              }
            >
              <div className="flex items-center gap-3">
                <Icon className="w-4 h-4" />
                <span>{item.name}</span>
              </div>
              <div className="flex items-center gap-1.5">
                {(item as any).badge && (
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
                    {(item as any).badge}
                  </span>
                )}
                <ChevronRight className="w-3 h-3 opacity-40" />
              </div>
            </NavLink>
          );
        })}
      </nav>

      {/* User Footer Profile */}
      <div className="p-4 border-t border-slate-200 bg-slate-50">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="w-8 h-8 rounded-full bg-slate-200 text-slate-900 flex items-center justify-center font-bold text-xs shrink-0 border border-slate-300">
              {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
            </div>
            <div className="truncate">
              <p className="text-xs font-bold text-slate-900 truncate">{user?.name || 'User'}</p>
              <p className="text-[10px] text-slate-500 truncate">{user?.email}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            title="Sign Out"
            className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
    </>
  );
};
