import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  Check,
  ChevronRight,
  FileCheck2,
  Lock,
  Mail,
  Phone,
  Send,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { BrandMark } from '../components/BrandMark';

const TRUST_STANDARDS = [
  {
    figure: '03 Vai trò',
    title: 'Phân quyền chặt chẽ',
    desc: 'Quản trị viên, Doanh nghiệp mua và Nhà cung cấp hoạt động trên không gian và quyền hạn độc lập.',
  },
  {
    figure: '100% Kín',
    title: 'RFQ & Báo giá bảo mật',
    desc: 'Chỉ nhà cung cấp được mời mới xem được RFQ; tuyệt đối không lộ báo giá hay danh tính đối thủ.',
  },
  {
    figure: '2 Tầng duyệt',
    title: 'Kiểm soát thẩm quyền',
    desc: 'Tách bạch người lập đề xuất và người phê duyệt; AI chỉ hỗ trợ tổng hợp, con người ra quyết định cuối.',
  },
  {
    figure: 'Toàn trình',
    title: 'Lưu vết nhật ký kiểm soát',
    desc: 'Mọi thao tác đăng nhập, xác minh doanh nghiệp, tải tài liệu, báo giá, duyệt và phát hành PO đều được ghi nhận.',
  },
];

const WORKFLOW_STEPS = [
  {
    num: '01',
    title: 'Đăng ký & Xác minh',
    desc: 'Doanh nghiệp mua và Nhà cung cấp nộp hồ sơ pháp lý; Quản trị viên xác minh trước khi kích hoạt tài khoản.',
  },
  {
    num: '02',
    title: 'Lập PR & Phát hành RFQ',
    desc: 'Bộ phận mua hàng tạo Yêu cầu mua hàng, chuyển thành RFQ riêng tư kèm tài liệu quy cách và mời NCC phù hợp.',
  },
  {
    num: '03',
    title: 'Làm rõ & Chào giá bảo mật',
    desc: 'Trao đổi làm rõ riêng 1-1 theo từng RFQ; Nhà cung cấp nộp báo giá chính thức qua biểu mẫu chuẩn kèm chứng từ.',
  },
  {
    num: '04',
    title: 'So sánh & AI hỗ trợ đánh giá',
    desc: 'Đối chiếu trực quan đơn giá, tiến độ giao, thanh toán và lịch sử NCC; tham khảo phân tích chấm điểm theo trọng số.',
  },
  {
    num: '05',
    title: 'Phê duyệt & Phát hành PO',
    desc: 'Trình đề xuất lên người có thẩm quyền xét duyệt (Chờ duyệt / Đã duyệt / Từ chối) và phát hành Đơn đặt hàng.',
  },
  {
    num: '06',
    title: 'Giao hàng & Báo cáo thu mua',
    desc: 'Nhà cung cấp xác nhận thực hiện PO; Dashboard cập nhật số liệu thực tế về tỷ lệ phản hồi, tiến độ và chi tiêu.',
  },
];

const ROLE_TABS = {
  buyer: {
    heading: 'Kiểm soát toàn diện quy trình thu mua cho Doanh nghiệp Mua hàng',
    summary:
      'Thay thế việc gửi email rời rạc và tổng hợp Excel thủ công bằng một không gian quản trị tập trung, minh bạch ngân sách và tuân thủ quy trình phê duyệt nội bộ.',
    highlights: [
      'Lập Yêu cầu mua hàng (PR) và phát hành RFQ riêng tư kèm tài liệu quy cách kỹ thuật.',
      'Quản lý danh bạ Nhà cung cấp đã xác minh theo nhóm hàng, hồ sơ chứng nhận và điểm đánh giá thực tế.',
      'So sánh báo giá theo bảng hoặc ma trận cột song song; sử dụng AI hỗ trợ phân tích theo trọng số tùy chỉnh.',
      'Phân tách quyền Chuyên viên mua hàng và Người có thẩm quyền phê duyệt trước khi phát hành PO.',
      'Theo dõi Dashboard KPI, biểu đồ chi tiêu và xuất báo cáo CSV trực tiếp từ dữ liệu phát sinh.',
    ],
    registerHref: '/register/buyer',
    loginHref: '/login?role=buyer',
    registerLabel: 'Đăng ký Doanh nghiệp Mua',
    loginLabel: 'Đăng nhập cổng Buyer',
  },
  supplier: {
    heading: 'Tiếp cận cơ hội chào giá minh bạch, công bằng cho Nhà cung cấp',
    summary:
      'Xây dựng hồ sơ năng lực chuyên nghiệp, tiếp nhận lời mời chào giá trực tiếp từ doanh nghiệp mua và theo dõi rõ ràng trạng thái từng báo giá, đơn đặt hàng.',
    highlights: [
      'Quản lý hồ sơ doanh nghiệp, danh mục hàng hóa/dịch vụ, năng lực cung ứng và tệp chứng nhận chất lượng.',
      'Nhận thông báo các RFQ được Buyer mời trực tiếp cùng đầy đủ quy cách, địa điểm giao và hạn nộp.',
      'Gửi báo giá bảo mật qua biểu mẫu chính thức kèm tệp đính kèm; báo giá chỉ hiển thị riêng cho Buyer mời thầu.',
      'Trao đổi làm rõ yêu cầu kỹ thuật riêng tư 1-1 với Buyer ngay trên từng RFQ.',
      'Theo dõi trạng thái báo giá (Đã gửi / Đang xem xét / Được chọn / Không được chọn) và tiếp nhận, xác nhận PO.',
    ],
    registerHref: '/register/supplier',
    loginHref: '/login?role=supplier',
    registerLabel: 'Đăng ký Nhà cung cấp',
    loginLabel: 'Đăng nhập cổng Supplier',
  },
};

