import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ExternalLink, ShieldAlert, XCircle } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatDateTime, formatVND } from '../../lib/format';
import type { ApprovalRecord } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { StatusBadge } from '../../components/StatusBadge';

export const BuyerApprovalsPage: React.FC = () => {
  const { user } = useAuth();
  const isApprover = user?.buyer_permission === 'approver';

  const [approvals, setApprovals] = useState<ApprovalRecord[]>([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadApprovals = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest<ApprovalRecord[]>(`/api/buyer/approvals?status=${filter}`);
      setApprovals(data);
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    void loadApprovals();
  }, [loadApprovals]);

  const handleDecision = async (id: number, decision: 'approve' | 'reject') => {
    setFeedback(null);
    try {
      const res = await apiRequest<{ message: string }>(`/api/buyer/approvals/${id}/${decision}`, {
        method: 'POST',
        body: { review_note: notes[id] || '' },
      });
      setFeedback({ type: 'success', text: res.message });
      await loadApprovals();
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Thao tác thất bại.' });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0F2537]">Phê duyệt Chọn Nhà cung cấp</h1>
          <p className="text-sm text-[#475569] mt-1">
            Theo dõi trạng thái Chờ duyệt / Đã duyệt / Từ chối. Quyết định phê duyệt cuối cùng thuộc về người có thẩm quyền.
          </p>
        </div>

        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="text-sm border border-[#CBD5E1] rounded-xl px-3.5 py-2 bg-white"
        >
          <option value="all">Tất cả trạng thái</option>
          <option value="pending">Chờ duyệt</option>
          <option value="approved">Đã duyệt</option>
          <option value="rejected">Từ chối</option>
        </select>
      </div>

      {!isApprover && (
        <div className="p-4 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] flex items-start gap-2.5 text-sm text-[#92400E]">
          <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <p>
            Bạn đang đăng nhập với quyền <strong>Chuyên viên mua hàng</strong> nên chỉ có thể theo dõi trạng thái. Để phê duyệt hoặc từ chối, hãy đăng nhập tài khoản <strong>Người có thẩm quyền phê duyệt</strong> của doanh nghiệp.
          </p>
        </div>
      )}

      {feedback && (
        <div
          className={`p-3.5 rounded-xl border text-sm ${
            feedback.type === 'success'
              ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1B56A8]'
              : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {loading ? (
        <div className="p-8 text-center text-sm text-[#475569]">Đang tải danh sách phê duyệt...</div>
      ) : approvals.length === 0 ? (
        <div className="bg-white rounded-xl border border-[#DCE2EA] p-10 text-center text-sm text-[#475569]">
          Chưa có yêu cầu phê duyệt nào.
        </div>
      ) : (
        <div className="space-y-4">
          {approvals.map((a) => (
            <div key={a.id} className="bg-white rounded-xl border border-[#DCE2EA] p-5 shadow-xs space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-bold text-[#1B56A8] bg-[#EFF6FF] px-2 py-0.5 rounded">
                      {a.rfq_code}
                    </span>
                    <h2 className="font-bold text-[#0F2537]">{a.rfq_title}</h2>
                    <StatusBadge status={a.status} namespace="approval" />
                  </div>
                  <p className="text-sm text-slate-700 mt-1">
                    NCC đề xuất: <strong>{a.supplier_name}</strong> ({a.quote_code}) • Tổng giá:{' '}
                    <strong className="text-[#1B56A8]">{formatVND(a.total_price)}</strong> • Giao {a.delivery_days} ngày •{' '}
                    {a.payment_terms}
                  </p>
                  <p className="text-xs text-[#475569] mt-0.5">
                    Người trình: {a.requested_by_name} • {formatDateTime(a.requested_at)}
                  </p>
                </div>

                {a.rfq_id && (
                  <Link
                    to={`/buyer/rfqs/${a.rfq_id}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B56A8] hover:underline shrink-0"
                  >
                    Mở RFQ & So sánh <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                )}
              </div>

              <div className="bg-[#F8FAFC] rounded-lg p-3 text-sm text-slate-700 border border-[#EEF2F6]">
                <p><strong>Đề xuất của bộ phận mua hàng:</strong> {a.request_note}</p>
                {a.ai_summary_ref && (
                  <p className="text-xs text-[#1B56A8] mt-2 pt-2 border-t border-[#DCE2EA]">
                    <strong>Tham khảo AI (Mô phỏng):</strong> {a.ai_summary_ref.replace(/\*\*/g, '')}
                  </p>
                )}
              </div>

              {a.status === 'pending' && isApprover && (
                <div className="pt-2 space-y-2">
                  <input
                    type="text"
                    value={notes[a.id] || ''}
                    onChange={(e) => setNotes({ ...notes, [a.id]: e.target.value })}
                    placeholder="Ghi chú phê duyệt hoặc lý do từ chối..."
                    className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => handleDecision(a.id, 'approve')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F2537] hover:bg-[#193852] text-white text-xs font-semibold"
                    >
                      <CheckCircle2 className="w-4 h-4" /> Phê duyệt
                    </button>
                    <button
                      onClick={() => handleDecision(a.id, 'reject')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-semibold"
                    >
                      <XCircle className="w-4 h-4" /> Từ chối
                    </button>
                  </div>
                </div>
              )}

              {a.status !== 'pending' && (
                <p className="text-xs text-slate-600">
                  Xử lý bởi <strong>{a.reviewed_by_name}</strong> lúc {formatDateTime(a.reviewed_at)} — Ý kiến: {a.review_note}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
