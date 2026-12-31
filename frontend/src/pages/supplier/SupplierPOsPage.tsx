import React, { useEffect, useState } from 'react';
import { CheckCircle2, Eye, PackageCheck, Truck } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatDateTime, formatNumber, formatVND } from '../../lib/format';
import type { PurchaseOrder } from '../../types';
import { StatusBadge } from '../../components/StatusBadge';
import { POPrintableModal } from '../../components/POPrintableModal';

export const SupplierPOsPage: React.FC = () => {
  const [pos, setPos] = useState<PurchaseOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPO, setSelectedPO] = useState<PurchaseOrder | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const loadPOs = async () => {
    setLoading(true);
    try {
      const data = await apiRequest<PurchaseOrder[]>('/api/supplier/pos');
      setPos(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPOs();
  }, []);

  const updateStatus = async (po: PurchaseOrder, nextStatus: string) => {
    setMsg(null);
    setErr(null);
    try {
      const res = await apiRequest<{ message: string }>(`/api/supplier/pos/${po.id}/status`, {
        method: 'PATCH',
        body: { status: nextStatus },
      });
      setMsg(res.message);
      await loadPOs();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Cập nhật trạng thái thất bại.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0F2537]">Đơn đặt hàng (PO) nhận được</h1>
        <p className="text-sm text-[#475569] mt-1">
          Danh sách các đơn đặt hàng (PO) khi báo giá của doanh nghiệp bạn được Buyer phê duyệt và phát hành.
        </p>
      </div>

      {msg && <div className="p-3.5 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-sm text-[#1B56A8]">{msg}</div>}
      {err && <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#991B1B]">{err}</div>}

      <div className="bg-white rounded-xl border border-[#DCE2EA] overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#475569]">Đang tải danh sách PO...</div>
        ) : pos.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#475569]">
            Bạn chưa nhận được Đơn đặt hàng (PO) nào.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F8FAFC] text-slate-600 text-xs uppercase border-b border-[#DCE2EA]">
                <tr>
                  <th className="px-3 py-3 whitespace-nowrap">Số PO</th>
                  <th className="px-3 py-3">Bên mua & Hàng hóa</th>
                  <th className="px-3 py-3 text-right whitespace-nowrap">Tổng giá trị</th>
                  <th className="px-3 py-3 whitespace-nowrap">Trạng thái</th>
                  <th className="px-3 py-3 text-right whitespace-nowrap">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F6]">
                {pos.map((po) => (
                  <tr key={po.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-3 py-3 whitespace-nowrap">
                      <span className="font-mono font-bold text-[#1B56A8]">{po.po_code}</span>
                      <span className="block text-xs text-[#475569]">{formatDateTime(po.issued_at)}</span>
                    </td>
                    <td className="px-3 py-3 text-xs">
                      <p className="font-semibold text-[#0F2537]">{po.buyer_company_name}</p>
                      <p className="text-slate-700 mt-0.5">
                        {po.item_name} ({formatNumber(po.quantity)} {po.unit} • Giao {po.delivery_days} ngày)
                      </p>
                      <p className="text-[#475569] mt-0.5 line-clamp-1">{po.delivery_location}</p>
                    </td>
                    <td className="px-3 py-3 text-right font-bold text-[#0F2537] whitespace-nowrap">
                      {formatVND(po.total_amount)}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap"><StatusBadge status={po.status} /></td>
                    <td className="px-3 py-3 text-right">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        <button
                          onClick={() => setSelectedPO(po)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#EFF6FF] text-[#1B56A8] hover:bg-[#DBEAFE] text-xs font-semibold whitespace-nowrap"
                        >
                          <Eye className="w-3.5 h-3.5" /> Xem / In PO
                        </button>
                        {po.status === 'issued' && (
                          <button
                            onClick={() => updateStatus(po, 'confirmed')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0F2537] text-white hover:bg-[#193852] text-xs font-semibold whitespace-nowrap"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Xác nhận PO
                          </button>
                        )}
                        {po.status === 'confirmed' && (
                          <button
                            onClick={() => updateStatus(po, 'in_delivery')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-600 text-white hover:bg-amber-700 text-xs font-semibold whitespace-nowrap"
                          >
                            <Truck className="w-3.5 h-3.5" /> Đang giao hàng
                          </button>
                        )}
                        {po.status === 'in_delivery' && (
                          <button
                            onClick={() => updateStatus(po, 'delivered')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-600 text-white hover:bg-teal-700 text-xs font-semibold whitespace-nowrap"
                          >
                            <PackageCheck className="w-3.5 h-3.5" /> Đã giao hàng
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <POPrintableModal po={selectedPO} onClose={() => setSelectedPO(null)} />
    </div>
  );
};
