import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  Clock,
  Download,
  FileSpreadsheet,
  Info,
  PackageCheck,
  Percent,
  PlusCircle,
  TrendingUp,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatVND } from '../../lib/format';

interface BuyerDashboardResponse {
  kpis: {
    total_prs: number;
    total_rfqs: number;
    total_invitations: number;
    total_quotes_received: number;
    supplier_response_rate: number;
    pending_approvals: number;
    total_pos: number;
    total_purchase_value: number;
    avg_processing_hours: number | null;
  };
  charts: {
    rfq_by_status: Array<{ status: string; label: string; count: number }>;
    po_by_status: Array<{ status: string; label: string; count: number }>;
    rfq_response_chart: Array<{ rfq_code: string; title: string; invited: number; quoted: number }>;
    spend_by_supplier: Array<{ supplier_name: string; total_amount: number }>;
  };
  data_source_notice: string;
  has_demo_data: boolean;
}

const PIE_COLORS = ['#0F2537', '#1B56A8', '#0891B2', '#059669', '#D97706', '#64748B'];

export const BuyerDashboardPage: React.FC = () => {
  const [data, setData] = useState<BuyerDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<BuyerDashboardResponse>('/api/buyer/dashboard')
      .then(setData)
      .catch((e) => setError(e instanceof Error ? e.message : 'Không tải được dữ liệu báo cáo.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="p-8 text-center text-sm text-[#475569]">Đang tải Dashboard & Báo cáo...</div>;
  if (error || !data) return <div className="p-4 rounded-xl bg-[#FEF2F2] text-[#991B1B] text-sm">{error}</div>;

  const { kpis, charts } = data;
  const nonZeroRfqStatus = charts.rfq_by_status.filter((x) => x.count > 0);

  const exportCsvReport = () => {
    const rows: string[][] = [
      ['BÁO CÁO TỔNG HỢP THU MUA DOANH NGHIỆP'],
      ['Chỉ số', 'Giá trị'],
      ['Tổng yêu cầu mua hàng (PR)', String(kpis.total_prs)],
      ['Tổng số RFQ', String(kpis.total_rfqs)],
      ['Tổng lượt mời NCC', String(kpis.total_invitations)],
      ['Tổng báo giá nhận được', String(kpis.total_quotes_received)],
      ['Tỷ lệ NCC phản hồi (%)', `${kpis.supplier_response_rate}%`],
      ['Đề xuất chờ phê duyệt', String(kpis.pending_approvals)],
      ['Tổng số PO đã phát hành', String(kpis.total_pos)],
      ['Tổng giá trị mua hàng (VNĐ)', String(kpis.total_purchase_value)],
      ['Thời gian xử lý trung bình (giờ)', kpis.avg_processing_hours !== null ? String(kpis.avg_processing_hours) : 'Chưa có'],
      [],
      ['CHI TIẾT PHẢN HỒI THEO RFQ'],
      ['Mã RFQ', 'Tiêu đề', 'NCC được mời', 'Báo giá nhận được'],
      ...charts.rfq_response_chart.map((r) => [r.rfq_code, r.title, String(r.invited), String(r.quoted)]),
      [],
      ['GIÁ TRỊ PO THEO NHÀ CUNG CẤP'],
      ['Nhà cung cấp', 'Tổng giá trị (VNĐ)'],
      ...charts.spend_by_supplier.map((s) => [s.supplier_name, String(s.total_amount)]),
    ];
    const csv = '\uFEFF' + rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Bao_cao_thu_mua_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F2537]">Dashboard & Báo cáo Thu mua</h1>
          <p className="text-sm text-[#475569] mt-1">
            Theo dõi tổng quan RFQ, tỷ lệ nhà cung cấp phản hồi, phê duyệt, đơn đặt hàng (PO) và giá trị mua hàng.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={exportCsvReport}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[#CBD5E1] bg-white text-[#0F2537] hover:bg-[#F8FAFC] text-[13px] font-semibold"
          >
            <Download className="w-4 h-4" /> Xuất báo cáo CSV
          </button>
          <Link
            to="/buyer/prs"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[#CBD5E1] bg-white text-[#0F2537] hover:bg-[#F8FAFC] text-[13px] font-semibold"
          >
            <PlusCircle className="w-4 h-4" /> Tạo PR
          </Link>
          <Link
            to="/buyer/rfqs"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#0F2537] text-white hover:bg-[#193852] text-[13px] font-semibold"
          >
            Quản lý RFQ <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>

      <div className="bg-[#F8FAFC] border border-[#DCE2EA] rounded-xl px-4 py-3 flex items-start gap-2.5 text-[12.5px] text-[#334155]">
        <Info className="w-4 h-4 text-[#1B56A8] shrink-0 mt-0.5" />
        <p>
          <strong className="text-[#0F2537]">Nguồn dữ liệu:</strong> {data.data_source_notice}
        </p>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-[#DCE2EA] p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11.5px] font-semibold text-[#64748B] uppercase tracking-wider">Tổng số RFQ</span>
            <FileSpreadsheet className="w-4 h-4 text-[#1B56A8]" strokeWidth={1.8} />
          </div>
          <p className="text-[30px] font-bold text-[#0F2537] mt-2 num leading-none">{kpis.total_rfqs}</p>
          <p className="text-[12px] text-[#64748B] mt-2 num">
            {kpis.total_prs} yêu cầu mua hàng (PR) • {kpis.pending_approvals} chờ phê duyệt
          </p>
        </div>

        <div className="bg-white rounded-xl border border-[#DCE2EA] p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11.5px] font-semibold text-[#64748B] uppercase tracking-wider">Tỷ lệ NCC phản hồi</span>
            <Percent className="w-4 h-4 text-[#1D4472]" strokeWidth={1.8} />
          </div>
          <p className="text-[30px] font-bold text-[#1D4472] mt-2 num leading-none">{kpis.supplier_response_rate}%</p>
          <p className="text-[12px] text-[#64748B] mt-2 num">
            {kpis.total_quotes_received} báo giá nhận được / {kpis.total_invitations} lượt mời NCC
          </p>
        </div>

        <div className="bg-white rounded-xl border border-[#DCE2EA] p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11.5px] font-semibold text-[#64748B] uppercase tracking-wider">Giá trị mua hàng (PO)</span>
            <PackageCheck className="w-4 h-4 text-[#1B56A8]" strokeWidth={1.8} />
          </div>
          <p className="text-[26px] font-bold text-[#1B56A8] mt-2 num leading-none">{formatVND(kpis.total_purchase_value)}</p>
          <p className="text-[12px] text-[#64748B] mt-2 num">{kpis.total_pos} đơn đặt hàng (PO) đã phát hành</p>
        </div>
      </div>

      {/* Processing Time & Quick Insights */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white rounded-xl border border-[#DCE2EA] p-5 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-[#FFFBEB] text-amber-600 flex items-center justify-center shrink-0">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-[#475569] uppercase">Thời gian xử lý trung bình (RFQ → PO)</p>
            <p className="text-xl font-bold text-[#0F2537] mt-0.5">
              {kpis.avg_processing_hours !== null ? `${kpis.avg_processing_hours} giờ` : 'Chưa phát sinh PO'}
            </p>
            <p className="text-xs text-[#475569]">Tính tự động từ thời điểm phát hành RFQ đến khi phát hành PO.</p>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-[#DCE2EA] p-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-11 h-11 rounded-xl bg-[#EFF6FF] text-[#1B56A8] flex items-center justify-center shrink-0">
              <TrendingUp className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-semibold text-[#475569] uppercase">Yêu cầu chờ phê duyệt</p>
              <p className="text-xl font-bold text-[#0F2537] mt-0.5">{kpis.pending_approvals} đề xuất</p>
              <p className="text-xs text-[#475569]">Người có thẩm quyền duyệt chọn NCC trước khi tạo PO.</p>
            </div>
          </div>
          <Link
            to="/buyer/approvals"
            className="text-xs font-semibold text-[#1B56A8] hover:underline shrink-0"
          >
            Xem danh sách →
          </Link>
        </div>
      </div>

      {/* Charts Section (Section 3G) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-[#DCE2EA] p-5">
          <h2 className="text-base font-bold text-[#0F2537]">Phản hồi báo giá theo từng RFQ</h2>
          <p className="text-xs text-[#475569] mb-4">So sánh số NCC được mời và số báo giá đã nhận.</p>
          {charts.rfq_response_chart.length === 0 ? (
            <div className="h-60 flex items-center justify-center text-sm text-slate-400">
              Chưa có RFQ nào. Hãy tạo Yêu cầu mua hàng (PR) và phát hành RFQ đầu tiên.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.rfq_response_chart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E8E6E0" />
                  <XAxis dataKey="rfq_code" tick={{ fontSize: 11.5, fill: '#5C6370' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11.5, fill: '#5C6370' }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="invited" name="NCC được mời" fill="#CBD5E1" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="quoted" name="Báo giá nhận được" fill="#1B56A8" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl border border-[#DCE2EA] p-5">
          <h2 className="text-base font-bold text-[#0F2537]">Phân bổ trạng thái RFQ</h2>
          <p className="text-xs text-[#475569] mb-4">Tình hình xử lý các RFQ hiện có của doanh nghiệp.</p>
          {nonZeroRfqStatus.length === 0 ? (
            <div className="h-60 flex items-center justify-center text-sm text-slate-400">
              Chưa có dữ liệu trạng thái RFQ.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={nonZeroRfqStatus}
                    dataKey="count"
                    nameKey="label"
                    cx="50%"
                    cy="45%"
                    innerRadius={38}
                    outerRadius={74}
                    paddingAngle={2}
                  >
                    {nonZeroRfqStatus.map((_, idx) => (
                      <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val) => [`${val} RFQ`, 'Số lượng']} />
                  <Legend verticalAlign="bottom" height={36} wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Spend by Supplier */}
      {charts.spend_by_supplier.length > 0 && (
        <div className="bg-white rounded-xl border border-[#DCE2EA] p-5">
          <h2 className="text-base font-bold text-[#0F2537]">Giá trị mua hàng (PO) theo Nhà cung cấp</h2>
          <p className="text-xs text-[#475569] mb-4">Tổng giá trị đơn đặt hàng đã phát hành cho từng nhà cung cấp.</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.spend_by_supplier} layout="vertical" margin={{ left: 20, right: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E8E6E0" />
                <XAxis type="number" tickFormatter={(v) => `${(v / 1_000_000).toFixed(1)}tr`} tick={{ fontSize: 11.5, fill: '#5C6370' }} />
                <YAxis type="category" dataKey="supplier_name" width={180} tick={{ fontSize: 11.5, fill: '#14181F' }} />
                <Tooltip formatter={(val) => formatVND(Number(val))} />
                <Bar dataKey="total_amount" name="Tổng giá trị PO" fill="#0F2537" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
};
