import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, Lock, MapPin } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatDateTime, formatNumber, formatVND } from '../../lib/format';
import type { SupplierRFQItem } from '../../types';
import { StatusBadge } from '../../components/StatusBadge';

export const SupplierRFQsPage: React.FC = () => {
  const [rfqs, setRfqs] = useState<SupplierRFQItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<SupplierRFQItem[]>('/api/supplier/rfqs')
      .then(setRfqs)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0F2537]">Danh sách RFQ được mời tham gia</h1>
        <p className="text-sm text-[#475569] mt-1">
          Hiển thị duy nhất các yêu cầu báo giá (RFQ) mà Buyer mời trực tiếp doanh nghiệp của bạn.
        </p>
      </div>

      <div className="bg-[#F1F5F9] border border-[#DCE2EA] rounded-xl px-4 py-3 flex items-start gap-2 text-xs text-slate-700">
        <Lock className="w-4 h-4 text-[#1B56A8] shrink-0 mt-0.5" />
        <span>
          <strong>Chế độ bảo mật:</strong> Danh tính, báo giá của các nhà cung cấp cạnh tranh và ngân sách mục tiêu của Buyer được ẩn theo mặc định (trừ khi Buyer chủ động cho phép).
        </span>
      </div>

      {loading ? (
        <div className="p-8 text-center text-sm text-[#475569]">Đang tải danh sách RFQ...</div>
      ) : rfqs.length === 0 ? (
        <div className="bg-white rounded-xl border border-[#DCE2EA] p-10 text-center text-sm text-[#475569]">
          Doanh nghiệp bạn chưa được mời tham gia RFQ nào. Khi Buyer mời chào giá, RFQ sẽ xuất hiện tại đây.
        </div>
      ) : (
        <div className="space-y-4">
          {rfqs.map((r) => (
            <div key={r.id} className="bg-white rounded-xl border border-[#DCE2EA] p-5 shadow-xs space-y-3">
              <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-bold bg-[#EFF6FF] text-[#1B56A8] px-2 py-0.5 rounded">
                      {r.rfq_code}
                    </span>
                    <h2 className="font-bold text-[#0F2537]">{r.title}</h2>
                    <StatusBadge status={r.rfq_status} namespace="rfq" />
                  </div>
                  <p className="text-xs text-slate-600 mt-1">
                    Bên mời chào giá (Buyer): <strong>{r.buyer_company_name}</strong>
                  </p>
                </div>

                <Link
                  to={`/supplier/rfqs/${r.id}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F2537] hover:bg-[#193852] text-white text-xs font-semibold shrink-0"
                >
                  {r.my_quote ? 'Xem RFQ & Báo giá đã gửi' : 'Xem chi tiết & Gửi báo giá'} <ArrowRight className="w-4 h-4" />
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs bg-[#F8FAFC] p-3.5 rounded-xl border border-[#EEF2F6]">
                <div>
                  <span className="text-[#475569] block">Hàng hóa & Số lượng</span>
                  <strong className="text-[#0F2537]">
                    {r.item_name} ({formatNumber(r.quantity)} {r.unit})
                  </strong>
                </div>
                <div className="flex items-start gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="text-[#475569] block">Hạn nộp báo giá</span>
                    <strong className="text-[#0F2537]">{formatDateTime(r.quote_deadline)}</strong>
                  </div>
                </div>
                <div className="flex items-start gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#1B56A8] shrink-0 mt-0.5" />
                  <div>
                    <span className="text-[#475569] block">Địa điểm giao</span>
                    <span className="text-slate-800">{r.delivery_location}</span>
                  </div>
                </div>
              </div>

              {r.my_quote && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs border-t border-[#EEF2F6]">
                  <span className="text-slate-600">
                    Báo giá của bạn (<strong className="font-mono">{r.my_quote.quote_code}</strong>):{' '}
                    <strong className="text-[#1B56A8]">{formatVND(r.my_quote.total_price)}</strong> • Giao{' '}
                    {r.my_quote.delivery_days} ngày
                  </span>
                  <StatusBadge status={r.my_quote.status} />
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
