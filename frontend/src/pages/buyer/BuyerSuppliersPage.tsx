import React, { useCallback, useEffect, useState } from 'react';
import { Award, Building2, Download, Search, Star } from 'lucide-react';
import { apiRequest, downloadAttachment } from '../../lib/api';
import { formatDateTime, formatFileSize, SUPPLIER_CATEGORIES } from '../../lib/format';
import type { BuyerSupplierItem, FileAttachment } from '../../types';

export const BuyerSuppliersPage: React.FC = () => {
  const [suppliers, setSuppliers] = useState<BuyerSupplierItem[]>([]);
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [evalModal, setEvalModal] = useState<BuyerSupplierItem | null>(null);
  const [evalForm, setEvalForm] = useState({
    quality_score: 5,
    delivery_score: 5,
    service_score: 5,
    on_time_delivery: true,
    comment: '',
  });
  const [msg, setMsg] = useState<string | null>(null);

  const loadSuppliers = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest<BuyerSupplierItem[]>(
        `/api/buyer/suppliers?category=${encodeURIComponent(category)}&search=${encodeURIComponent(search)}`
      );
      setSuppliers(data);
    } finally {
      setLoading(false);
    }
  }, [category, search]);

  useEffect(() => {
    void loadSuppliers();
  }, [loadSuppliers]);

  const handleDownload = async (file: FileAttachment) => {
    try {
      await downloadAttachment(file.id, file.original_filename);
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Không tải được tài liệu.');
    }
  };

  const handleEvalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!evalModal) return;
    await apiRequest('/api/buyer/evaluations', {
      method: 'POST',
      body: {
        supplier_company_id: evalModal.id,
        ...evalForm,
      },
    });
    setMsg(`Đã lưu đánh giá cho nhà cung cấp "${evalModal.name}".`);
    setEvalModal(null);
    setEvalForm({ quality_score: 5, delivery_score: 5, service_score: 5, on_time_delivery: true, comment: '' });
    await loadSuppliers();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0F2537]">Quản lý Nhà cung cấp</h1>
        <p className="text-sm text-[#475569] mt-1">
          Tra cứu hồ sơ năng lực, nhóm hàng cung cấp, chứng nhận và lịch sử giao dịch / đánh giá các NCC đã được Admin xác minh.
        </p>
      </div>

      {msg && (
        <div className="p-3.5 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-sm text-[#1B56A8]">{msg}</div>
      )}

      <div className="flex flex-wrap gap-3 bg-white p-4 rounded-xl border border-[#DCE2EA]">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo tên NCC, sản phẩm, mã số thuế..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-[#CBD5E1] rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="text-sm border border-[#CBD5E1] rounded-lg px-3 py-2 bg-white"
        >
          <option value="all">Tất cả nhóm hàng</option>
          {SUPPLIER_CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="p-8 text-center text-sm text-[#475569]">Đang tải danh sách nhà cung cấp...</div>
      ) : suppliers.length === 0 ? (
        <div className="bg-white rounded-xl border border-[#DCE2EA] p-8 text-center text-sm text-[#475569]">
          Chưa có nhà cung cấp nào đã được Admin xác minh phù hợp bộ lọc.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {suppliers.map((s) => (
            <div key={s.id} className="bg-white rounded-xl border border-[#DCE2EA] p-5 shadow-xs space-y-3.5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <Building2 className="w-4 h-4 text-[#1B56A8]" />
                    <h2 className="font-bold text-[#0F2537]">{s.name}</h2>
                  </div>
                  <p className="text-xs text-[#475569] mt-0.5">
                    Nhóm hàng: <strong className="text-slate-700">{s.category}</strong> • MST: {s.tax_code}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] text-xs font-bold">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" /> {s.metrics.rating}/5
                  </div>
                  <p className="text-[11px] text-[#475569] mt-1">Đúng hạn: {s.metrics.on_time_rate}%</p>
                </div>
              </div>

              <div className="text-xs text-slate-700 space-y-1.5 bg-[#F8FAFC] rounded-lg p-3 border border-[#EEF2F6]">
                <p><strong>Sản phẩm/Dịch vụ:</strong> {s.products_services || '—'}</p>
                <p><strong>Năng lực:</strong> {s.capabilities || '—'}</p>
                <p><strong>Chứng nhận:</strong> {s.certifications_summary || '—'}</p>
                <p className="text-[#475569]">
                  Lịch sử đơn hoàn thành: <strong>{s.metrics.completed_orders}</strong> • PO với công ty bạn: <strong>{s.my_po_count}</strong>
                </p>
              </div>

              {s.certifications.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {s.certifications.map((f) => (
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

              {s.evaluations.length > 0 && (
                <div className="border-t border-[#EEF2F6] pt-2.5 space-y-1.5">
                  <p className="text-[11px] font-semibold text-[#475569] uppercase">Đánh giá gần đây của công ty bạn</p>
                  {s.evaluations.slice(0, 2).map((ev) => (
                    <div key={ev.id} className="text-xs bg-[#EFF6FF] border border-[#DBEAFE] rounded-lg p-2.5">
                      <span className="font-bold text-[#1B56A8]">{ev.overall_score}/5 sao</span> •{' '}
                      <span className="text-slate-600">{formatDateTime(ev.created_at)}</span>
                      {ev.comment && <p className="text-slate-700 mt-1">{ev.comment}</p>}
                    </div>
                  ))}
                </div>
              )}

              <div className="flex justify-between items-center pt-1 text-xs">
                <span className="text-[#475569]">Liên hệ: {s.contact_name} ({s.phone})</span>
                <button
                  onClick={() => setEvalModal(s)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] text-[#1B56A8] hover:bg-[#DBEAFE] font-semibold"
                >
                  <Award className="w-3.5 h-3.5" /> Đánh giá NCC
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Evaluation Modal */}
      {evalModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={handleEvalSubmit} className="bg-white rounded-xl border border-[#DCE2EA] max-w-md w-full p-6 space-y-4 shadow-xl">
            <h3 className="text-lg font-bold text-[#0F2537]">Đánh giá Nhà cung cấp</h3>
            <p className="text-sm text-slate-600">{evalModal.name}</p>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Chất lượng (1-5)</label>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={evalForm.quality_score}
                  onChange={(e) => setEvalForm({ ...evalForm, quality_score: Number(e.target.value) })}
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Giao hàng (1-5)</label>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={evalForm.delivery_score}
                  onChange={(e) => setEvalForm({ ...evalForm, delivery_score: Number(e.target.value) })}
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Dịch vụ (1-5)</label>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={evalForm.service_score}
                  onChange={(e) => setEvalForm({ ...evalForm, service_score: Number(e.target.value) })}
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-1.5 text-sm"
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={evalForm.on_time_delivery}
                onChange={(e) => setEvalForm({ ...evalForm, on_time_delivery: e.target.checked })}
              />
              Giao hàng đúng tiến độ cam kết
            </label>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nhận xét chi tiết</label>
              <textarea
                rows={3}
                value={evalForm.comment}
                onChange={(e) => setEvalForm({ ...evalForm, comment: e.target.value })}
                placeholder="Ghi nhận chất lượng hàng hóa, đóng gói, phản hồi của NCC..."
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEvalModal(null)}
                className="px-4 py-2 rounded-lg text-sm border border-[#CBD5E1] text-slate-700"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#0F2537] text-white hover:bg-[#193852]"
              >
                Lưu đánh giá
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
