export function formatVND(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return '—';
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatNumber(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return '0';
  return new Intl.NumberFormat('vi-VN').format(n);
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const STATUS_CONFIG: Record<string, { label: string; className: string; dotClass?: string }> = {
  // Account & Company statuses
  pending: { label: 'Chờ xác minh', className: 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]', dotClass: 'bg-[#D97706]' },
  approved: { label: 'Đã xác minh', className: 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]', dotClass: 'bg-[#059669]' },
  rejected: { label: 'Từ chối', className: 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]', dotClass: 'bg-[#DC2626]' },
  locked: { label: 'Tạm khóa', className: 'bg-[#F1F5F9] text-[#334155] border-[#CBD5E1]', dotClass: 'bg-[#64748B]' },

  // PR statuses
  draft: { label: 'Nháp / Chờ tạo RFQ', className: 'bg-[#F1F5F9] text-[#334155] border-[#CBD5E1]', dotClass: 'bg-[#64748B]' },
  converted_to_rfq: { label: 'Đã tạo RFQ', className: 'bg-[#EFF6FF] text-[#1E40AF] border-[#BFDBFE]', dotClass: 'bg-[#1B56A8]' },

  // RFQ statuses
  open: { label: 'Đang nhận báo giá', className: 'bg-[#EFF6FF] text-[#1E40AF] border-[#BFDBFE]', dotClass: 'bg-[#1B56A8]' },
  evaluating: { label: 'Đang đánh giá', className: 'bg-[#F0F4FF] text-[#283E7A] border-[#C7D7FE]', dotClass: 'bg-[#3654A3]' },
  pending_approval: { label: 'Chờ phê duyệt', className: 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]', dotClass: 'bg-[#D97706]' },
  rfq_approved: { label: 'Đã phê duyệt', className: 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]', dotClass: 'bg-[#059669]' },
  po_issued: { label: 'Đã phát hành PO', className: 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]', dotClass: 'bg-[#059669]' },
  closed: { label: 'Đã đóng', className: 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]', dotClass: 'bg-[#64748B]' },

  // Invitation statuses
  invited: { label: 'Đã mời', className: 'bg-[#EFF6FF] text-[#1E40AF] border-[#BFDBFE]', dotClass: 'bg-[#1B56A8]' },
  viewed: { label: 'Đã xem RFQ', className: 'bg-[#F0F4FF] text-[#283E7A] border-[#C7D7FE]', dotClass: 'bg-[#3654A3]' },
  quoted: { label: 'Đã gửi báo giá', className: 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]', dotClass: 'bg-[#059669]' },

  // Quote statuses (Section 3E exact wording)
  submitted: { label: 'Đã gửi', className: 'bg-[#EFF6FF] text-[#1E40AF] border-[#BFDBFE]', dotClass: 'bg-[#1B56A8]' },
  under_review: { label: 'Đang xem xét', className: 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]', dotClass: 'bg-[#D97706]' },
  selected: { label: 'Được chọn', className: 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]', dotClass: 'bg-[#059669]' },
  not_selected: { label: 'Không được chọn', className: 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]', dotClass: 'bg-[#94A3B8]' },

  // Approval statuses (Section 3D exact wording)
  approval_pending: { label: 'Chờ duyệt', className: 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]', dotClass: 'bg-[#D97706]' },
  approval_approved: { label: 'Đã duyệt', className: 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]', dotClass: 'bg-[#059669]' },
  approval_rejected: { label: 'Từ chối', className: 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]', dotClass: 'bg-[#DC2626]' },

  // PO statuses
  issued: { label: 'Đã phát hành', className: 'bg-[#EFF6FF] text-[#1E40AF] border-[#BFDBFE]', dotClass: 'bg-[#1B56A8]' },
  confirmed: { label: 'NCC đã xác nhận', className: 'bg-[#F0F4FF] text-[#283E7A] border-[#C7D7FE]', dotClass: 'bg-[#3654A3]' },
  in_delivery: { label: 'Đang giao hàng', className: 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]', dotClass: 'bg-[#D97706]' },
  delivered: { label: 'Đã giao hàng', className: 'bg-[#ECFEFF] text-[#155E75] border-[#A5F3FC]', dotClass: 'bg-[#0891B2]' },
  completed: { label: 'Hoàn thành', className: 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]', dotClass: 'bg-[#059669]' },
};

export const AUDIT_ACTION_LABELS: Record<string, string> = {
  login: 'Đăng nhập',
  login_failed: 'Đăng nhập thất bại',
  logout: 'Đăng xuất',
  register_company: 'Đăng ký doanh nghiệp',
  forgot_password_request: 'Yêu cầu quên mật khẩu',
  password_reset: 'Đặt lại mật khẩu',
  approve_company: 'Duyệt doanh nghiệp',
  reject_company: 'Từ chối doanh nghiệp',
  lock_account: 'Tạm khóa tài khoản/DN',
  unlock_account: 'Mở khóa tài khoản/DN',
  create_pr: 'Tạo Yêu cầu mua hàng (PR)',
  create_rfq: 'Phát hành RFQ',
  invite_supplier: 'Mời Nhà cung cấp',
  submit_quote: 'Gửi báo giá',
  upload_document: 'Tải lên tài liệu',
  download_document: 'Xem/Tải tài liệu',
  run_ai_analysis: 'Chạy AI phân tích',
  submit_approval: 'Gửi yêu cầu phê duyệt',
  approve_quote: 'Phê duyệt chọn NCC',
  reject_approval: 'Từ chối phê duyệt',
  issue_po: 'Phát hành PO',
  update_po_status: 'Cập nhật trạng thái PO',
  send_message: 'Gửi tin nhắn làm rõ RFQ',
  evaluate_supplier: 'Đánh giá NCC',
  update_supplier_profile: 'Cập nhật hồ sơ NCC',
  create_team_user: 'Thêm nhân sự Buyer',
};

export const SUPPLIER_CATEGORIES = [
  'Bao bì & Thùng carton',
  'Vật tư công nghiệp',
  'Thiết bị văn phòng & CNTT',
  'Nguyên vật liệu sản xuất',
  'Vận tải & Logistics',
  'Dịch vụ bảo trì & Kỹ thuật',
];
