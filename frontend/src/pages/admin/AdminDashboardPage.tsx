import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Building2,
  CheckCircle2,
  Download,
  Lock,
  Mail,
  Search,
  ShieldCheck,
  Unlock,
  Users,
  XCircle,
} from 'lucide-react';
import { apiRequest, downloadAttachment } from '../../lib/api';
import { AUDIT_ACTION_LABELS, formatDateTime, formatFileSize } from '../../lib/format';
import type { AuditLogItem, Company, FileAttachment, User } from '../../types';
import { StatusBadge } from '../../components/StatusBadge';

interface AdminCompanyRow extends Company {
  users: Array<{
    id: number;
    full_name: string;
    email: string;
    role: string;
    buyer_permission: string | null;
    status: string;
    last_login_at: string | null;
  }>;
  certifications: FileAttachment[];
}

interface AdminDashboardStats {
  companies: {
    total: number;
    pending: number;
    approved: number;
    rejected: number;
    locked: number;
    buyers: number;
    suppliers: number;
  };
  users: { total: number; admins: number; buyers: number; suppliers: number; locked: number };
  platform_activity: {
    total_rfqs: number;
    total_quotes: number;
    total_pos: number;
    total_audit_logs: number;
    support_inquiries: number;
  };
  has_demo_data: boolean;
}

interface SupportInquiryItem {
  id: number;
  name: string;
  email: string;
  company_name: string | null;
  message: string;
  created_at: string;
}

