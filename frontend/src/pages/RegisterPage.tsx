import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Building2, Truck, Upload } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { uploadAttachment } from '../lib/api';
import { SUPPLIER_CATEGORIES } from '../lib/format';
import { BrandMark } from '../components/BrandMark';

export const RegisterPage: React.FC = () => {
  const { type } = useParams<{ type?: string }>();
  const navigate = useNavigate();
  const { registerBuyer, registerSupplier } = useAuth();

  const isSupplier = type === 'supplier';

  const [form, setForm] = useState({
    company_name: '',
    tax_code: '',
    address: '',
    contact_name: '',
    email: '',
    phone: '',
    password: '',
    confirm_password: '',
    category: SUPPLIER_CATEGORIES[0],
    products_services: '',
    capabilities: '',
    certifications_summary: '',
    years_in_business: '3',
  });
  const [certFile, setCertFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (form.password !== form.confirm_password) {
      setError('Mật khẩu xác nhận không khớp.');
      return;
    }

    setLoading(true);
    try {
      if (isSupplier) {
        await registerSupplier({
          company_name: form.company_name,
          tax_code: form.tax_code,
          address: form.address,
          contact_name: form.contact_name,
          email: form.email,
          phone: form.phone,
          password: form.password,
          category: form.category,
          products_services: form.products_services,
          capabilities: form.capabilities,
          certifications_summary: form.certifications_summary || null,
          years_in_business: form.years_in_business ? Number(form.years_in_business) : null,
        });
        if (certFile) {
          await uploadAttachment(certFile, 'supplier_certification');
        }
      } else {
        await registerBuyer({
          company_name: form.company_name,
          tax_code: form.tax_code,
          address: form.address,
          contact_name: form.contact_name,
          email: form.email,
          phone: form.phone,
          password: form.password,
        });
      }
      navigate('/pending-verification');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đăng ký thất bại.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F6F9] py-10 px-4 sm:px-6">
      <div className="max-w-2xl mx-auto">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#475569] hover:text-[#0F2537] mb-6"
        >
          <ArrowLeft className="w-4 h-4" /> Quay lại Trang chủ
        </Link>

        <div className="bg-white rounded-xl border border-[#DCE2EA] shadow-[0_8px_28px_-14px_rgba(15,37,55,0.14)] p-6 sm:p-8">
          <BrandMark subtitle="Đăng ký hồ sơ doanh nghiệp" />

          <div className="grid grid-cols-2 gap-1 p-1 bg-[#F1F5F9] border border-[#E2E8F0] rounded-lg my-6">
            <Link
              to="/register/buyer"
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-md text-[13px] font-semibold transition-all ${
                !isSupplier ? 'bg-white text-[#0F2537] shadow-xs' : 'text-[#64748B] hover:text-[#0F2537]'
              }`}
            >
              <Building2 className="w-4 h-4" /> Doanh nghiệp mua (Buyer)
            </Link>
            <Link
              to="/register/supplier"
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-md text-[13px] font-semibold transition-all ${
                isSupplier ? 'bg-white text-[#0F2537] shadow-xs' : 'text-[#64748B] hover:text-[#0F2537]'
              }`}
            >
              <Truck className="w-4 h-4" /> Nhà cung cấp (Supplier)
            </Link>
          </div>

          <h1 className="text-[20px] font-bold text-[#0F2537]">
            {isSupplier ? 'Đăng ký hồ sơ Nhà cung cấp' : 'Đăng ký Doanh nghiệp Mua hàng'}
          </h1>
          <p className="text-[13px] text-[#475569] mt-1 mb-6">
            Sau khi gửi đăng ký, tài khoản sẽ ở trạng thái <strong className="text-[#0F2537]">Chờ xác minh</strong> cho đến khi Quản trị viên phê duyệt.
          </p>

          {error && (
            <div className="mb-4 p-3 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-[13px] text-[#991B1B]">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-[12.5px] font-semibold text-[#334155] mb-1.5">Tên doanh nghiệp *</label>
                <input
                  required
                  type="text"
                  value={form.company_name}
                  onChange={(e) => setForm({ ...form, company_name: e.target.value })}
                  placeholder="Công ty TNHH..."
                  className="w-full rounded-md border border-[#CBD5E1] px-3.5 py-2 text-[14px]"
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-semibold text-[#334155] mb-1.5">Mã số thuế *</label>
                <input
                  required
                  type="text"
                  value={form.tax_code}
                  onChange={(e) => setForm({ ...form, tax_code: e.target.value })}
                  placeholder="0312345678"
                  className="w-full rounded-md border border-[#CBD5E1] px-3.5 py-2 text-[14px] font-mono"
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-semibold text-[#334155] mb-1.5">Số điện thoại *</label>
                <input
                  required
                  type="text"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="028-3812-3456"
                  className="w-full rounded-md border border-[#CBD5E1] px-3.5 py-2 text-[14px]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[12.5px] font-semibold text-[#334155] mb-1.5">Địa chỉ doanh nghiệp *</label>
                <input
                  required
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="Số nhà, đường, quận/huyện, tỉnh/thành phố"
                  className="w-full rounded-md border border-[#CBD5E1] px-3.5 py-2 text-[14px]"
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-semibold text-[#334155] mb-1.5">Người liên hệ *</label>
                <input
                  required
                  type="text"
                  value={form.contact_name}
                  onChange={(e) => setForm({ ...form, contact_name: e.target.value })}
                  placeholder="Nguyễn Văn A"
                  className="w-full rounded-md border border-[#CBD5E1] px-3.5 py-2 text-[14px]"
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-semibold text-[#334155] mb-1.5">Email công ty *</label>
                <input
                  required
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="procurement@company.vn"
                  className="w-full rounded-md border border-[#CBD5E1] px-3.5 py-2 text-[14px]"
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-semibold text-[#334155] mb-1.5">Mật khẩu (tối thiểu 6 ký tự) *</label>
                <input
                  required
                  minLength={6}
                  type="password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="w-full rounded-md border border-[#CBD5E1] px-3.5 py-2 text-[14px]"
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-semibold text-[#334155] mb-1.5">Xác nhận mật khẩu *</label>
                <input
                  required
                  minLength={6}
                  type="password"
                  value={form.confirm_password}
                  onChange={(e) => setForm({ ...form, confirm_password: e.target.value })}
                  className="w-full rounded-md border border-[#CBD5E1] px-3.5 py-2 text-[14px]"
                />
              </div>
            </div>

            {isSupplier && (
              <div className="pt-5 border-t border-[#E2E8F0] space-y-4">
                <h2 className="text-[13px] font-bold text-[#1B56A8] uppercase tracking-wider">
                  Hồ sơ năng lực & Danh mục cung cấp
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[12.5px] font-semibold text-[#334155] mb-1.5">Nhóm hàng cung cấp *</label>
                    <select
                      value={form.category}
                      onChange={(e) => setForm({ ...form, category: e.target.value })}
                      className="w-full rounded-md border border-[#CBD5E1] bg-white px-3.5 py-2 text-[14px]"
                    >
                      {SUPPLIER_CATEGORIES.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[12.5px] font-semibold text-[#334155] mb-1.5">Số năm hoạt động</label>
                    <input
                      type="number"
                      min={0}
                      max={150}
                      value={form.years_in_business}
                      onChange={(e) => setForm({ ...form, years_in_business: e.target.value })}
                      className="w-full rounded-md border border-[#CBD5E1] px-3.5 py-2 text-[14px] num"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[12.5px] font-semibold text-[#334155] mb-1.5">Sản phẩm / Dịch vụ chính *</label>
                  <textarea
                    required
                    rows={2}
                    value={form.products_services}
                    onChange={(e) => setForm({ ...form, products_services: e.target.value })}
                    placeholder="Mô tả danh mục hàng hóa hoặc dịch vụ doanh nghiệp cung cấp..."
                    className="w-full rounded-md border border-[#CBD5E1] px-3.5 py-2 text-[14px]"
                  />
                </div>

                <div>
                  <label className="block text-[12.5px] font-semibold text-[#334155] mb-1.5">Năng lực sản xuất / cung ứng *</label>
                  <textarea
                    required
                    rows={2}
                    value={form.capabilities}
                    onChange={(e) => setForm({ ...form, capabilities: e.target.value })}
                    placeholder="Công suất tháng, phạm vi giao hàng, thời gian đáp ứng..."
                    className="w-full rounded-md border border-[#CBD5E1] px-3.5 py-2 text-[14px]"
                  />
                </div>

                <div>
                  <label className="block text-[12.5px] font-semibold text-[#334155] mb-1.5">Hồ sơ chứng nhận (nếu có)</label>
                  <input
                    type="text"
                    value={form.certifications_summary}
                    onChange={(e) => setForm({ ...form, certifications_summary: e.target.value })}
                    placeholder="Ví dụ: ISO 9001:2015, ISO 14001, FSC..."
                    className="w-full rounded-md border border-[#CBD5E1] px-3.5 py-2 text-[14px]"
                  />
                </div>

                <div>
                  <label className="block text-[12.5px] font-semibold text-[#334155] mb-1.5">
                    Tải lên tệp chứng nhận / Hồ sơ năng lực (tùy chọn)
                  </label>
                  <label className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-md border border-dashed border-[#94A3B8] bg-[#F8FAFC] cursor-pointer hover:bg-[#F1F5F9] text-[13px] text-[#475569] transition-colors">
                    <Upload className="w-4 h-4 text-[#1B56A8]" />
                    <span>{certFile ? certFile.name : 'Chọn tệp PDF, PNG, JPG, DOCX, XLSX (tối đa 10MB)'}</span>
                    <input
                      type="file"
                      className="hidden"
                      accept=".pdf,.png,.jpg,.jpeg,.doc,.docx,.txt,.xlsx"
                      onChange={(e) => setCertFile(e.target.files?.[0] || null)}
                    />
                  </label>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-md bg-[#0F2537] hover:bg-[#193852] text-white font-semibold text-[14px] transition-colors disabled:opacity-50"
            >
              {loading ? 'Đang gửi hồ sơ...' : 'Gửi đăng ký xác minh doanh nghiệp'}
            </button>
          </form>

          <p className="mt-5 text-center text-[13px] text-[#475569]">
            Đã có tài khoản?{' '}
            <Link to="/login" className="font-semibold text-[#1B56A8] hover:underline">
              Đăng nhập ngay
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};
