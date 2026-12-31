import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock, LogOut, RefreshCw, ShieldCheck, XCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { StatusBadge } from '../components/StatusBadge';

export const PendingVerificationPage: React.FC = () => {
  const { user, logout, refreshMe } = useAuth();
  const navigate = useNavigate();
  const [checking, setChecking] = useState(false);

  const isRejected = user?.status === 'rejected' || user?.company?.status === 'rejected';

  const handleRefresh = async () => {
    setChecking(true);
    const updated = await refreshMe();
    setChecking(false);
    if (updated?.status === 'approved' && updated.company?.status === 'approved') {
      navigate(updated.role === 'buyer' ? '/buyer' : '/supplier');
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-[#F4F6F9] flex items-center justify-center p-4">
      <div className="max-w-xl w-full bg-white rounded-xl border border-[#DCE2EA] shadow-[0_8px_28px_-14px_rgba(15,37,55,0.14)] p-7 sm:p-8 space-y-6">
        <div className="flex items-start gap-4">
          <div
            className={`w-11 h-11 rounded-lg flex items-center justify-center shrink-0 border ${
              isRejected
                ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                : 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
            }`}
          >
            {isRejected ? <XCircle className="w-5 h-5" /> : <Clock className="w-5 h-5" />}
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-[19px] font-bold text-[#0F2537]">
                {isRejected ? 'Hồ sơ doanh nghiệp chưa được duyệt' : 'Hồ sơ đang chờ Quản trị viên xác minh'}
              </h1>
              <StatusBadge status={user?.company?.status || user?.status || 'pending'} />
            </div>
            <p className="text-[13.5px] text-[#475569] mt-1.5 leading-relaxed">
              {isRejected
                ? 'Hồ sơ đăng ký của doanh nghiệp chưa đáp ứng yêu cầu kiểm duyệt.'
                : 'Thông tin đăng ký đã được tiếp nhận. Quản trị viên (Admin) cần xác minh hồ sơ trước khi kích hoạt đầy đủ chức năng nghiệp vụ.'}
            </p>
          </div>
        </div>

        {isRejected && user?.company?.rejection_reason && (
          <div className="p-4 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-[13px] text-[#991B1B]">
            <strong>Lý do từ chối:</strong> {user.company.rejection_reason}
          </div>
        )}

        <div className="bg-[#F8FAFC] rounded-lg border border-[#E2E8F0] p-4 text-[13px] space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Thông tin doanh nghiệp đã gửi</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[#1E293B]">
            <p><span className="text-[#64748B]">Doanh nghiệp:</span> <strong>{user?.company?.name}</strong></p>
            <p><span className="text-[#64748B]">Mã số thuế:</span> <strong className="font-mono">{user?.company?.tax_code}</strong></p>
            <p>
              <span className="text-[#64748B]">Vai trò:</span>{' '}
              <strong>{user?.role === 'buyer' ? 'Doanh nghiệp mua (Buyer)' : 'Nhà cung cấp (Supplier)'}</strong>
            </p>
            <p><span className="text-[#64748B]">Email:</span> <span className="font-mono text-[12.5px]">{user?.email}</span></p>
            <p className="sm:col-span-2"><span className="text-[#64748B]">Địa chỉ:</span> {user?.company?.address}</p>
          </div>
        </div>

        <div className="bg-[#EFF6FF] border border-[#BFDBFE] rounded-lg p-4 flex gap-3 text-[12.5px] text-[#1E3A8A]">
          <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5 text-[#1B56A8]" />
          <p>
            <strong>Chính sách bảo mật:</strong> Tài khoản chưa được xác minh không được phép xem RFQ riêng tư, báo giá, danh sách doanh nghiệp hoặc bất kỳ tài liệu nội bộ nào.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            onClick={handleRefresh}
            disabled={checking}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#0F2537] text-white text-[13.5px] font-semibold hover:bg-[#193852] disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
            {checking ? 'Đang kiểm tra...' : 'Kiểm tra trạng thái duyệt'}
          </button>
          <button
            onClick={handleLogout}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md border border-[#CBD5E1] text-[#334155] text-[13.5px] font-semibold hover:bg-[#F8FAFC]"
          >
            <LogOut className="w-4 h-4" /> Đăng xuất
          </button>
        </div>
      </div>
    </div>
  );
};