export const LandingPage: React.FC = () => {
  const { user } = useAuth();
  const [activeRole, setActiveRole] = useState<'buyer' | 'supplier'>('buyer');
  const [supportForm, setSupportForm] = useState({ name: '', email: '', company_name: '', message: '' });
  const [supportLoading, setSupportLoading] = useState(false);
  const [supportSuccess, setSupportSuccess] = useState<string | null>(null);
  const [supportError, setSupportError] = useState<string | null>(null);

  const dashboardHref =
    user?.status !== 'approved' && user?.role !== 'admin'
      ? '/pending-verification'
      : user?.role === 'admin'
      ? '/admin'
      : user?.role === 'buyer'
      ? '/buyer'
      : '/supplier';

  const handleSupportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSupportLoading(true);
    setSupportError(null);
    setSupportSuccess(null);
    try {
      const res = await apiRequest<{ message: string }>('/api/public/support', {
        method: 'POST',
        body: supportForm,
      });
      setSupportSuccess(res.message);
      setSupportForm({ name: '', email: '', company_name: '', message: '' });
    } catch (err) {
      setSupportError(err instanceof Error ? err.message : 'Không thể gửi yêu cầu hỗ trợ.');
    } finally {
      setSupportLoading(false);
    }
  };

  const tabData = ROLE_TABS[activeRole];

  return (
    <div className="min-h-screen bg-white text-[#0F172A]">
      {/* Corporate Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-[68px] flex items-center justify-between gap-6">
          <Link to="/" className="shrink-0">
            <BrandMark subtitle="Thu mua Doanh nghiệp B2B" />
          </Link>

          <nav className="hidden lg:flex items-center gap-8 text-[14px] font-medium text-[#475569]">
            <a href="#giai-phap" className="hover:text-[#0F2537] transition-colors">Giải pháp theo vai trò</a>
            <a href="#quy-trinh" className="hover:text-[#0F2537] transition-colors">Quy trình thu mua</a>
            <a href="#huong-dan" className="hover:text-[#0F2537] transition-colors">Hướng dẫn sử dụng</a>
            <a href="#lien-he" className="hover:text-[#0F2537] transition-colors">Liên hệ & Hỗ trợ</a>
          </nav>

          <div className="flex items-center gap-3">
            {user ? (
              <Link
                to={dashboardHref}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-[13.5px] font-semibold rounded-md bg-[#0F2537] text-white hover:bg-[#193852] transition-colors"
              >
                Vào hệ thống <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-3.5 py-2 text-[13.5px] font-semibold text-[#334155] hover:text-[#0F2537] transition-colors"
                >
                  Đăng nhập
                </Link>
                <Link
                  to="/register/buyer"
                  className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 text-[13.5px] font-semibold rounded-md bg-[#0F2537] text-white hover:bg-[#193852] transition-colors"
                >
                  Đăng ký doanh nghiệp
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section — Real Corporate Editorial Layout, ZERO internal RFQ/quote data (Section 3A) */}
      <section className="bg-white border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            <div className="lg:col-span-6 space-y-6">
              <p className="text-[12.5px] font-semibold uppercase tracking-[0.12em] text-[#1B56A8]">
                Nền tảng E-Procurement B2B cho doanh nghiệp
              </p>

              <h1 className="text-[32px] sm:text-[40px] lg:text-[44px] font-bold text-[#0F2537] leading-[1.18] tracking-[-0.025em]">
                Số hóa toàn trình quy trình thu mua và quản lý báo giá doanh nghiệp.
              </h1>

              <p className="text-[15.5px] sm:text-[16.5px] text-[#475569] leading-[1.7]">
                Kết nối doanh nghiệp mua hàng và mạng lưới nhà cung cấp đã xác minh trên một hệ thống thống nhất — từ lập yêu cầu mua hàng, phát hành RFQ kín, so sánh báo giá, phê duyệt theo thẩm quyền đến phát hành đơn đặt hàng (PO).
              </p>

              {/* Two clear, separate entry points: Buyer & Supplier (Section 3A) */}
              <div className="pt-2 flex flex-col sm:flex-row gap-3">
                <Link
                  to="/register/buyer"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-md bg-[#0F2537] hover:bg-[#193852] text-white text-[14px] font-semibold transition-colors"
                >
                  <Building2 className="w-4 h-4" />
                  Đăng ký Buyer (Bên mua)
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/register/supplier"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-md border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#0F2537] text-[14px] font-semibold transition-colors"
                >
                  <Truck className="w-4 h-4 text-[#1B56A8]" />
                  Đăng ký Supplier (Nhà cung cấp)
                </Link>
              </div>

              <div className="pt-2 border-t border-[#EEF2F6] flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-[#5A6778]">
                <span>Đã có tài khoản?</span>
                <Link to="/login?role=buyer" className="font-semibold text-[#1B56A8] hover:underline">
                  Đăng nhập Buyer
                </Link>
                <Link to="/login?role=supplier" className="font-semibold text-[#1B56A8] hover:underline">
                  Đăng nhập Supplier
                </Link>
                <Link to="/login?role=admin" className="font-medium text-[#64748B] hover:text-[#0F2537] hover:underline">
                  Quản trị viên
                </Link>
              </div>
            </div>

            {/* Authentic Editorial Corporate Visual */}
            <div className="lg:col-span-6">
              <div className="rounded-xl overflow-hidden border border-[#DCE2EA] bg-[#F8FAFC] shadow-[0_20px_50px_-24px_rgba(15,37,55,0.22)]">
                <img
                  src="/hero-procurement.jpg"
                  alt="Đội ngũ thu mua doanh nghiệp làm việc với hồ sơ yêu cầu báo giá và kế hoạch cung ứng"
                  className="w-full aspect-[16/9] object-cover block"
                />
                <div className="px-5 py-3.5 bg-white border-t border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-[12.5px] text-[#475569]">
                  <span className="inline-flex items-center gap-2 font-medium text-[#0F2537]">
                    <Lock className="w-4 h-4 text-[#1B56A8] shrink-0" />
                    Dữ liệu doanh nghiệp tách biệt hoàn toàn
                  </span>
                  <span className="text-[#64748B]">
                    Trang công khai không hiển thị RFQ hay báo giá nội bộ
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Deep Maritime Navy Governance Strip */}
      <section className="bg-[#0F2537] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-0 lg:divide-x lg:divide-white/15">
            {TRUST_STANDARDS.map((item, idx) => (
              <div key={item.title} className={idx === 0 ? 'lg:pr-8' : 'lg:px-8'}>
                <p className="font-mono text-[13px] font-semibold text-[#93C5FD] tracking-wide">
                  {item.figure}
                </p>
                <h2 className="text-[16px] font-semibold text-white mt-1.5">{item.title}</h2>
                <p className="text-[13px] text-slate-300 mt-2 leading-[1.65]">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Interactive Role Solution Tabs (Buyer vs Supplier) */}
      <section id="giai-phap" className="py-16 sm:py-20 bg-[#F4F6F9] border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#1B56A8]">
              Phân hệ nghiệp vụ chuyên biệt
            </p>
            <h2 className="text-2xl sm:text-[30px] font-bold text-[#0F2537] mt-2">
              Thiết kế riêng cho nhu cầu vận hành của từng bên tham gia
            </h2>
          </div>

          <div className="mt-8 bg-white rounded-xl border border-[#DCE2EA] overflow-hidden shadow-[0_2px_10px_-4px_rgba(15,23,42,0.06)]">
            {/* Role Switch Tabs */}
            <div className="flex border-b border-[#E2E8F0] bg-[#F8FAFC]">
              <button
                type="button"
                onClick={() => setActiveRole('buyer')}
                className={`flex-1 sm:flex-none px-6 py-4 text-[14px] font-semibold flex items-center justify-center gap-2 border-b-2 transition-colors ${
                  activeRole === 'buyer'
                    ? 'border-[#0F2537] text-[#0F2537] bg-white'
                    : 'border-transparent text-[#64748B] hover:text-[#0F2537]'
                }`}
              >
                <Building2 className="w-4 h-4" />
                Doanh nghiệp Mua hàng (Buyer)
              </button>
              <button
                type="button"
                onClick={() => setActiveRole('supplier')}
                className={`flex-1 sm:flex-none px-6 py-4 text-[14px] font-semibold flex items-center justify-center gap-2 border-b-2 transition-colors ${
                  activeRole === 'supplier'
                    ? 'border-[#0F2537] text-[#0F2537] bg-white'
                    : 'border-transparent text-[#64748B] hover:text-[#0F2537]'
                }`}
              >
                <Truck className="w-4 h-4" />
                Nhà cung cấp (Supplier)
              </button>
            </div>

            <div className="p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
              <div className="lg:col-span-5 space-y-4">
                <h3 className="text-[20px] sm:text-[22px] font-bold text-[#0F2537] leading-snug">
                  {tabData.heading}
                </h3>
                <p className="text-[14.5px] text-[#475569] leading-[1.7]">{tabData.summary}</p>
                <div className="pt-3 flex flex-wrap gap-3">
                  <Link
                    to={tabData.registerHref}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-md bg-[#0F2537] hover:bg-[#193852] text-white text-[13.5px] font-semibold transition-colors"
                  >
                    {tabData.registerLabel} <ArrowRight className="w-4 h-4" />
                  </Link>
                  <Link
                    to={tabData.loginHref}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-md border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#0F2537] text-[13.5px] font-semibold transition-colors"
                  >
                    {tabData.loginLabel}
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-7 border-t lg:border-t-0 lg:border-l border-[#E2E8F0] pt-6 lg:pt-0 lg:pl-10">
                <p className="text-[12px] font-semibold uppercase tracking-wider text-[#64748B] mb-4">
                  Chức năng chính trên phân hệ
                </p>
                <ul className="space-y-3.5">
                  {tabData.highlights.map((text, idx) => (
                    <li key={idx} className="flex items-start gap-3 text-[14px] text-[#1E293B] leading-relaxed">
                      <span className="w-5 h-5 rounded-full bg-[#EFF6FF] text-[#1B56A8] flex items-center justify-center shrink-0 mt-0.5">
                        <Check className="w-3.5 h-3.5" strokeWidth={2.4} />
                      </span>
                      <span>{text}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6-Step Digitized Procurement Lifecycle */}
      <section id="quy-trinh" className="py-16 sm:py-20 bg-white border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 pb-10 border-b border-[#E2E8F0]">
            <div>
              <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#1B56A8]">
                Quy trình chuẩn hóa
              </p>
              <h2 className="text-2xl sm:text-[30px] font-bold text-[#0F2537] mt-2">
                6 bước số hóa trọn vòng đời thu mua
              </h2>
            </div>
            <p className="text-[14px] text-[#475569] max-w-md">
              Mọi chứng từ từ yêu cầu mua hàng, lời mời báo giá, bản trình duyệt đến PO đều liên kết chặt chẽ và lưu lịch sử kiểm soát.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-10 pt-10">
            {WORKFLOW_STEPS.map((step) => (
              <div key={step.num} className="space-y-2.5">
                <div className="flex items-center gap-3">
                  <span className="font-mono text-[12px] font-semibold text-[#1B56A8] bg-[#EFF6FF] border border-[#DBEAFE] px-2 py-0.5 rounded">
                    BƯỚC {step.num}
                  </span>
                  <div className="h-px flex-1 bg-[#E2E8F0]" />
                </div>
                <h3 className="text-[16px] font-bold text-[#0F2537] pt-1">{step.title}</h3>
                <p className="text-[13.5px] text-[#475569] leading-[1.68]">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Concise User Guide (Section 3A) */}
      <section id="huong-dan" className="py-16 sm:py-20 bg-[#F4F6F9] border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#1B56A8]">
            Hướng dẫn sử dụng ngắn
          </p>
          <h2 className="text-2xl sm:text-[28px] font-bold text-[#0F2537] mt-2">
            Bắt đầu nhanh trong 3 bước cho doanh nghiệp mới
          </h2>

          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white rounded-xl border border-[#DCE2EA] p-7">
              <div className="flex items-center justify-between pb-4 border-b border-[#EEF2F6]">
                <h3 className="text-[16.5px] font-bold text-[#0F2537]">Quy trình cho Buyer</h3>
                <ShieldCheck className="w-5 h-5 text-[#1B56A8]" />
              </div>
              <ol className="mt-5 space-y-3.5 text-[13.5px] text-[#334155]">
                <li className="flex gap-3">
                  <span className="font-mono font-semibold text-[#1B56A8]">1.</span>
                  <span>Đăng ký tài khoản Buyer kèm Mã số thuế và chờ Quản trị viên xác minh hồ sơ doanh nghiệp.</span>
                </li>
                <li className="flex gap-3">
                  <span className="font-mono font-semibold text-[#1B56A8]">2.</span>
                  <span>Tạo Yêu cầu mua hàng (PR), phát hành RFQ riêng tư kèm quy cách và mời các Nhà cung cấp phù hợp.</span>
                </li>
                <li className="flex gap-3">
                  <span className="font-mono font-semibold text-[#1B56A8]">3.</span>
                  <span>So sánh báo giá, chạy AI hỗ trợ phân tích, trình người có thẩm quyền phê duyệt và phát hành PO.</span>
                </li>
              </ol>
            </div>

            <div className="bg-white rounded-xl border border-[#DCE2EA] p-7">
              <div className="flex items-center justify-between pb-4 border-b border-[#EEF2F6]">
                <h3 className="text-[16.5px] font-bold text-[#0F2537]">Quy trình cho Supplier</h3>
                <FileCheck2 className="w-5 h-5 text-[#1B56A8]" />
              </div>
              <ol className="mt-5 space-y-3.5 text-[13.5px] text-[#334155]">
                <li className="flex gap-3">
                  <span className="font-mono font-semibold text-[#1B56A8]">1.</span>
                  <span>Đăng ký hồ sơ Supplier kèm nhóm hàng, danh mục sản phẩm/dịch vụ, năng lực và tệp chứng nhận.</span>
                </li>
                <li className="flex gap-3">
                  <span className="font-mono font-semibold text-[#1B56A8]">2.</span>
                  <span>Sau khi được xác minh, mở mục RFQ được mời để xem quy cách và trao đổi làm rõ trực tiếp với Buyer.</span>
                </li>
                <li className="flex gap-3">
                  <span className="font-mono font-semibold text-[#1B56A8]">3.</span>
                  <span>Gửi báo giá bảo mật qua biểu mẫu chính thức, theo dõi kết quả lựa chọn và xác nhận giao hàng khi nhận PO.</span>
                </li>
              </ol>
            </div>
          </div>
        </div>
      </section>

      {/* Contact & Support (Section 3A) */}
      <section id="lien-he" className="py-16 sm:py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-5 space-y-4">
            <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#1B56A8]">
              Liên hệ & Hỗ trợ
            </p>
            <h2 className="text-2xl sm:text-[28px] font-bold text-[#0F2537]">
              Kết nối với bộ phận vận hành nền tảng
            </h2>
            <p className="text-[14.5px] text-[#475569] leading-[1.7]">
              Hỗ trợ hướng dẫn đăng ký doanh nghiệp, xác minh hồ sơ năng lực, phân quyền nội bộ và giải đáp quy trình thu mua.
            </p>

            <div className="pt-4 space-y-3 text-[14px] text-[#1E293B]">
              <div className="flex items-center gap-3">
                <Mail className="w-4 h-4 text-[#1B56A8]" />
                <span>Email hỗ trợ: <strong>support@vietprocure.vn</strong></span>
              </div>
              <div className="flex items-center gap-3">
                <Phone className="w-4 h-4 text-[#1B56A8]" />
                <span>
                  Tổng đài doanh nghiệp: <strong className="num">1900 6868</strong> (Thứ 2 – Thứ 6, 08:00 – 17:30)
                </span>
              </div>
            </div>
          </div>

          <form
            onSubmit={handleSupportSubmit}
            className="lg:col-span-7 bg-[#F8FAFC] border border-[#DCE2EA] rounded-xl p-6 sm:p-8 space-y-4"
          >
            <h3 className="text-[16px] font-bold text-[#0F2537]">Gửi yêu cầu hỗ trợ</h3>
            {supportSuccess && (
              <div className="p-3 rounded-md bg-[#ECFDF5] border border-[#A7F3D0] text-[13.5px] text-[#065F46] font-medium">
                {supportSuccess}
              </div>
            )}
            {supportError && (
              <div className="p-3 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-[13.5px] text-[#991B1B]">
                {supportError}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12.5px] font-semibold text-[#334155] mb-1.5">Họ và tên *</label>
                <input
                  required
                  type="text"
                  value={supportForm.name}
                  onChange={(e) => setSupportForm({ ...supportForm, name: e.target.value })}
                  className="w-full rounded-md border border-[#CBD5E1] bg-white px-3.5 py-2 text-[14px]"
                  placeholder="Nguyễn Văn A"
                />
              </div>
              <div>
                <label className="block text-[12.5px] font-semibold text-[#334155] mb-1.5">Email liên hệ *</label>
                <input
                  required
                  type="email"
                  value={supportForm.email}
                  onChange={(e) => setSupportForm({ ...supportForm, email: e.target.value })}
                  className="w-full rounded-md border border-[#CBD5E1] bg-white px-3.5 py-2 text-[14px]"
                  placeholder="contact@company.vn"
                />
              </div>
            </div>
            <div>
              <label className="block text-[12.5px] font-semibold text-[#334155] mb-1.5">Tên doanh nghiệp</label>
              <input
                type="text"
                value={supportForm.company_name}
                onChange={(e) => setSupportForm({ ...supportForm, company_name: e.target.value })}
                className="w-full rounded-md border border-[#CBD5E1] bg-white px-3.5 py-2 text-[14px]"
                placeholder="Công ty TNHH..."
              />
            </div>
            <div>
              <label className="block text-[12.5px] font-semibold text-[#334155] mb-1.5">Nội dung cần hỗ trợ *</label>
              <textarea
                required
                rows={3}
                value={supportForm.message}
                onChange={(e) => setSupportForm({ ...supportForm, message: e.target.value })}
                className="w-full rounded-md border border-[#CBD5E1] bg-white px-3.5 py-2 text-[14px]"
                placeholder="Mô tả câu hỏi hoặc yêu cầu hỗ trợ..."
              />
            </div>
            <button
              type="submit"
              disabled={supportLoading}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#0F2537] text-white text-[13.5px] font-semibold hover:bg-[#193852] transition-colors disabled:opacity-50"
            >
              <Send className="w-4 h-4" /> {supportLoading ? 'Đang gửi...' : 'Gửi yêu cầu'}
            </button>
          </form>
        </div>
      </section>

      {/* Real 4-Column Corporate Footer */}
      <footer className="bg-[#0B1B29] text-slate-300 border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 text-[13px]">
          <div className="space-y-3">
            <BrandMark size="sm" subtitle="Thu mua Doanh nghiệp B2B" inverted />
            <p className="text-slate-400 leading-relaxed pt-1">
              Nền tảng số hóa quy trình thu mua B2B — đề cao bảo mật báo giá, phân quyền minh bạch và kiểm soát phê duyệt.
            </p>
          </div>
          <div>
            <p className="font-semibold text-white mb-3">Doanh nghiệp Mua (Buyer)</p>
            <ul className="space-y-2 text-slate-400">
              <li>
                <Link to="/register/buyer" className="hover:text-white inline-flex items-center gap-1">
                  Đăng ký Buyer <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </li>
              <li>
                <Link to="/login?role=buyer" className="hover:text-white inline-flex items-center gap-1">
                  Đăng nhập Buyer <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <p className="font-semibold text-white mb-3">Nhà cung cấp (Supplier)</p>
            <ul className="space-y-2 text-slate-400">
              <li>
                <Link to="/register/supplier" className="hover:text-white inline-flex items-center gap-1">
                  Đăng ký Supplier <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </li>
              <li>
                <Link to="/login?role=supplier" className="hover:text-white inline-flex items-center gap-1">
                  Đăng nhập Supplier <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <p className="font-semibold text-white mb-3">Quản trị & Hỗ trợ</p>
            <ul className="space-y-2 text-slate-400">
              <li>
                <Link to="/login?role=admin" className="hover:text-white inline-flex items-center gap-1">
                  Cổng Quản trị (Admin) <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </li>
              <li>Email: support@vietprocure.vn</li>
              <li>Hotline: 1900 6868</li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-[12px] text-slate-400">
            <p>© 2026 VietProcure. Nền tảng Quản trị Thu mua B2B.</p>
            <p>Bảo mật báo giá • Phân quyền rõ ràng • Số hóa trọn quy trình thu mua</p>
          </div>
        </div>
      </footer>
    </div>
  );
};
