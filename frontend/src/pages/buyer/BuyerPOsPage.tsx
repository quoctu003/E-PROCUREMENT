import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, Eye, Info } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatDateTime, formatNumber, formatVND } from '../../lib/format';
import type { PurchaseOrder } from '../../types';
import { StatusBadge } from '../../components/StatusBadge';
import { POPrintableModal } from '../../components/POPrintableModal';

export const BuyerPOsPage: React.FC = () => {
  const [pos, setPos] = useState<PurchaseOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPO, setSelectedPO] = useState<PurchaseOrder | null>(null);
  const [evalPO, setEvalPO] = useState<PurchaseOrder | null>(null);
  const [evalForm, setEvalForm] = useState({
    quality_score: 5,
    delivery_score: 5,
    service_score: 5,
    on_time_delivery: true,
    comment: '',
  });
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadPOs = async () => {
    setLoading(true);
    try {
      const data = await apiRequest<PurchaseOrder[]>('/api/buyer/pos');
      setPos(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPOs();
  }, []);

  const handleMarkCompleted = async (po: PurchaseOrder) => {
    const res = await apiRequest<{ message: string }>(`/api/buyer/pos/${po.id}/status`, {
      method: 'PATCH',
      body: { status: 'completed' },
    });
    setFeedback(res.message);
    await loadPOs();
  };

  const handleEvalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!evalPO || !evalPO.supplier_company_id) return;
    await apiRequest('/api/buyer/evaluations', {
      method: 'POST',
      body: {
        po_id: evalPO.id,
        supplier_company_id: evalPO.supplier_company_id,
        ...evalForm,
      },
    });
    setFeedback(`Đã lưu đánh giá nhà cung cấp "${evalPO.supplier_company_name}" cho đơn ${evalPO.po_code}.`);
    setEvalPO(null);
    setEvalForm({ quality_score: 5, delivery_score: 5, service_score: 5, on_time_delivery: true, comment: '' });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0F2537]">Đơn đặt hàng (Purchase Orders)</h1>
        <p className="text-sm text-[#475569] mt-1">
          Quản lý các PO đã phát hành sau khi báo giá được phê duyệt, theo dõi tiến độ giao hàng từ Nhà cung cấp.
        </p>
      </div>

      <div className="bg-[#F1F5F9] border border-[#DCE2EA] rounded-xl px-4 py-3 flex items-start gap-2 text-xs text-slate-700">
        <Info className="w-4 h-4 text-[#475569] shrink-0 mt-0.5" />
        <span>
          <strong>Prototype Notice:</strong> Chức năng phát hành và quản lý PO đang mô phỏng quy trình nội bộ, chưa tích hợp trực tiếp hệ thống ERP thực tế, chữ ký số hay cổng thanh toán ngân hàng.
        </span>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-sm text-[#1B56A8]">{feedback}</div>
      )}

      <div className="bg-white rounded-xl border border-[#DCE2EA] overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#475569]">Đang tải danh sách PO...</div>
        ) : pos.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#475569]">
            Chưa có Đơn đặt hàng (PO) nào. Sau khi phê duyệt báo giá trong chi tiết RFQ, Người có thẩm quyền có thể phát hành PO.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F8FAFC] text-slate-600 text-xs uppercase border-b border-[#DCE2EA]">
                <tr>
                  <th className="px-4 py-3">Số PO / RFQ</th>
                  <th className="px-4 py-3">Nhà cung cấp</th>
                  <th className="px-4 py-3">Hàng hóa</th>
                  <th className="px-4 py-3 text-right">Tổng giá trị</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-4 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F6]">
                {pos.map((po) => (
                  <tr key={po.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3">
                      <span className="font-mono font-bold text-[#1B56A8]">{po.po_code}</span>
                      <span className="block text-xs text-[#475569]">
                        {po.rfq_code} • {formatDateTime(po.issued_at)}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-medium text-[#0F2537]">{po.supplier_company_name}</td>
                    <td className="px-4 py-3 text-xs text-slate-700">
                      <p className="font-semibold">{po.item_name}</p>
                      <p className="text-[#475569]">
                        {formatNumber(po.quantity)} {po.unit} • Giao {po.delivery_days} ngày
                      </p>
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-[#0F2537] whitespace-nowrap">
                      {formatVND(po.total_amount)}
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={po.status} /></td>
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                      <button
                        onClick={() => setSelectedPO(po)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#EFF6FF] text-[#1B56A8] hover:bg-[#DBEAFE] text-xs font-semibold"
                      >
                        <Eye className="w-3.5 h-3.5" /> Xem / In PO
                      </button>
                      {po.status === 'delivered' && (
                        <button
                          onClick={() => handleMarkCompleted(po)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-[#0F2537] text-white hover:bg-[#193852] text-xs font-semibold"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Nghiệm thu xong
                        </button>
                      )}
                      {(po.status === 'delivered' || po.status === 'completed') && po.supplier_company_id && (
                        <button
                          onClick={() => setEvalPO(po)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-[#CBD5E1] bg-white text-[#0F2537] hover:bg-[#F8FAFC] text-xs font-semibold"
                        >
                          <Award className="w-3.5 h-3.5 text-[#1B56A8]" /> Đánh giá NCC
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {evalPO && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/55 p-4">
          <form onSubmit={handleEvalSubmit} className="bg-white rounded-xl border border-[#DCE2EA] max-w-md w-full p-6 space-y-4 shadow-xl">
            <div>
              <h3 className="text-[16px] font-bold text-[#0F2537]">Đánh giá Nhà cung cấp sau đơn hàng</h3>
              <p className="text-[13px] text-[#475569] mt-0.5">
                {evalPO.supplier_company_name} • <span className="font-mono">{evalPO.po_code}</span>
              </p>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">Chất lượng (1-5)</label>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={evalForm.quality_score}
                  onChange={(e) => setEvalForm({ ...evalForm, quality_score: Number(e.target.value) })}
                  className="w-full rounded-md border border-[#CBD5E1] px-3 py-1.5 text-sm num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">Giao hàng (1-5)</label>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={evalForm.delivery_score}
                  onChange={(e) => setEvalForm({ ...evalForm, delivery_score: Number(e.target.value) })}
                  className="w-full rounded-md border border-[#CBD5E1] px-3 py-1.5 text-sm num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">Dịch vụ (1-5)</label>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={evalForm.service_score}
                  onChange={(e) => setEvalForm({ ...evalForm, service_score: Number(e.target.value) })}
                  className="w-full rounded-md border border-[#CBD5E1] px-3 py-1.5 text-sm num"
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm text-[#334155]">
              <input
                type="checkbox"
                checked={evalForm.on_time_delivery}
                onChange={(e) => setEvalForm({ ...evalForm, on_time_delivery: e.target.checked })}
              />
              Giao hàng đúng tiến độ cam kết
            </label>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">Nhận xét thực tế</label>
              <textarea
                rows={3}
                value={evalForm.comment}
                onChange={(e) => setEvalForm({ ...evalForm, comment: e.target.value })}
                placeholder="Ghi nhận chất lượng hàng hóa, chứng từ và phối hợp giao hàng..."
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEvalPO(null)}
                className="px-4 py-2 rounded-md text-sm border border-[#CBD5E1] text-[#334155]"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-md text-sm font-semibold bg-[#0F2537] text-white hover:bg-[#193852]"
              >
                Lưu đánh giá
              </button>
            </div>
          </form>
        </div>
      )}

      <POPrintableModal po={selectedPO} onClose={() => setSelectedPO(null)} />
    </div>
  );
};
