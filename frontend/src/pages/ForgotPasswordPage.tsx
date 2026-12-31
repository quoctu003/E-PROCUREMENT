import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, KeyRound } from 'lucide-react';
import { apiRequest } from '../lib/api';

export const ForgotPasswordPage: React.FC = () => {
  const [step, setStep] = useState<'request' | 'reset' | 'done'>('request');
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [issuedToken, setIssuedToken] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ message: string; demo_reset_token: string | null }>('/api/auth/forgot-password', {
        method: 'POST',
        body: { email },
      });
      setInfoMsg(res.message);
      setIssuedToken(res.demo_reset_token);
      if (res.demo_reset_token) setToken(res.demo_reset_token);
      setStep('reset');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Có lỗi xảy ra.');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ message: string }>('/api/auth/reset-password', {
        method: 'POST',
        body: { token, new_password: newPassword },
      });
      setInfoMsg(res.message);
      setStep('done');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đặt lại mật khẩu thất bại.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F6F9] flex flex-col justify-center py-10 px-4">
      <div className="max-w-[430px] w-full mx-auto">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#475569] hover:text-[#0F2537] mb-6"
        >
          <ArrowLeft className="w-4 h-4" /> Quay lại Đăng nhập
        </Link>

        <div className="bg-white rounded-xl border border-[#DCE2EA] shadow-[0_8px_28px_-14px_rgba(15,37,55,0.14)] p-7 sm:p-8">
          <div className="w-10 h-10 rounded-lg bg-[#EFF6FF] border border-[#DBEAFE] text-[#1B56A8] flex items-center justify-center mb-4">
            <KeyRound className="w-5 h-5" />
          </div>
          <h1 className="text-[20px] font-bold text-[#0F2537]">Khôi phục mật khẩu</h1>
          <p className="text-[13px] text-[#475569] mt-1 mb-5">
            Đặt lại quyền truy cập cho tài khoản doanh nghiệp.
          </p>

          {error && (
            <div className="mb-4 p-3 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-[13px] text-[#991B1B]">
              {error}
            </div>
          )}

          {step === 'request' && (
            <form onSubmit={handleRequest} className="space-y-4">
              <div>
                <label className="block text-[12.5px] font-semibold text-[#334155] mb-1.5">Email tài khoản</label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ten@doanhnghiep.vn"
                  className="w-full rounded-md border border-[#CBD5E1] px-3.5 py-2.5 text-[14px]"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-md bg-[#0F2537] text-white text-[14px] font-semibold hover:bg-[#193852] disabled:opacity-50"
              >
                {loading ? 'Đang tạo mã...' : 'Gửi yêu cầu đặt lại mật khẩu'}
              </button>
            </form>
          )}

          {step === 'reset' && (
            <form onSubmit={handleReset} className="space-y-4">
              {infoMsg && (
                <div className="p-3 rounded-md bg-[#FFFBEB] border border-[#FDE68A] text-[12.5px] text-[#92400E]">
                  {infoMsg}
                </div>
              )}
              {issuedToken && (
                <div className="p-3 rounded-md bg-[#EFF6FF] border border-[#BFDBFE] text-[12.5px] text-[#1E40AF]">
                  Mã xác thực (chạy nội bộ chưa cấu hình SMTP):{' '}
                  <strong className="font-mono text-[13.5px]">{issuedToken}</strong>
                </div>
              )}
              <div>
                <label className="block text-[12.5px] font-semibold text-[#334155] mb-1.5">Mã xác thực</label>
                <input
                  required
                  type="text"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  className="w-full rounded-md border border-[#CBD5E1] px-3.5 py-2 text-[14px] font-mono"
                />
              </div>
              <div>
                <label className="block text-[12.5px] font-semibold text-[#334155] mb-1.5">
                  Mật khẩu mới (tối thiểu 6 ký tự)
                </label>
                <input
                  required
                  minLength={6}
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full rounded-md border border-[#CBD5E1] px-3.5 py-2 text-[14px]"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-md bg-[#0F2537] text-white text-[14px] font-semibold hover:bg-[#193852] disabled:opacity-50"
              >
                {loading ? 'Đang cập nhật...' : 'Xác nhận đổi mật khẩu'}
              </button>
            </form>
          )}

          {step === 'done' && (
            <div className="space-y-4 text-center py-2">
              <CheckCircle2 className="w-11 h-11 text-[#059669] mx-auto" />
              <p className="text-[13.5px] text-[#334155]">{infoMsg}</p>
              <Link
                to="/login"
                className="inline-block w-full py-2.5 rounded-md bg-[#0F2537] text-white text-[14px] font-semibold hover:bg-[#193852]"
              >
                Đến trang Đăng nhập
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
