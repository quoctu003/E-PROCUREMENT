import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, FileSpreadsheet, FileText, Lock, PackageCheck, Trophy } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatVND } from '../../lib/format';

interface SupplierDashboardData {
  kpis: {
    invited_rfqs: number;
    pending_quote_invitations: number;
    total_quotes: number;
    quotes_submitted: number;
    quotes_under_review: number;
    quotes_selected: number;
    quotes_not_selected: number;
    total_pos: number;
    total_won_value: number;
  };
  has_demo_data: boolean;
}

export const SupplierDashboardPage: React.FC = () => {
  const [data, setData] = useState<SupplierDashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<SupplierDashboardData>('/api/supplier/dashboard')
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="p-8 text-center text-sm text-[#475569]">Đang tải tổng quan Nhà cung cấp...</div>;
  if (!data) return null;

  const { kpis } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0F2537]">Tổng quan Nhà cung cấp (Supplier)</h1>
          <p className="text-sm text-[#475569] mt-1">
            Theo dõi các RFQ được mời, trạng thái báo giá đã gửi và đơn đặt hàng (PO) được trao.
          </p>
        </div>
        <Link
          to="/supplier/rfqs"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F2537] text-white hover:bg-[#193852] text-sm font-semibold"
        >
          Xem RFQ được mời <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      <div className="bg-[#EFF6FF] border border-[#BFDBFE] rounded-xl px-4 py-3 flex items-start gap-2.5 text-xs text-[#1B56A8]">
        <Lock className="w-4 h-4 text-[#1B56A8] shrink-0 mt-0.5" />
        <p>
          <strong>Bảo mật chào giá:</strong> Bạn chỉ nhìn thấy các RFQ được Buyer mời trực tiếp và báo giá do chính doanh nghiệp bạn gửi. Mọi báo giá đều được bảo mật tuyệt đối trước các nhà cung cấp cạnh tranh.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-[#DCE2EA] p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#475569] uppercase">RFQ được mời</span>
            <FileSpreadsheet className="w-5 h-5 text-[#1B56A8]" />
          </div>
          <p className="text-3xl font-bold text-[#0F2537] mt-2">{kpis.invited_rfqs}</p>
          <p className="text-xs text-amber-700 mt-1 font-medium">{kpis.pending_quote_invitations} RFQ chưa báo giá</p>
        </div>

        <div className="bg-white rounded-xl border border-[#DCE2EA] p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#475569] uppercase">Báo giá đã gửi</span>
            <FileText className="w-5 h-5 text-[#1D4472]" />
          </div>
          <p className="text-3xl font-bold text-[#0F2537] mt-2">{kpis.total_quotes}</p>
          <p className="text-xs text-[#475569] mt-1">
            {kpis.quotes_submitted} Đã gửi • {kpis.quotes_under_review} Đang xem xét
          </p>
        </div>

        <div className="bg-white rounded-xl border border-[#DCE2EA] p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#475569] uppercase">Báo giá được chọn</span>
            <Trophy className="w-5 h-5 text-[#1B56A8]" />
          </div>
          <p className="text-3xl font-bold text-[#1B56A8] mt-2">{kpis.quotes_selected}</p>
          <p className="text-xs text-[#475569] mt-1">{kpis.quotes_not_selected} Không được chọn</p>
        </div>

        <div className="bg-white rounded-xl border border-[#DCE2EA] p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#475569] uppercase">PO nhận được</span>
            <PackageCheck className="w-5 h-5 text-[#1B56A8]" />
          </div>
          <p className="text-2xl font-bold text-[#1B56A8] mt-2">{formatVND(kpis.total_won_value)}</p>
          <p className="text-xs text-[#475569] mt-1">{kpis.total_pos} đơn hàng PO</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link to="/supplier/rfqs" className="bg-white p-5 rounded-xl border border-[#DCE2EA] hover:border-blue-400 transition-colors">
          <h2 className="font-bold text-[#0F2537]">1. Xem RFQ được mời</h2>
          <p className="text-xs text-[#475569] mt-1">Kiểm tra quy cách hàng hóa, hạn nộp, trao đổi làm rõ và nộp báo giá chính thức.</p>
        </Link>
        <Link to="/supplier/quotes" className="bg-white p-5 rounded-xl border border-[#DCE2EA] hover:border-blue-400 transition-colors">
          <h2 className="font-bold text-[#0F2537]">2. Lịch sử báo giá</h2>
          <p className="text-xs text-[#475569] mt-1">Theo dõi trạng thái: Đã gửi / Đang xem xét / Được chọn / Không được chọn.</p>
        </Link>
        <Link to="/supplier/pos" className="bg-white p-5 rounded-xl border border-[#DCE2EA] hover:border-blue-400 transition-colors">
          <h2 className="font-bold text-[#0F2537]">3. Đơn đặt hàng (PO)</h2>
          <p className="text-xs text-[#475569] mt-1">Xem chứng từ PO nhận được, xác nhận đơn và cập nhật tiến độ giao hàng.</p>
        </Link>
      </div>
    </div>
  );
};
