import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Building2, ShieldCheck, Truck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BrandMark } from '../components/BrandMark';

export const LoginPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialRole = searchParams.get('role') || 'buyer';
  const [portalTab, setPortalTab] = useState<'buyer' | 'supplier' | 'admin'>(
    initialRole === 'supplier' ? 'supplier' : initialRole === 'admin' ? 'admin' : 'buyer'
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const user = await login(email, password);
      if (user.role === 'admin') {
        navigate('/admin');
      } else if (user.status !== 'approved' || user.company?.status !== 'approved') {
        navigate('/pending-verification');
      } else if (user.role === 'buyer') {
        navigate('/buyer');
      } else {
        navigate('/supplier');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đăng nhập thất bại.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F6F9] flex flex-col justify-center py-12 px-4 sm:px-6">
      <div className="max-w-[430px] w-full mx-auto">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#475569] hover:text-[#0F2537] mb-6 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Quay lại Trang chủ
        </Link>

        <div className="bg-white rounded-xl border border-[#DCE2EA] shadow-[0_8px_28px_-14px_rgba(15,37,55,0.14)] p-7 sm:p-8">
          <div className="mb-6">
            <BrandMark subtitle="Cổng đăng nhập doanh nghiệp" />
            <h1 className="text-[21px] font-bold text-[#0F2537] mt-5">Đăng nhập hệ thống</h1>
            <p className="text-[13px] text-[#475569] mt-1">
              Chọn vai trò và nhập thông tin tài khoản doanh nghiệp.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-1 p-1 bg-[#F1F5F9] rounded-lg border border-[#E2E8F0] mb-6">
            <button
              type="button"
              onClick={() => setPortalTab('buyer')}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-md text-[12.5px] font-semibold transition-all ${
                portalTab === 'buyer'
                  ? 'bg-white text-[#0F2537] shadow-xs'
                  : 'text-[#64748B] hover:text-[#0F2537]'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" /> Buyer
            </button>
            <button
              type="button"
              onClick={() => setPortalTab('supplier')}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-md text-[12.5px] font-semibold transition-all ${
                portalTab === 'supplier'
                  ? 'bg-white text-[#0F2537] shadow-xs'
                  : 'text-[#64748B] hover:text-[#0F2537]'
              }`}
            >
              <Truck className="w-3.5 h-3.5" /> Supplier
            </button>
            <button
              type="button"
              onClick={() => setPortalTab('admin')}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-md text-[12.5px] font-semibold transition-all ${
                portalTab === 'admin'
                  ? 'bg-white text-[#0F2537] shadow-xs'
                  : 'text-[#64748B] hover:text-[#0F2537]'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" /> Admin
            </button>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-[13px] text-[#991B1B]">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-[12.5px] font-semibold text-[#334155] mb-1.5">Email công ty</label>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ten@doanhnghiep.vn"
                className="w-full rounded-md border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-[14px]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-[12.5px] font-semibold text-[#334155]">Mật khẩu</label>
                <Link to="/forgot-password" className="text-[12px] font-semibold text-[#1B56A8] hover:underline">
                  Quên mật khẩu?
                </Link>
              </div>
              <input
                required
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Nhập mật khẩu"
                className="w-full rounded-md border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-[14px]"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-md bg-[#0F2537] hover:bg-[#193852] text-white font-semibold text-[14px] transition-colors disabled:opacity-50 mt-1"
            >
              {loading ? 'Đang xác thực...' : 'Đăng nhập'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-[#EEF2F6] flex flex-col sm:flex-row items-center justify-between gap-2 text-[12.5px] text-[#475569]">
            <span>Chưa có tài khoản?</span>
            <div className="flex items-center gap-3">
              <Link to="/register/buyer" className="font-semibold text-[#1B56A8] hover:underline">
                Đăng ký Buyer
              </Link>
              <span className="text-[#CBD5E1]">•</span>
              <Link to="/register/supplier" className="font-semibold text-[#0F2537] hover:underline">
                Đăng ký Supplier
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
