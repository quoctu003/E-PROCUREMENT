import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckSquare, Lock, Plus, Square, Star } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatDateTime, formatNumber, SUPPLIER_CATEGORIES } from '../../lib/format';
import type { BuyerRFQListItem, BuyerSupplierItem, PurchaseRequisition } from '../../types';
import { StatusBadge } from '../../components/StatusBadge';

export const BuyerRFQsPage: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const fromPR = (location.state as { fromPR?: PurchaseRequisition } | null)?.fromPR;

  const [rfqs, setRfqs] = useState<BuyerRFQListItem[]>([]);
  const [suppliers, setSuppliers] = useState<BuyerSupplierItem[]>([]);
  const [showForm, setShowForm] = useState<boolean>(Boolean(fromPR));
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const defaultDeadline = new Date(Date.now() + 7 * 86400 * 1000).toISOString().slice(0, 16);

  const [form, setForm] = useState({
    pr_id: fromPR?.id ?? (null as number | null),
    title: fromPR?.title || '',
    category: fromPR?.category || SUPPLIER_CATEGORIES[0],
    item_name: fromPR?.item_name || '',
    specifications: fromPR?.specifications || '',
    quantity: fromPR ? String(fromPR.quantity) : '500',
    unit: fromPR?.unit || 'thùng',
    delivery_location: fromPR?.delivery_location || '',
    quote_deadline: defaultDeadline,
    conditions: fromPR?.conditions || '',
    target_budget: fromPR?.target_budget ? String(fromPR.target_budget) : '',
    show_budget_to_suppliers: false,
    is_supplier_list_public: false,
  });
  const [selectedSupplierIds, setSelectedSupplierIds] = useState<number[]>([]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [r, s] = await Promise.all([
        apiRequest<BuyerRFQListItem[]>('/api/buyer/rfqs'),
        apiRequest<BuyerSupplierItem[]>('/api/buyer/suppliers'),
      ]);
      setRfqs(r);
      setSuppliers(s);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const toggleSupplier = (id: number) => {
    setSelectedSupplierIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiRequest<{ id: number; rfq_code: string }>('/api/buyer/rfqs', {
        method: 'POST',
        body: {
          pr_id: form.pr_id,
          title: form.title,
          category: form.category,
          item_name: form.item_name,
          specifications: form.specifications,
          quantity: Number(form.quantity),
          unit: form.unit,
          delivery_location: form.delivery_location,
          quote_deadline: new Date(form.quote_deadline).toISOString(),
          conditions: form.conditions || null,
          target_budget: form.target_budget ? Number(form.target_budget) : null,
          show_budget_to_suppliers: form.show_budget_to_suppliers,
          is_supplier_list_public: form.is_supplier_list_public,
          supplier_company_ids: selectedSupplierIds,
        },
      });
      navigate(`/buyer/rfqs/${res.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể phát hành RFQ.');
    } finally {
      setSubmitting(false);
    }
  };

  const matchingSuppliers = suppliers.filter((s) => s.category === form.category);
  const otherSuppliers = suppliers.filter((s) => s.category !== form.category);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0F2537]">Quản lý RFQ & Báo giá</h1>
          <p className="text-sm text-[#475569] mt-1">
            Phát hành RFQ riêng tư, mời nhà cung cấp, so sánh báo giá nhận được, chạy AI hỗ trợ phân tích và trình phê duyệt.
          </p>
        </div>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F2537] text-white hover:bg-[#193852] text-sm font-semibold"
        >
          <Plus className="w-4 h-4" /> Phát hành RFQ mới
        </button>
      </div>

      {error && <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#991B1B]">{error}</div>}

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-[#DCE2EA] p-6 shadow-xs space-y-5">
          <div className="flex items-center justify-between gap-2 border-b border-[#EEF2F6] pb-3">
            <div>
              <h2 className="text-base font-bold text-[#0F2537]">
                Phát hành Yêu cầu báo giá (RFQ Riêng tư) {fromPR ? `— Từ ${fromPR.pr_code}` : ''}
              </h2>
              <p className="text-xs text-[#475569] flex items-center gap-1 mt-0.5">
                <Lock className="w-3.5 h-3.5 text-[#1B56A8]" />
                Chỉ các Nhà cung cấp được chọn mời bên dưới mới xem được chi tiết RFQ này.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tiêu đề RFQ *</label>
              <input
                required
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nhóm hàng hóa *</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2 text-sm"
              >
                {SUPPLIER_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tên hàng hóa *</label>
              <input
                required
                type="text"
                value={form.item_name}
                onChange={(e) => setForm({ ...form, item_name: e.target.value })}
                className="w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Quy cách & Yêu cầu kỹ thuật *</label>
              <textarea
                required
                rows={2}
                value={form.specifications}
                onChange={(e) => setForm({ ...form, specifications: e.target.value })}
                className="w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Số lượng *</label>
                <input
                  required
                  type="number"
                  min={1}
                  value={form.quantity}
                  onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                  className="w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Đơn vị *</label>
                <input
                  required
                  type="text"
                  value={form.unit}
                  onChange={(e) => setForm({ ...form, unit: e.target.value })}
                  className="w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Thời hạn nhận báo giá *</label>
              <input
                required
                type="datetime-local"
                value={form.quote_deadline}
                onChange={(e) => setForm({ ...form, quote_deadline: e.target.value })}
                className="w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Địa điểm giao hàng *</label>
              <input
                required
                type="text"
                value={form.delivery_location}
                onChange={(e) => setForm({ ...form, delivery_location: e.target.value })}
                className="w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Ngân sách / Giá mục tiêu nội bộ (VNĐ)</label>
              <input
                type="number"
                min={0}
                value={form.target_budget}
                onChange={(e) => setForm({ ...form, target_budget: e.target.value })}
                placeholder="Ẩn mặc định với Supplier"
                className="w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Điều kiện liên quan</label>
              <textarea
                rows={2}
                value={form.conditions}
                onChange={(e) => setForm({ ...form, conditions: e.target.value })}
                className="w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm"
              />
            </div>
          </div>

          {/* Confidentiality Settings (Sections 3E & 5) */}
          <div className="bg-[#F8FAFC] rounded-xl border border-[#DCE2EA] p-4 space-y-2 text-xs text-slate-700">
            <p className="font-bold text-slate-800 uppercase">Thiết lập bảo mật báo giá</p>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.show_budget_to_suppliers}
                onChange={(e) => setForm({ ...form, show_budget_to_suppliers: e.target.checked })}
              />
              Cho phép hiển thị ngân sách mục tiêu cho Supplier (mặc định: <strong>Tắt / Bảo mật</strong>)
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.is_supplier_list_public}
                onChange={(e) => setForm({ ...form, is_supplier_list_public: e.target.checked })}
              />
              Công khai danh sách tên các Supplier được mời (mặc định: <strong>Tắt / Ẩn danh tính đối thủ</strong>; báo giá luôn luôn bảo mật)
            </label>
          </div>

          {/* Invite Matching Suppliers */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-800 uppercase">
                Chọn mời Nhà cung cấp phù hợp (đã chọn: {selectedSupplierIds.length})
              </label>
              {matchingSuppliers.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedSupplierIds(matchingSuppliers.map((s) => s.id))}
                  className="text-xs font-semibold text-[#1B56A8] hover:underline"
                >
                  Chọn tất cả NCC nhóm "{form.category}" ({matchingSuppliers.length})
                </button>
              )}
            </div>

            {suppliers.length === 0 ? (
              <p className="text-xs text-amber-700 bg-[#FFFBEB] p-3 rounded-lg border border-[#FDE68A]">
                Chưa có Nhà cung cấp nào đã được Admin xác minh. Bạn vẫn có thể tạo RFQ trước và mời NCC sau khi Admin duyệt.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {[...matchingSuppliers, ...otherSuppliers].map((s) => {
                  const checked = selectedSupplierIds.includes(s.id);
                  const isMatch = s.category === form.category;
                  return (
                    <button
                      type="button"
                      key={s.id}
                      onClick={() => toggleSupplier(s.id)}
                      className={`text-left p-3 rounded-xl border transition-all flex items-start gap-2.5 ${
                        checked ? 'border-[#1B56A8] bg-[#EFF6FF]' : 'border-[#DCE2EA] hover:border-[#CBD5E1] bg-white'
                      }`}
                    >
                      {checked ? (
                        <CheckSquare className="w-4 h-4 text-[#1B56A8] shrink-0 mt-0.5" />
                      ) : (
                        <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#0F2537] truncate">{s.name}</p>
                        <p className="text-[11px] text-[#475569] inline-flex items-center gap-1 flex-wrap">
                          <span>{s.category} {isMatch ? '• Phù hợp nhóm hàng' : ''}</span>
                          <span className="inline-flex items-center gap-0.5 text-[#92400E] font-medium num">
                            • <Star className="w-3 h-3 fill-[#D99B26] text-[#B4690E]" /> {s.metrics.rating}/5
                          </span>
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-xl border border-[#CBD5E1] text-sm text-slate-700"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-xl bg-[#0F2537] text-white text-sm font-semibold hover:bg-[#193852] disabled:opacity-50"
            >
              {submitting ? 'Đang phát hành...' : 'Phát hành RFQ & Gửi lời mời'}
            </button>
          </div>
        </form>
      )}

      {/* RFQ Table */}
      <div className="bg-white rounded-xl border border-[#DCE2EA] overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#475569]">Đang tải danh sách RFQ...</div>
        ) : rfqs.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#475569]">
            Doanh nghiệp bạn chưa phát hành RFQ nào. Bấm <strong>"Phát hành RFQ mới"</strong> để tạo yêu cầu báo giá đầu tiên.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F8FAFC] text-slate-600 text-xs uppercase border-b border-[#DCE2EA]">
                <tr>
                  <th className="px-4 py-3">Mã / Tiêu đề RFQ</th>
                  <th className="px-4 py-3">Hàng hóa & SL</th>
                  <th className="px-4 py-3">Hạn báo giá</th>
                  <th className="px-4 py-3 text-center">Mời / Báo giá</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-4 py-3 text-right">Chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F6]">
                {rfqs.map((r) => (
                  <tr key={r.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#1B56A8]">{r.rfq_code}</span>
                      </div>
                      <p className="font-semibold text-[#0F2537] mt-0.5">{r.title}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">
                      <p className="font-medium">{r.item_name}</p>
                      <p className="text-[#475569]">
                        {formatNumber(r.quantity)} {r.unit}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">{formatDateTime(r.quote_deadline)}</td>
                    <td className="px-4 py-3 text-center text-xs font-semibold">
                      <span className="text-slate-700">{r.invited_count} mời</span> /{' '}
                      <span className="text-[#1B56A8]">{r.quote_count} báo giá</span>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={r.status} namespace="rfq" />
                      {r.po_code && <span className="block font-mono text-[11px] text-[#1B56A8] mt-1">{r.po_code}</span>}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        to={`/buyer/rfqs/${r.id}`}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#EFF6FF] text-[#1B56A8] hover:bg-[#DBEAFE] text-xs font-semibold"
                      >
                        Mở RFQ <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
