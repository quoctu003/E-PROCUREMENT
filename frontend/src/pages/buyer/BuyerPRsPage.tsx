import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Plus } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatDate, formatNumber, formatVND, SUPPLIER_CATEGORIES } from '../../lib/format';
import type { PurchaseRequisition } from '../../types';
import { StatusBadge } from '../../components/StatusBadge';

export const BuyerPRsPage: React.FC = () => {
  const [prs, setPrs] = useState<PurchaseRequisition[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  const [form, setForm] = useState({
    title: '',
    category: SUPPLIER_CATEGORIES[0],
    item_name: '',
    specifications: '',
    quantity: '500',
    unit: 'thùng',
    delivery_location: '',
    required_delivery_date: '',
    target_budget: '',
    conditions: '',
  });

  const loadPRs = async () => {
    setLoading(true);
    try {
      const data = await apiRequest<PurchaseRequisition[]>('/api/buyer/prs');
      setPrs(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPRs();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiRequest<{ id: number; pr_code: string; message: string }>('/api/buyer/prs', {
        method: 'POST',
        body: {
          title: form.title,
          category: form.category,
          item_name: form.item_name,
          specifications: form.specifications,
          quantity: Number(form.quantity),
          unit: form.unit,
          delivery_location: form.delivery_location,
          required_delivery_date: form.required_delivery_date ? new Date(form.required_delivery_date).toISOString() : null,
          target_budget: form.target_budget ? Number(form.target_budget) : null,
          conditions: form.conditions || null,
        },
      });
      setMsg(res.message);
      setShowForm(false);
      setForm({
        title: '',
        category: SUPPLIER_CATEGORIES[0],
        item_name: '',
        specifications: '',
        quantity: '100',
        unit: 'cái',
        delivery_location: '',
        required_delivery_date: '',
        target_budget: '',
        conditions: '',
      });
      await loadPRs();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tạo yêu cầu mua hàng.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0F2537]">Yêu cầu mua hàng (Purchase Requisition)</h1>
          <p className="text-sm text-[#475569] mt-1">
            Lập nhu cầu mua sắm nội bộ (tên hàng, quy cách, số lượng, địa điểm giao, ngân sách mục tiêu) và chuyển đổi thành RFQ.
          </p>
        </div>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F2537] text-white hover:bg-[#193852] text-sm font-semibold"
        >
          <Plus className="w-4 h-4" /> Tạo PR mới
        </button>
      </div>

      {msg && <div className="p-3.5 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-sm text-[#1B56A8]">{msg}</div>}
      {error && <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#991B1B]">{error}</div>}

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-[#DCE2EA] p-6 shadow-xs space-y-4">
          <h2 className="text-base font-bold text-[#0F2537]">Biểu mẫu tạo Yêu cầu mua hàng (PR)</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tiêu đề yêu cầu *</label>
              <input
                required
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Ví dụ: Yêu cầu mua 500 thùng carton đóng hàng"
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
              <label className="block text-xs font-semibold text-slate-700 mb-1">Quy cách kỹ thuật *</label>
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
                <label className="block text-xs font-semibold text-slate-700 mb-1">Đơn vị tính *</label>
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
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Ngân sách mục tiêu nội bộ (VNĐ — ẩn mặc định với Supplier)
              </label>
              <input
                type="number"
                min={0}
                value={form.target_budget}
                onChange={(e) => setForm({ ...form, target_budget: e.target.value })}
                placeholder="15000000"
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
              <label className="block text-xs font-semibold text-slate-700 mb-1">Ngày cần hàng dự kiến</label>
              <input
                type="date"
                value={form.required_delivery_date}
                onChange={(e) => setForm({ ...form, required_delivery_date: e.target.value })}
                className="w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Điều kiện liên quan (thanh toán, đóng gói, VAT...)</label>
              <textarea
                rows={2}
                value={form.conditions}
                onChange={(e) => setForm({ ...form, conditions: e.target.value })}
                className="w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm"
              />
            </div>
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
              {submitting ? 'Đang lưu...' : 'Lưu Yêu cầu mua hàng'}
            </button>
          </div>
        </form>
      )}

      {/* PR List */}
      <div className="bg-white rounded-xl border border-[#DCE2EA] overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#475569]">Đang tải danh sách PR...</div>
        ) : prs.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#475569]">
            Chưa có Yêu cầu mua hàng (PR) nào. Bấm <strong>"Tạo PR mới"</strong> để bắt đầu.
          </div>
        ) : (
          <div className="divide-y divide-[#EEF2F6]">
            {prs.map((pr) => (
              <div key={pr.id} className="p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-bold text-[#1B56A8] bg-[#EFF6FF] px-2 py-0.5 rounded">
                      {pr.pr_code}
                    </span>
                    <h3 className="font-bold text-[#0F2537]">{pr.title}</h3>
                    <StatusBadge status={pr.status} />
                  </div>
                  <p className="text-sm text-slate-700">
                    {pr.item_name} — <strong>{formatNumber(pr.quantity)} {pr.unit}</strong> • Nhóm: {pr.category}
                  </p>
                  <p className="text-xs text-[#475569]">
                    Giao tại: {pr.delivery_location} • Ngân sách nội bộ: <strong>{formatVND(pr.target_budget)}</strong> • Ngày tạo: {formatDate(pr.created_at)}
                  </p>
                </div>

                {pr.status === 'draft' && (
                  <button
                    onClick={() => navigate('/buyer/rfqs', { state: { fromPR: pr } })}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F2537] text-white text-xs font-semibold hover:bg-[#193852] shrink-0"
                  >
                    Phát hành RFQ từ PR này <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
