import React from 'react';
import { FileText, Info, Printer, X } from 'lucide-react';
import type { PurchaseOrder } from '../types';
import { formatDateTime, formatNumber, formatVND } from '../lib/format';
import { StatusBadge } from './StatusBadge';

interface POPrintableModalProps {
  po: PurchaseOrder | null;
  onClose: () => void;
}

export const POPrintableModal: React.FC<POPrintableModalProps> = ({ po, onClose }) => {
  if (!po) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2537]/55 p-4 backdrop-blur-[2px]">
      <div className="bg-white rounded-2xl border border-[#DFDDD6] shadow-2xl max-w-3xl w-full max-h-[92vh] overflow-y-auto">
        <div className="no-print sticky top-0 bg-[#F8FAFC] border-b border-[#DCE2EA] px-6 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#1B56A8]" />
            <h2 className="text-[15px] font-bold text-[#0F2537]">
              Đơn Đặt Hàng (PO) — <span className="font-mono">{po.po_code}</span>
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[12.5px] font-semibold bg-[#0F2537] text-white rounded-md hover:bg-[#193852]"
            >
              <Printer className="w-3.5 h-3.5" /> In / Xuất PDF
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-md text-[#64748B] hover:bg-[#E2E8F0]"
              aria-label="Đóng"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 border-b border-[#DCE2EA] pb-5">
            <div>
              <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#1B56A8]">
                VietProcure B2B • Chứng từ đặt hàng chính thức
              </p>
              <h1 className="text-[22px] font-bold text-[#0F2537] mt-1 tracking-tight">
                ĐƠN ĐẶT HÀNG (PURCHASE ORDER)
              </h1>
              <p className="text-[12.5px] text-[#475569] mt-1.5">
                Số PO: <strong className="font-mono text-[#0F2537]">{po.po_code}</strong> • Tham chiếu RFQ:{' '}
                <strong className="font-mono text-[#0F2537]">{po.rfq_code || '—'}</strong> • Báo giá:{' '}
                <strong className="font-mono text-[#0F2537]">{po.quote_code || '—'}</strong>
              </p>
            </div>
            <div className="text-left sm:text-right space-y-1">
              <StatusBadge status={po.status} />
              <p className="text-[11.5px] text-[#64748B] num">Ngày phát hành: {formatDateTime(po.issued_at)}</p>
              {po.issued_by_name && <p className="text-[11.5px] text-[#64748B]">Người phát hành: {po.issued_by_name}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[13px]">
            <div className="bg-[#F8FAFC] rounded-xl p-4 border border-[#E2E8F0]">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] mb-1.5">Bên mua (Buyer)</p>
              <p className="font-bold text-[#0F2537]">{po.buyer_company_name}</p>
              {po.buyer_tax_code && <p className="text-[#4A505C] mt-0.5 font-mono text-[12px]">MST: {po.buyer_tax_code}</p>}
              {po.buyer_address && <p className="text-[#475569] mt-0.5">{po.buyer_address}</p>}
              {po.buyer_contact && <p className="text-[#475569] mt-0.5">Liên hệ: {po.buyer_contact} ({po.buyer_phone})</p>}
            </div>
            <div className="bg-[#F8FAFC] rounded-xl p-4 border border-[#E2E8F0]">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] mb-1.5">Nhà cung cấp (Supplier)</p>
              <p className="font-bold text-[#0F2537]">{po.supplier_company_name}</p>
              {po.supplier_tax_code && <p className="text-[#4A505C] mt-0.5 font-mono text-[12px]">MST: {po.supplier_tax_code}</p>}
              {po.supplier_address && <p className="text-[#475569] mt-0.5">{po.supplier_address}</p>}
            </div>
          </div>

          <div className="overflow-x-auto border border-[#DCE2EA] rounded-xl">
            <table className="w-full text-[13.5px] text-left">
              <thead className="bg-[#F8FAFC] text-[#525866] text-[11.5px] uppercase tracking-wider border-b border-[#DCE2EA]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Tên hàng hóa & Quy cách</th>
                  <th className="px-4 py-3 font-semibold text-right">Số lượng</th>
                  <th className="px-4 py-3 font-semibold text-right">Đơn giá</th>
                  <th className="px-4 py-3 font-semibold text-right">Thành tiền</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F6]">
                <tr>
                  <td className="px-4 py-3.5">
                    <p className="font-semibold text-[#0F2537]">{po.item_name}</p>
                    <p className="text-[12px] text-[#475569] mt-1 whitespace-pre-line leading-relaxed">{po.specifications}</p>
                  </td>
                  <td className="px-4 py-3.5 text-right whitespace-nowrap num">
                    {formatNumber(po.quantity)} {po.unit}
                  </td>
                  <td className="px-4 py-3.5 text-right whitespace-nowrap num">{formatVND(po.unit_price)}</td>
                  <td className="px-4 py-3.5 text-right font-bold text-[#0F2537] whitespace-nowrap num">
                    {formatVND(po.total_amount)}
                  </td>
                </tr>
              </tbody>
              <tfoot className="bg-[#EFF6FF] border-t border-[#BFDBFE]">
                <tr>
                  <td colSpan={3} className="px-4 py-3 font-bold text-right text-[#0F2537] text-[12.5px] uppercase tracking-wide">
                    Tổng giá trị đơn đặt hàng
                  </td>
                  <td className="px-4 py-3 font-bold text-right text-[#1B56A8] text-[16px] whitespace-nowrap num">
                    {formatVND(po.total_amount)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[13px]">
            <div className="space-y-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Địa điểm giao hàng</p>
              <p className="text-[#2E3440]">{po.delivery_location}</p>
            </div>
            <div className="space-y-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Thời gian giao hàng cam kết</p>
              <p className="text-[#2E3440] num">{po.delivery_days} ngày kể từ ngày phát hành PO</p>
            </div>
            <div className="space-y-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Điều khoản thanh toán</p>
              <p className="text-[#2E3440]">{po.payment_terms}</p>
            </div>
            {po.notes && (
              <div className="space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Ghi chú & Điều kiện</p>
                <p className="text-[#2E3440] whitespace-pre-line">{po.notes}</p>
              </div>
            )}
          </div>

          <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-3.5 flex items-start gap-2.5 text-[12px] text-[#475569]">
            <Info className="w-4 h-4 text-[#64748B] shrink-0 mt-0.5" />
            <p>
              <strong>Lưu ý hệ thống:</strong> Chứng từ PO được phát hành nội bộ trên nền tảng (chưa tích hợp trực tiếp hệ thống ERP, chữ ký số hay cổng thanh toán ngân hàng).
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