export const AdminDashboardPage: React.FC = () => {
  const [tab, setTab] = useState<'companies' | 'users' | 'audit' | 'support'>('companies');
  const [stats, setStats] = useState<AdminDashboardStats | null>(null);
  const [companies, setCompanies] = useState<AdminCompanyRow[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [inquiries, setInquiries] = useState<SupportInquiryItem[]>([]);

  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [auditRoleFilter, setAuditRoleFilter] = useState('all');
  const [auditActionFilter, setAuditActionFilter] = useState('all');
  const [auditSearch, setAuditSearch] = useState('');

  const [actionModal, setActionModal] = useState<{
    kind: 'reject' | 'lock';
    company: AdminCompanyRow;
  } | null>(null);
  const [reasonText, setReasonText] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [s, c, u, a, sup] = await Promise.all([
        apiRequest<AdminDashboardStats>('/api/admin/dashboard'),
        apiRequest<AdminCompanyRow[]>(
          `/api/admin/companies?status=${statusFilter}&company_type=${typeFilter}&search=${encodeURIComponent(search)}`
        ),
        apiRequest<User[]>('/api/admin/users'),
        apiRequest<AuditLogItem[]>(
          `/api/admin/audit-logs?action=${auditActionFilter}&actor_role=${auditRoleFilter}&search=${encodeURIComponent(auditSearch)}&limit=150`
        ),
        apiRequest<SupportInquiryItem[]>('/api/admin/support-inquiries'),
      ]);
      setStats(s);
      setCompanies(c);
      setUsers(u);
      setLogs(a);
      setInquiries(sup);
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Không tải được dữ liệu quản trị.' });
    }
  }, [statusFilter, typeFilter, search, auditActionFilter, auditRoleFilter, auditSearch]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleApproveCompany = async (company: AdminCompanyRow) => {
    setBusyId(company.id);
    setFeedback(null);
    try {
      const res = await apiRequest<{ message: string }>(`/api/admin/companies/${company.id}/approve`, { method: 'POST' });
      setFeedback({ type: 'success', text: res.message });
      await loadAll();
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Thao tác thất bại.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleUnlockCompany = async (company: AdminCompanyRow) => {
    setBusyId(company.id);
    setFeedback(null);
    try {
      const res = await apiRequest<{ message: string }>(`/api/admin/companies/${company.id}/unlock`, { method: 'POST' });
      setFeedback({ type: 'success', text: res.message });
      await loadAll();
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Thao tác thất bại.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleModalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionModal) return;
    setBusyId(actionModal.company.id);
    setFeedback(null);
    try {
      const endpoint =
        actionModal.kind === 'reject'
          ? `/api/admin/companies/${actionModal.company.id}/reject`
          : `/api/admin/companies/${actionModal.company.id}/lock`;
      const res = await apiRequest<{ message: string }>(endpoint, {
        method: 'POST',
        body: { reason: reasonText },
      });
      setFeedback({ type: 'success', text: res.message });
      setActionModal(null);
      setReasonText('');
      await loadAll();
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Thao tác thất bại.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleUserLock = async (u: User) => {
    setBusyId(u.id);
    setFeedback(null);
    try {
      const endpoint = u.status === 'locked' ? `/api/admin/users/${u.id}/unlock` : `/api/admin/users/${u.id}/lock`;
      const res = await apiRequest<{ message: string }>(endpoint, {
        method: 'POST',
        body: u.status === 'locked' ? undefined : { reason: 'Tạm khóa bởi Quản trị viên.' },
      });
      setFeedback({ type: 'success', text: res.message });
      await loadAll();
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Thao tác thất bại.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleDownload = async (file: FileAttachment) => {
    try {
      await downloadAttachment(file.id, file.original_filename);
      await loadAll(); // Refresh audit log to show download record!
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Không thể tải tài liệu.' });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0F2537]">Khu vực Quản trị Nền tảng (Admin)</h1>
        <p className="text-sm text-[#475569] mt-1">
          Xác minh doanh nghiệp đăng ký, quản lý tài khoản Buyer/Supplier và theo dõi nhật ký hoạt động (Audit Log).
        </p>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-xl border text-sm ${
            feedback.type === 'success'
              ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1B56A8]'
              : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* KPI Cards */}
      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl border border-[#DCE2EA] p-4">
            <p className="text-xs font-medium text-[#475569]">DN chờ xác minh</p>
            <p className="text-2xl font-bold text-amber-600 mt-1">{stats.companies.pending}</p>
            <p className="text-xs text-[#475569] mt-1">Tổng {stats.companies.total} doanh nghiệp</p>
          </div>
          <div className="bg-white rounded-xl border border-[#DCE2EA] p-4">
            <p className="text-xs font-medium text-[#475569]">DN đã xác minh</p>
            <p className="text-2xl font-bold text-[#1B56A8] mt-1">{stats.companies.approved}</p>
            <p className="text-xs text-[#475569] mt-1">
              {stats.companies.buyers} Buyer • {stats.companies.suppliers} Supplier
            </p>
          </div>
          <div className="bg-white rounded-xl border border-[#DCE2EA] p-4">
            <p className="text-xs font-medium text-[#475569]">Hoạt động giao dịch</p>
            <p className="text-2xl font-bold text-[#1B56A8] mt-1">{stats.platform_activity.total_rfqs} RFQ</p>
            <p className="text-xs text-[#475569] mt-1">
              {stats.platform_activity.total_quotes} báo giá • {stats.platform_activity.total_pos} PO
            </p>
          </div>
          <div className="bg-white rounded-xl border border-[#DCE2EA] p-4">
            <p className="text-xs font-medium text-[#475569]">Nhật ký thao tác</p>
            <p className="text-2xl font-bold text-[#0F2537] mt-1">{stats.platform_activity.total_audit_logs}</p>
            <p className="text-xs text-[#475569] mt-1">Ghi nhận mọi thao tác quan trọng</p>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#DCE2EA] pb-3">
        <button
          onClick={() => setTab('companies')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold ${
            tab === 'companies' ? 'bg-[#0F2537] text-white' : 'bg-white border border-[#DCE2EA] text-slate-700 hover:bg-[#F1F5F9]'
          }`}
        >
          <Building2 className="w-4 h-4" /> Xác minh doanh nghiệp ({companies.length})
        </button>
        <button
          onClick={() => setTab('users')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold ${
            tab === 'users' ? 'bg-[#0F2537] text-white' : 'bg-white border border-[#DCE2EA] text-slate-700 hover:bg-[#F1F5F9]'
          }`}
        >
          <Users className="w-4 h-4" /> Quản lý tài khoản ({users.length})
        </button>
        <button
          onClick={() => setTab('audit')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold ${
            tab === 'audit' ? 'bg-[#0F2537] text-white' : 'bg-white border border-[#DCE2EA] text-slate-700 hover:bg-[#F1F5F9]'
          }`}
        >
          <Activity className="w-4 h-4" /> Lịch sử hoạt động ({logs.length})
        </button>
        <button
          onClick={() => setTab('support')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold ${
            tab === 'support' ? 'bg-[#0F2537] text-white' : 'bg-white border border-[#DCE2EA] text-slate-700 hover:bg-[#F1F5F9]'
          }`}
        >
          <Mail className="w-4 h-4" /> Liên hệ hỗ trợ ({inquiries.length})
        </button>
      </div>

      {/* Tab 1: Companies Verification */}
      {tab === 'companies' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 bg-white p-4 rounded-xl border border-[#DCE2EA]">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm tên doanh nghiệp, MST, email..."
                className="w-full pl-9 pr-3 py-2 text-sm border border-[#CBD5E1] rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="text-sm border border-[#CBD5E1] rounded-lg px-3 py-2 bg-white"
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="pending">Chờ xác minh</option>
              <option value="approved">Đã xác minh</option>
              <option value="rejected">Từ chối</option>
              <option value="locked">Tạm khóa</option>
            </select>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="text-sm border border-[#CBD5E1] rounded-lg px-3 py-2 bg-white"
            >
              <option value="all">Tất cả loại hình</option>
              <option value="buyer">Buyer (Bên mua)</option>
              <option value="supplier">Supplier (NCC)</option>
            </select>
          </div>

          <div className="space-y-4">
            {companies.length === 0 && (
              <div className="bg-white rounded-xl border border-[#DCE2EA] p-10 text-center space-y-1.5">
                <Building2 className="w-7 h-7 text-[#9CA3AF] mx-auto mb-2" strokeWidth={1.6} />
                <p className="text-[14px] font-semibold text-[#0F2537]">Chưa có hồ sơ doanh nghiệp nào</p>
                <p className="text-[12.5px] text-[#475569]">
                  Khi doanh nghiệp Buyer hoặc Supplier đăng ký tài khoản mới, hồ sơ xác minh sẽ hiển thị tại đây để Admin xét duyệt.
                </p>
              </div>
            )}
            {companies.map((c) => (
              <div key={c.id} className="bg-white rounded-xl border border-[#DCE2EA] p-5 shadow-xs space-y-3">
                <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded uppercase ${
                          c.company_type === 'buyer' ? 'bg-[#DBEAFE] text-[#1B56A8]' : 'bg-[#DBEAFE] text-[#1B56A8]'
                        }`}
                      >
                        {c.company_type}
                      </span>
                      <h3 className="text-base font-bold text-[#0F2537]">{c.name}</h3>
                      <StatusBadge status={c.status} />
                    </div>
                    <p className="text-xs text-slate-600 mt-1">
                      MST: <strong className="font-mono">{c.tax_code}</strong> • Người liên hệ: {c.contact_name} • Email: {c.email} • SĐT: {c.phone}
                    </p>
                    <p className="text-xs text-[#475569] mt-0.5">Địa chỉ: {c.address}</p>
                  </div>

                  {/* Admin Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {(c.status === 'pending' || c.status === 'rejected') && (
                      <button
                        onClick={() => handleApproveCompany(c)}
                        disabled={busyId === c.id}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F2537] hover:bg-[#193852] text-white text-xs font-semibold disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Duyệt
                      </button>
                    )}
                    {c.status === 'pending' && (
                      <button
                        onClick={() => {
                          setActionModal({ kind: 'reject', company: c });
                          setReasonText('');
                        }}
                        disabled={busyId === c.id}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-semibold disabled:opacity-50"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Từ chối
                      </button>
                    )}
                    {c.status === 'approved' && (
                      <button
                        onClick={() => {
                          setActionModal({ kind: 'lock', company: c });
                          setReasonText('');
                        }}
                        disabled={busyId === c.id}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#CBD5E1] text-slate-700 hover:bg-[#F1F5F9] text-xs font-semibold"
                      >
                        <Lock className="w-3.5 h-3.5" /> Tạm khóa
                      </button>
                    )}
                    {c.status === 'locked' && (
                      <button
                        onClick={() => handleUnlockCompany(c)}
                        disabled={busyId === c.id}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F2537] hover:bg-[#193852] text-white text-xs font-semibold"
                      >
                        <Unlock className="w-3.5 h-3.5" /> Mở khóa
                      </button>
                    )}
                  </div>
                </div>

                {c.company_type === 'supplier' && (
                  <div className="bg-[#F8FAFC] rounded-lg p-3 text-xs text-slate-700 grid grid-cols-1 md:grid-cols-3 gap-2 border border-[#EEF2F6]">
                    <div>
                      <span className="font-semibold text-[#475569] block">Nhóm hàng</span>
                      {c.category || '—'}
                    </div>
                    <div>
                      <span className="font-semibold text-[#475569] block">Sản phẩm / Dịch vụ</span>
                      {c.products_services || '—'}
                    </div>
                    <div>
                      <span className="font-semibold text-[#475569] block">Năng lực & Chứng nhận</span>
                      {c.certifications_summary || c.capabilities || '—'}
                    </div>
                  </div>
                )}

                {c.certifications.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-[#475569]">Hồ sơ chứng nhận đính kèm:</span>
                    {c.certifications.map((f) => (
                      <button
                        key={f.id}
                        onClick={() => handleDownload(f)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#EFF6FF] text-[#1B56A8] hover:bg-[#DBEAFE] text-xs font-medium"
                      >
                        <Download className="w-3.5 h-3.5" /> {f.original_filename} ({formatFileSize(f.file_size)})
                      </button>
                    ))}
                  </div>
                )}

                {(c.rejection_reason || c.lock_reason) && (
                  <p className="text-xs text-[#991B1B] bg-[#FEF2F2] px-3 py-2 rounded-lg border border-[#FECACA]">
                    <strong>Ghi chú quản trị:</strong> {c.rejection_reason || c.lock_reason}
                  </p>
                )}

                {c.users.length > 0 && (
                  <div className="text-xs text-[#475569] pt-1 border-t border-[#EEF2F6] flex flex-wrap gap-x-4 gap-y-1">
                    <span className="font-semibold text-slate-600">Tài khoản trực thuộc ({c.users.length}):</span>
                    {c.users.map((u) => (
                      <span key={u.id}>
                        {u.email}
                        {u.buyer_permission ? ` (${u.buyer_permission === 'approver' ? 'Người phê duyệt' : 'Nhân viên'})` : ''}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 2: Users Management — Strictly NO passwords displayed (Section 3C) */}
      {tab === 'users' && (
        <div className="bg-white rounded-xl border border-[#DCE2EA] overflow-hidden">
          <div className="px-5 py-3 bg-[#F8FAFC] border-b border-[#DCE2EA] flex items-center justify-between text-xs text-slate-600">
            <span className="flex items-center gap-1.5 font-medium">
              <ShieldCheck className="w-4 h-4 text-[#1B56A8]" />
              Bảo mật tài khoản: Mật khẩu được băm một chiều (bcrypt) và tuyệt đối không hiển thị trong khu vực Admin.
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F8FAFC] text-slate-600 text-xs uppercase border-b border-[#DCE2EA]">
                <tr>
                  <th className="px-4 py-3">Họ tên / Email</th>
                  <th className="px-4 py-3">Vai trò</th>
                  <th className="px-4 py-3">Doanh nghiệp</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-4 py-3">Đăng nhập gần nhất</th>
                  <th className="px-4 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F6]">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#0F2537]">{u.full_name}</p>
                      <p className="text-xs font-mono text-[#475569]">{u.email}</p>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <span className="font-semibold uppercase text-slate-700">{u.role}</span>
                      {u.buyer_permission && (
                        <span className="block text-[11px] text-[#1B56A8]">
                          {u.buyer_permission === 'approver' ? 'Người phê duyệt' : 'Chuyên viên mua hàng'}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">{u.company?.name || 'Nền tảng Admin'}</td>
                    <td className="px-4 py-3"><StatusBadge status={u.status} /></td>
                    <td className="px-4 py-3 text-xs text-[#475569]">{formatDateTime(u.last_login_at)}</td>
                    <td className="px-4 py-3 text-right">
                      {u.role !== 'admin' && (
                        <button
                          onClick={() => handleToggleUserLock(u)}
                          disabled={busyId === u.id}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold ${
                            u.status === 'locked'
                              ? 'bg-[#EFF6FF] text-[#1B56A8] hover:bg-[#DBEAFE]'
                              : 'bg-[#F1F5F9] text-slate-700 hover:bg-[#FEF2F2] hover:text-[#991B1B]'
                          }`}
                        >
                          {u.status === 'locked' ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                          {u.status === 'locked' ? 'Mở khóa' : 'Tạm khóa'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 3: Audit Logs */}
      {tab === 'audit' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 bg-white p-4 rounded-xl border border-[#DCE2EA]">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                placeholder="Tìm theo email, hành động hoặc nội dung chi tiết..."
                className="w-full pl-9 pr-3 py-2 text-sm border border-[#CBD5E1] rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <select
              value={auditActionFilter}
              onChange={(e) => setAuditActionFilter(e.target.value)}
              className="text-sm border border-[#CBD5E1] rounded-lg px-3 py-2 bg-white"
            >
              <option value="all">Tất cả loại thao tác</option>
              {Object.entries(AUDIT_ACTION_LABELS).map(([k, lbl]) => (
                <option key={k} value={k}>{lbl}</option>
              ))}
            </select>
            <select
              value={auditRoleFilter}
              onChange={(e) => setAuditRoleFilter(e.target.value)}
              className="text-sm border border-[#CBD5E1] rounded-lg px-3 py-2 bg-white"
            >
              <option value="all">Tất cả vai trò</option>
              <option value="admin">Admin</option>
              <option value="buyer">Buyer</option>
              <option value="supplier">Supplier</option>
            </select>
          </div>

          <div className="bg-white rounded-xl border border-[#DCE2EA] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#F8FAFC] text-slate-600 uppercase border-b border-[#DCE2EA]">
                  <tr>
                    <th className="px-4 py-3">Thời gian</th>
                    <th className="px-4 py-3">Người thực hiện</th>
                    <th className="px-4 py-3">Thao tác</th>
                    <th className="px-4 py-3">Chi tiết</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2F6]">
                  {logs.map((l) => (
                    <tr key={l.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-4 py-3 whitespace-nowrap text-[#475569]">{formatDateTime(l.created_at)}</td>
                      <td className="px-4 py-3">
                        <span className="font-mono text-slate-800">{l.actor_email || 'Hệ thống'}</span>
                        {l.actor_role && (
                          <span className="ml-1.5 text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-[#F1F5F9] text-slate-600">
                            {l.actor_role}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap font-semibold text-[#1B56A8]">
                        {AUDIT_ACTION_LABELS[l.action] || l.action}
                      </td>
                      <td className="px-4 py-3 text-slate-700">{l.details}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Support Inquiries */}
      {tab === 'support' && (
        <div className="bg-white rounded-xl border border-[#DCE2EA] p-5">
          {inquiries.length === 0 ? (
            <p className="text-sm text-[#475569] text-center py-6">Chưa có yêu cầu hỗ trợ nào từ trang chủ.</p>
          ) : (
            <div className="space-y-3">
              {inquiries.map((inq) => (
                <div key={inq.id} className="p-4 rounded-xl bg-[#F8FAFC] border border-[#DCE2EA] text-sm">
                  <div className="flex justify-between gap-2">
                    <p className="font-bold text-[#0F2537]">
                      {inq.name} {inq.company_name ? `— ${inq.company_name}` : ''}
                    </p>
                    <span className="text-xs text-[#475569]">{formatDateTime(inq.created_at)}</span>
                  </div>
                  <p className="text-xs text-[#1B56A8] font-mono">{inq.email}</p>
                  <p className="text-slate-700 mt-2">{inq.message}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Reject / Lock Reason Modal */}
      {actionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={handleModalSubmit} className="bg-white rounded-xl border border-[#DCE2EA] max-w-md w-full p-6 space-y-4 shadow-xl">
            <h3 className="text-lg font-bold text-[#0F2537]">
              {actionModal.kind === 'reject' ? 'Từ chối đăng ký doanh nghiệp' : 'Tạm khóa doanh nghiệp'}
            </h3>
            <p className="text-sm text-slate-600">
              Doanh nghiệp: <strong>{actionModal.company.name}</strong>
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Lý do (sẽ được lưu vào Audit Log) *</label>
              <textarea
                required
                rows={3}
                value={reasonText}
                onChange={(e) => setReasonText(e.target.value)}
                placeholder="Nhập lý do cụ thể..."
                className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setActionModal(null)}
                className="px-4 py-2 rounded-lg text-sm font-medium border border-[#CBD5E1] text-slate-700 hover:bg-[#F8FAFC]"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#B91C1C] text-white hover:bg-[#991B1B]"
              >
                Xác nhận
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
