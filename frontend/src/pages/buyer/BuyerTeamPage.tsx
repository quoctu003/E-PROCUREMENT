import React, { useEffect, useState } from 'react';
import { ShieldCheck, UserPlus } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import type { User } from '../../types';
import { StatusBadge } from '../../components/StatusBadge';
import { formatDateTime } from '../../lib/format';

export const BuyerTeamPage: React.FC = () => {
  const { user } = useAuth();
  const isApprover = user?.buyer_permission === 'approver';
  const [members, setMembers] = useState<User[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    password: '',
    buyer_permission: 'staff',
  });
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const loadTeam = async () => {
    const data = await apiRequest<User[]>('/api/buyer/team');
    setMembers(data);
  };

  useEffect(() => {
    void loadTeam();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    try {
      await apiRequest('/api/buyer/team', { method: 'POST', body: form });
      setMsg('Đã thêm tài khoản nhân sự thu mua cho doanh nghiệp.');
      setForm({ full_name: '', email: '', phone: '', password: '', buyer_permission: 'staff' });
      setShowForm(false);
      await loadTeam();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Không thêm được nhân sự.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0F2537]">Phân quyền nội bộ doanh nghiệp</h1>
          <p className="text-sm text-[#475569] mt-1">
            Tách bạch rõ quyền Chuyên viên mua hàng (lập PR/RFQ, trình duyệt) và Người có thẩm quyền (phê duyệt chọn NCC & phát hành PO).
          </p>
        </div>
        {isApprover && (
          <button
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F2537] text-white hover:bg-[#193852] text-sm font-semibold"
          >
            <UserPlus className="w-4 h-4" /> Thêm nhân sự Buyer
          </button>
        )}
      </div>

      {msg && <div className="p-3.5 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-sm text-[#1B56A8]">{msg}</div>}
      {err && <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#991B1B]">{err}</div>}

      {showForm && isApprover && (
        <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-[#DCE2EA] p-5 space-y-4">
          <h2 className="font-bold text-[#0F2537]">Tạo tài khoản nhân sự thuộc doanh nghiệp</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Họ và tên *</label>
              <input
                required
                type="text"
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email công ty *</label>
              <input
                required
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Mật khẩu *</label>
              <input
                required
                minLength={6}
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Quyền hạn nội bộ *</label>
              <select
                value={form.buyer_permission}
                onChange={(e) => setForm({ ...form, buyer_permission: e.target.value })}
                className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
              >
                <option value="staff">Chuyên viên mua hàng (Tạo PR/RFQ, so sánh, gửi duyệt)</option>
                <option value="approver">Người có thẩm quyền (Phê duyệt chọn NCC & phát hành PO)</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 rounded-lg border border-[#CBD5E1] text-sm">
              Hủy
            </button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#0F2537] text-white text-sm font-semibold">
              Tạo tài khoản
            </button>
          </div>
        </form>
      )}

      <div className="bg-white rounded-xl border border-[#DCE2EA] overflow-hidden">
        <div className="px-5 py-3 bg-[#EFF6FF] border-b border-[#DBEAFE] text-xs text-[#1B56A8] flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#1B56A8]" />
          Chỉ các tài khoản có quyền <strong>Người phê duyệt (Approver)</strong> mới được phép gọi API phê duyệt báo giá và phát hành PO.
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#F8FAFC] text-slate-600 text-xs uppercase border-b border-[#DCE2EA]">
              <tr>
                <th className="px-4 py-3">Nhân sự</th>
                <th className="px-4 py-3">Quyền hạn</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3">Đăng nhập gần nhất</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2F6]">
              {members.map((m) => (
                <tr key={m.id}>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[#0F2537]">{m.full_name}</p>
                    <p className="text-xs font-mono text-[#475569]">{m.email}</p>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <span
                      className={`px-2.5 py-1 rounded-full font-semibold ${
                        m.buyer_permission === 'approver'
                          ? 'bg-[#DBEAFE] text-[#1B56A8]'
                          : 'bg-[#F1F5F9] text-slate-700'
                      }`}
                    >
                      {m.buyer_permission === 'approver' ? 'Người có thẩm quyền phê duyệt' : 'Chuyên viên mua hàng'}
                    </span>
                  </td>
                  <td className="px-4 py-3"><StatusBadge status={m.status} /></td>
                  <td className="px-4 py-3 text-xs text-[#475569]">{formatDateTime(m.last_login_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
