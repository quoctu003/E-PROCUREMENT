import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, ExternalLink } from 'lucide-react';
import { apiRequest, downloadAttachment } from '../../lib/api';
import { formatDate, formatDateTime, formatNumber, formatVND } from '../../lib/format';
import type { FileAttachment } from '../../types';
import { StatusBadge } from '../../components/StatusBadge';

interface SupplierQuoteRow {
  id: number;
  quote_code: string;
  rfq_id: number;
  rfq_code: string | null;
  rfq_title: string | null;
  item_name: string | null;
  unit: string | null;
  buyer_company_name: string | null;
  unit_price: number;
  quantity: number;
  total_price: number;
  delivery_days: number;
  payment_terms: string;
  valid_until: string;
  notes: string | null;
  status: 'submitted' | 'under_review' | 'selected' | 'not_selected';
  attachments: FileAttachment[];
  created_at: string;
}

export const SupplierQuotesPage: React.FC = () => {
  const [quotes, setQuotes] = useState<SupplierQuoteRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<SupplierQuoteRow[]>('/api/supplier/quotes')
      .then(setQuotes)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0F2537]">Lịch sử báo giá đã gửi</h1>
        <p className="text-sm text-[#475569] mt-1">
          Theo dõi toàn bộ báo giá do doanh nghiệp bạn gửi và trạng thái xử lý: Đã gửi / Đang xem xét / Được chọn / Không được chọn.
        </p>
      </div>

      <div className="bg-white rounded-xl border border-[#DCE2EA] overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#475569]">Đang tải lịch sử báo giá...</div>
        ) : quotes.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#475569]">
            Bạn chưa gửi báo giá nào. Hãy vào mục <strong>RFQ được mời</strong> để xem yêu cầu và gửi báo giá.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F8FAFC] text-slate-600 text-xs uppercase border-b border-[#DCE2EA]">
                <tr>
                  <th className="px-4 py-3">Mã BG / RFQ</th>
                  <th className="px-4 py-3">Bên mua & Hàng hóa</th>
                  <th className="px-4 py-3 text-right">Tổng giá chào</th>
                  <th className="px-4 py-3">Giao hàng & Thanh toán</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-4 py-3 text-right">Chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F6]">
                {quotes.map((q) => (
                  <tr key={q.id} className={q.status === 'selected' ? 'bg-[#EFF6FF]/60' : 'hover:bg-[#F8FAFC]'}>
                    <td className="px-4 py-3">
                      <span className="font-mono font-bold text-[#1B56A8]">{q.quote_code}</span>
                      <span className="block font-mono text-xs text-[#475569]">{q.rfq_code}</span>
                      <span className="block text-[11px] text-slate-400">{formatDateTime(q.created_at)}</span>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <p className="font-bold text-[#0F2537]">{q.buyer_company_name}</p>
                      <p className="text-slate-700 mt-0.5">
                        {q.item_name} ({formatNumber(q.quantity)} {q.unit})
                      </p>
                      {q.attachments.length > 0 && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {q.attachments.map((f) => (
                            <button
                              key={f.id}
                              onClick={() => downloadAttachment(f.id, f.original_filename)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#EFF6FF] text-[#1B56A8] text-[11px]"
                            >
                              <Download className="w-3 h-3" /> {f.original_filename}
                            </button>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <span className="font-bold text-[#0F2537]">{formatVND(q.total_price)}</span>
                      <span className="block text-[11px] text-[#475569]">Đơn giá: {formatVND(q.unit_price)}</span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">
                      <p>Giao {q.delivery_days} ngày • {q.payment_terms}</p>
                      <p className="text-slate-400">Hiệu lực đến: {formatDate(q.valid_until)}</p>
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={q.status} /></td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        to={`/supplier/rfqs/${q.rfq_id}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B56A8] hover:underline"
                      >
                        Mở RFQ <ExternalLink className="w-3.5 h-3.5" />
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
