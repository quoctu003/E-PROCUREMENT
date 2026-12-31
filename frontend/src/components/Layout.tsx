import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Building2,
  CheckSquare,
  ClipboardList,
  FileSpreadsheet,
  FileText,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  PackageCheck,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BrandMark } from './BrandMark';

interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
}

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  let navItems: NavItem[] = [];
  let roleTitle = '';

  if (user?.role === 'admin') {
    roleTitle = 'Quản trị nền tảng';
    navItems = [
      { to: '/admin', label: 'Quản trị & Xác minh DN', icon: <ShieldCheck className="w-[17px] h-[17px]" strokeWidth={1.8} /> },
    ];
  } else if (user?.role === 'buyer') {
    roleTitle =
      user.buyer_permission === 'approver'
        ? 'Buyer • Người phê duyệt'
        : 'Buyer • Chuyên viên mua';
    navItems = [
      { to: '/buyer', label: 'Tổng quan & Báo cáo', icon: <LayoutDashboard className="w-[17px] h-[17px]" strokeWidth={1.8} /> },
      { to: '/buyer/prs', label: 'Yêu cầu mua hàng (PR)', icon: <ClipboardList className="w-[17px] h-[17px]" strokeWidth={1.8} /> },
      { to: '/buyer/rfqs', label: 'RFQ & Báo giá', icon: <FileSpreadsheet className="w-[17px] h-[17px]" strokeWidth={1.8} /> },
      { to: '/buyer/approvals', label: 'Phê duyệt chọn NCC', icon: <CheckSquare className="w-[17px] h-[17px]" strokeWidth={1.8} /> },
      { to: '/buyer/pos', label: 'Đơn đặt hàng (PO)', icon: <PackageCheck className="w-[17px] h-[17px]" strokeWidth={1.8} /> },
      { to: '/buyer/suppliers', label: 'Danh bạ nhà cung cấp', icon: <Building2 className="w-[17px] h-[17px]" strokeWidth={1.8} /> },
      { to: '/buyer/team', label: 'Phân quyền nội bộ', icon: <Users className="w-[17px] h-[17px]" strokeWidth={1.8} /> },
    ];
  } else if (user?.role === 'supplier') {
    roleTitle = 'Nhà cung cấp (Supplier)';
    navItems = [
      { to: '/supplier', label: 'Tổng quan', icon: <LayoutDashboard className="w-[17px] h-[17px]" strokeWidth={1.8} /> },
      { to: '/supplier/rfqs', label: 'RFQ được mời', icon: <FileSpreadsheet className="w-[17px] h-[17px]" strokeWidth={1.8} /> },
      { to: '/supplier/quotes', label: 'Lịch sử báo giá', icon: <FileText className="w-[17px] h-[17px]" strokeWidth={1.8} /> },
      { to: '/supplier/pos', label: 'Đơn hàng PO nhận được', icon: <PackageCheck className="w-[17px] h-[17px]" strokeWidth={1.8} /> },
      { to: '/supplier/profile', label: 'Hồ sơ & Danh mục', icon: <Building2 className="w-[17px] h-[17px]" strokeWidth={1.8} /> },
    ];
  }

  const renderLinks = (onNavigate?: () => void) => (
    <nav className="space-y-1 px-3 py-4">
      {navItems.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.to === '/admin' || item.to === '/buyer' || item.to === '/supplier'}
          onClick={onNavigate}
          className={({ isActive }) =>
            `flex items-center gap-3 px-3 py-2.5 rounded-md text-[13.5px] font-medium transition-colors ${
              isActive
                ? 'bg-[#1B56A8] text-white font-semibold'
                : 'text-slate-300 hover:bg-white/8 hover:text-white'
            }`
          }
        >
          {item.icon}
          <span>{item.label}</span>
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen flex bg-[#F4F6F9] text-[#0F172A]">
      {/* Desktop Deep Maritime Navy Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-[#0F2537] text-white z-30">
        <div className="h-14 px-5 flex items-center border-b border-white/10">
          <Link to="/">
            <BrandMark size="sm" subtitle="Thu mua B2B" inverted />
          </Link>
        </div>

        <div className="px-4 py-3.5 border-b border-white/10 bg-[#0B1C2B]">
          <span className="inline-block text-[11px] font-semibold px-2 py-0.5 rounded bg-white/10 text-[#93C5FD] border border-white/10">
            {roleTitle}
          </span>
          {user?.company && (
            <p className="text-[12.5px] font-semibold text-white mt-2 line-clamp-2 leading-snug">
              {user.company.name}
            </p>
          )}
          <p className="text-[11.5px] text-slate-400 truncate mt-0.5">{user?.full_name}</p>
        </div>

        <div className="flex-1 overflow-y-auto">{renderLinks()}</div>

        <div className="p-3 border-t border-white/10">
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-[12.5px] font-semibold text-slate-200 bg-white/5 hover:bg-[#991B1B] hover:text-white rounded-md border border-white/10 transition-colors"
          >
            <LogOut className="w-4 h-4" /> Đăng xuất
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="fixed inset-0 bg-[#0F172A]/55 backdrop-blur-[1px]" onClick={() => setMobileOpen(false)} />
          <div className="fixed inset-y-0 left-0 w-72 bg-[#0F2537] text-white shadow-2xl flex flex-col z-50">
            <div className="h-14 px-4 flex items-center justify-between border-b border-white/10">
              <BrandMark size="sm" inverted />
              <button onClick={() => setMobileOpen(false)} className="p-1.5 rounded-md hover:bg-white/10">
                <X className="w-5 h-5 text-slate-200" />
              </button>
            </div>
            <div className="px-4 py-3 border-b border-white/10 bg-[#0B1C2B]">
              <span className="inline-block text-[11px] font-semibold px-2 py-0.5 rounded bg-white/10 text-[#93C5FD]">
                {roleTitle}
              </span>
              {user?.company && <p className="text-[12.5px] font-semibold text-white mt-1.5">{user.company.name}</p>}
              <p className="text-[11.5px] text-slate-400 font-mono">{user?.email}</p>
            </div>
            <div className="flex-1 overflow-y-auto">{renderLinks(() => setMobileOpen(false))}</div>
            <div className="p-3 border-t border-white/10">
              <button
                onClick={handleLogout}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 text-[12.5px] font-semibold text-white bg-white/10 hover:bg-[#991B1B] rounded-md"
              >
                <LogOut className="w-4 h-4" /> Đăng xuất
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col lg:pl-64 min-w-0">
        <header className="sticky top-0 z-20 h-14 bg-white border-b border-[#DCE2EA] px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-1.5 rounded-md text-[#334155] hover:bg-[#F1F5F9]"
              aria-label="Mở menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="text-[14px] font-semibold text-[#0F2537] truncate">
                {user?.company ? user.company.name : 'Cổng Quản trị Hệ thống VietProcure'}
              </p>
              <p className="text-[11.5px] text-[#64748B] truncate hidden sm:block">
                <span className="font-mono">{user?.email}</span> • {roleTitle}
              </p>
            </div>
          </div>

          <span className="hidden md:inline-flex items-center gap-1.5 text-[11.5px] px-2.5 py-1 rounded-md bg-[#F8FAFC] text-[#334155] border border-[#DCE2EA] font-medium">
            <Lock className="w-3.5 h-3.5 text-[#1B56A8]" /> Dữ liệu tách biệt theo doanh nghiệp
          </span>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
};
