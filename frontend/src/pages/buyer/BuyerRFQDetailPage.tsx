import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  Columns3,
  Download,
  FileCheck2,
  Lock,
  PackageCheck,
  ShieldAlert,
  Star,
  Table2,
  Upload,
  UserPlus,
  XCircle,
} from 'lucide-react';
import { apiRequest, downloadAttachment, uploadAttachment } from '../../lib/api';
import { formatDate, formatDateTime, formatFileSize, formatNumber, formatVND } from '../../lib/format';
import type { BuyerRFQDetail, BuyerSupplierItem, FileAttachment, PurchaseOrder } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { StatusBadge } from '../../components/StatusBadge';
import { RFQMessagesPanel } from '../../components/RFQMessagesPanel';
import { POPrintableModal } from '../../components/POPrintableModal';

export const BuyerRFQDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const isApprover = user?.buyer_permission === 'approver';

  const [rfq, setRfq] = useState<BuyerRFQDetail | null>(null);
  const [allSuppliers, setAllSuppliers] = useState<BuyerSupplierItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Comparison sort, filter, view mode & AI profile
  const [sortBy, setSortBy] = useState<'total_price' | 'delivery_days' | 'supplier_rating'>('total_price');
  const [maxDaysFilter, setMaxDaysFilter] = useState<string>('');
  const [compareView, setCompareView] = useState<'table' | 'matrix'>('table');
  const [aiProfile, setAiProfile] = useState<'balanced' | 'cost_focused' | 'speed_focused'>('balanced');

  // Invite modal
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteIds, setInviteIds] = useState<number[]>([]);

  // Approval submit state
  const [approvalQuoteId, setApprovalQuoteId] = useState<number | null>(null);
  const [approvalNote, setApprovalNote] = useState('');
  const [reviewNote, setReviewNote] = useState('');

  // PO confirmation modal & printable PO modal
  const [poModalOpen, setPoModalOpen] = useState(false);
  const [poDeliveryLocation, setPoDeliveryLocation] = useState('');
  const [poNotes, setPoNotes] = useState('');
  const [viewingPO, setViewingPO] = useState<PurchaseOrder | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const [detail, sups] = await Promise.all([
        apiRequest<BuyerRFQDetail>(`/api/buyer/rfqs/${id}`),
        apiRequest<BuyerSupplierItem[]>('/api/buyer/suppliers'),
      ]);
      setRfq(detail);
      setAllSuppliers(sups);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được chi tiết RFQ.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const sortedQuotes = useMemo(() => {
    if (!rfq) return [];
    let list = [...rfq.quotes];
    if (maxDaysFilter && Number(maxDaysFilter) > 0) {
      list = list.filter((q) => q.delivery_days <= Number(maxDaysFilter));
    }
    list.sort((a, b) => {
      if (sortBy === 'total_price') return a.total_price - b.total_price;
      if (sortBy === 'delivery_days') return a.delivery_days - b.delivery_days;
      return b.supplier_rating - a.supplier_rating;
    });
    return list;
  }, [rfq, sortBy, maxDaysFilter]);

  const minPrice = useMemo(() => {
    if (!rfq || rfq.quotes.length === 0) return null;
    return Math.min(...rfq.quotes.map((q) => q.total_price));
  }, [rfq]);

  const minDays = useMemo(() => {
    if (!rfq || rfq.quotes.length === 0) return null;
    return Math.min(...rfq.quotes.map((q) => q.delivery_days));
  }, [rfq]);

  const handleInviteSubmit = async () => {
    if (!rfq || inviteIds.length === 0) return;
    setBusyAction('invite');
    setFeedback(null);
    try {
      const res = await apiRequest<{ message: string }>(`/api/buyer/rfqs/${rfq.id}/invite`, {
        method: 'POST',
        body: { supplier_company_ids: inviteIds },
      });
      setFeedback({ type: 'success', text: res.message });
      setInviteIds([]);
      setInviteOpen(false);
      await loadDetail();
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Không thể mời thêm NCC.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleRunAI = async () => {
    if (!rfq) return;
    setBusyAction('ai');
    setFeedback(null);
    try {
      await apiRequest(`/api/buyer/rfqs/${rfq.id}/ai-analyze?profile=${aiProfile}`, { method: 'POST' });
      setFeedback({
        type: 'success',
        text: 'Đã hoàn thành phân tích bằng AI hỗ trợ. Vui lòng rà soát nhận xét trước khi trình phê duyệt.',
      });
      await loadDetail();
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Không chạy được AI phân tích.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleUploadRfqDoc = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !rfq) return;
    setBusyAction('upload_rfq_doc');
    setFeedback(null);
    try {
      await uploadAttachment(file, 'rfq_attachment', rfq.id);
      setFeedback({ type: 'success', text: `Đã đính kèm tài liệu quy cách "${file.name}" vào ${rfq.rfq_code}.` });
      await loadDetail();
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Không thể tải lên tài liệu.' });
    } finally {
      setBusyAction(null);
      e.target.value = '';
    }
  };

  const handleSubmitApproval = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rfq || !approvalQuoteId) return;
    setBusyAction('submit_approval');
    setFeedback(null);
    try {
      const res = await apiRequest<{ message: string }>(`/api/buyer/rfqs/${rfq.id}/approvals`, {
        method: 'POST',
        body: {
          quote_id: approvalQuoteId,
          request_note: approvalNote,
          include_ai_summary: true,
        },
      });
      setFeedback({ type: 'success', text: res.message });
      setApprovalQuoteId(null);
      setApprovalNote('');
      await loadDetail();
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Không gửi được yêu cầu duyệt.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleApprovalDecision = async (approvalId: number, decision: 'approve' | 'reject') => {
    setBusyAction(decision);
    setFeedback(null);
    try {
      const res = await apiRequest<{ message: string }>(`/api/buyer/approvals/${approvalId}/${decision}`, {
        method: 'POST',
        body: { review_note: reviewNote },
      });
      setFeedback({ type: 'success', text: res.message });
      setReviewNote('');
      await loadDetail();
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Thao tác phê duyệt thất bại.' });
    } finally {
      setBusyAction(null);
    }
  };

  const openIssuePOModal = () => {
    if (!rfq) return;
    setPoDeliveryLocation(rfq.delivery_location);
    setPoNotes(rfq.conditions || '');
    setPoModalOpen(true);
  };

  const handleIssuePO = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rfq) return;
    setBusyAction('po');
    setFeedback(null);
    try {
      const po = await apiRequest<PurchaseOrder>('/api/buyer/pos', {
        method: 'POST',
        body: {
          rfq_id: rfq.id,
          delivery_location: poDeliveryLocation,
          notes: poNotes,
        },
      });
      setPoModalOpen(false);
      setFeedback({ type: 'success', text: `Đã phát hành đơn đặt hàng ${po.po_code} và gửi tới Nhà cung cấp.` });
      await loadDetail();
      setViewingPO(po);
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Không phát hành được PO.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleDownload = async (file: FileAttachment) => {
    try {
      await downloadAttachment(file.id, file.original_filename);
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Không tải được tệp.' });
    }
  };

  if (loading) return <div className="p-8 text-center text-sm text-[#475569]">Đang tải chi tiết RFQ...</div>;
  if (error || !rfq) {
    return (
      <div className="space-y-4">
        <Link to="/buyer/rfqs" className="inline-flex items-center gap-1.5 text-sm text-[#1B56A8] hover:underline">
          <ArrowLeft className="w-4 h-4" /> Quay lại danh sách RFQ
        </Link>
        <div className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#991B1B]">{error}</div>
      </div>
    );
  }

  const invitedSet = new Set(rfq.invitations.map((i) => i.supplier_company_id));
  const uninvitedSuppliers = allSuppliers.filter((s) => !invitedSet.has(s.id));
  const pendingApproval = rfq.approvals.find((a) => a.status === 'pending');
  const approvedRecord = rfq.approvals.find((a) => a.status === 'approved');

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <Link to="/buyer/rfqs" className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B56A8] hover:underline mb-2">
            <ArrowLeft className="w-3.5 h-3.5" /> Danh sách RFQ
          </Link>
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="font-mono text-sm font-bold bg-[#DBEAFE] text-[#1B56A8] px-2.5 py-0.5 rounded-lg">
              {rfq.rfq_code}
            </span>
            <h1 className="text-xl sm:text-2xl font-bold text-[#0F2537]">{rfq.title}</h1>
            <StatusBadge status={rfq.status} namespace="rfq" />
          </div>
        </div>

        {rfq.purchase_order && (
          <button
            onClick={() => setViewingPO(rfq.purchase_order)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0F2537] text-white text-sm font-semibold hover:bg-[#193852]"
          >
            <PackageCheck className="w-4 h-4" /> Xem PO {rfq.purchase_order.po_code}
          </button>
        )}
      </div>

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

      {/* RFQ Specifications & Confidentiality Card */}
      <div className="bg-white rounded-xl border border-[#DCE2EA] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EEF2F6] pb-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EFF6FF] text-[#1B56A8] border border-[#BFDBFE] font-semibold">
              <Lock className="w-3.5 h-3.5" /> RFQ Riêng tư (chỉ NCC được mời)
            </span>
            <span className="px-2.5 py-1 rounded-full bg-[#F1F5F9] text-slate-700 font-medium">
              Ngân sách mục tiêu: {rfq.show_budget_to_suppliers ? 'Công khai cho NCC' : 'Bảo mật nội bộ'}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-[#F1F5F9] text-slate-700 font-medium">
              Danh tính NCC cạnh tranh: {rfq.is_supplier_list_public ? 'Công khai tên' : 'Bảo mật ẩn danh'}
            </span>
          </div>
          <span className="text-xs text-[#475569]">Hạn nhận báo giá: <strong>{formatDateTime(rfq.quote_deadline)}</strong></span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
          <div>
            <p className="text-xs font-semibold text-[#475569] uppercase">Hàng hóa & Số lượng</p>
            <p className="font-bold text-[#0F2537] mt-1">{rfq.item_name}</p>
            <p className="text-slate-700">
              Số lượng: <strong>{formatNumber(rfq.quantity)} {rfq.unit}</strong> • Nhóm: {rfq.category}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold text-[#475569] uppercase">Địa điểm giao hàng</p>
            <p className="text-slate-800 mt-1">{rfq.delivery_location}</p>
          </div>
          <div>
            <p className="text-xs font-semibold text-[#475569] uppercase">Ngân sách mục tiêu nội bộ</p>
            <p className="font-bold text-[#1B56A8] mt-1">{formatVND(rfq.target_budget)}</p>
            {rfq.pr_code && <p className="text-xs text-[#475569] mt-0.5">Tham chiếu PR: {rfq.pr_code}</p>}
          </div>
          <div className="md:col-span-3">
            <p className="text-xs font-semibold text-[#475569] uppercase">Quy cách kỹ thuật</p>
            <p className="text-slate-700 mt-1 whitespace-pre-line">{rfq.specifications}</p>
          </div>
          {rfq.conditions && (
            <div className="md:col-span-3">
              <p className="text-xs font-semibold text-[#475569] uppercase">Điều kiện liên quan</p>
              <p className="text-slate-700 mt-1 whitespace-pre-line">{rfq.conditions}</p>
            </div>
          )}
          <div className="md:col-span-3 pt-3 border-t border-[#E2E8F0]">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <p className="text-xs font-semibold text-[#475569] uppercase">
                Tài liệu quy cách kỹ thuật đính kèm ({rfq.attachments?.length || 0})
              </p>
              {!['approved', 'po_issued', 'closed'].includes(rfq.status) && (
                <label className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#0F2537] text-xs font-semibold cursor-pointer">
                  <Upload className="w-3.5 h-3.5" /> {busyAction === 'upload_rfq_doc' ? 'Đang tải...' : 'Đính kèm tài liệu RFQ'}
                  <input
                    type="file"
                    className="hidden"
                    accept=".pdf,.png,.jpg,.jpeg,.xlsx,.xls,.doc,.docx,.txt"
                    onChange={handleUploadRfqDoc}
                    disabled={busyAction === 'upload_rfq_doc'}
                  />
                </label>
              )}
            </div>
            {rfq.attachments && rfq.attachments.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {rfq.attachments.map((att) => (
                  <button
                    key={att.id}
                    type="button"
                    onClick={() => handleDownload(att)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#EFF6FF] text-[#1B56A8] border border-[#BFDBFE] hover:bg-[#DBEAFE] text-xs font-medium"
                  >
                    <Download className="w-3.5 h-3.5" /> {att.original_filename} ({formatFileSize(att.file_size)})
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#64748B]">Chưa có tệp quy cách đính kèm. Các NCC được mời sẽ tải được tệp bạn đính kèm tại đây.</p>
            )}
          </div>
        </div>
      </div>

      {/* Invited Suppliers Section */}
      <div className="bg-white rounded-xl border border-[#DCE2EA] p-5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#0F2537]">Nhà cung cấp được mời ({rfq.invitations.length})</h2>
            <p className="text-xs text-[#475569]">Chỉ các NCC trong danh sách này mới xem được RFQ và nộp báo giá.</p>
          </div>
          {!['approved', 'po_issued', 'closed'].includes(rfq.status) && (
            <button
              onClick={() => setInviteOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EFF6FF] text-[#1B56A8] hover:bg-[#DBEAFE] text-xs font-semibold"
            >
              <UserPlus className="w-4 h-4" /> Mời thêm NCC
            </button>
          )}
        </div>

        {inviteOpen && (
          <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#DCE2EA] space-y-3">
            <p className="text-xs font-semibold text-slate-700">Chọn Nhà cung cấp đã xác minh để gửi lời mời:</p>
            {uninvitedSuppliers.length === 0 ? (
              <p className="text-xs text-[#475569]">Tất cả NCC đã xác minh đều đã được mời tham gia RFQ này.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {uninvitedSuppliers.map((s) => {
                  const selected = inviteIds.includes(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() =>
                        setInviteIds((prev) => (prev.includes(s.id) ? prev.filter((x) => x !== s.id) : [...prev, s.id]))
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
                        selected ? 'bg-[#0F2537] text-white border-blue-700' : 'bg-white text-slate-700 border-[#CBD5E1]'
                      }`}
                    >
                      {s.name} ({s.category})
                    </button>
                  );
                })}
              </div>
            )}
            <div className="flex gap-2">
              <button
                onClick={handleInviteSubmit}
                disabled={inviteIds.length === 0 || busyAction === 'invite'}
                className="px-3.5 py-1.5 rounded-lg bg-[#0F2537] text-white text-xs font-semibold disabled:opacity-50"
              >
                Gửi lời mời ({inviteIds.length})
              </button>
              <button
                onClick={() => setInviteOpen(false)}
                className="px-3.5 py-1.5 rounded-lg border border-[#CBD5E1] text-xs text-slate-700"
              >
                Đóng
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {rfq.invitations.map((inv) => (
            <div key={inv.id} className="p-3 rounded-xl border border-[#DCE2EA] bg-[#F8FAFC] flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#0F2537] truncate">{inv.supplier_name}</p>
                <p className="text-[11px] text-[#475569] truncate">{inv.supplier_email}</p>
              </div>
              <StatusBadge status={inv.status} />
            </div>
          ))}
        </div>
      </div>

      {/* Quotes Comparison Table */}
      <div className="bg-white rounded-xl border border-[#DCE2EA] overflow-hidden">
        <div className="p-5 border-b border-[#DCE2EA] flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#0F2537]">So sánh báo giá nhận được ({rfq.quotes.length})</h2>
            <p className="text-xs text-[#475569]">
              Lọc, sắp xếp theo giá / tiến độ / lịch sử NCC và tải tài liệu đính kèm (mọi lượt tải đều ghi Audit Log).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-md border border-[#CBD5E1] bg-[#F8FAFC] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setCompareView('table')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded font-semibold ${
                  compareView === 'table' ? 'bg-white text-[#0F2537] shadow-xs' : 'text-[#64748B]'
                }`}
              >
                <Table2 className="w-3.5 h-3.5" /> Bảng
              </button>
              <button
                type="button"
                onClick={() => setCompareView('matrix')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded font-semibold ${
                  compareView === 'matrix' ? 'bg-white text-[#0F2537] shadow-xs' : 'text-[#64748B]'
                }`}
              >
                <Columns3 className="w-3.5 h-3.5" /> Ma trận
              </button>
            </div>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'total_price' | 'delivery_days' | 'supplier_rating')}
              className="text-xs border border-[#CBD5E1] rounded-md px-2.5 py-1.5 bg-white"
            >
              <option value="total_price">Sắp xếp: Tổng giá thấp nhất</option>
              <option value="delivery_days">Sắp xếp: Giao hàng nhanh nhất</option>
              <option value="supplier_rating">Sắp xếp: Điểm uy tín NCC cao nhất</option>
            </select>
            <input
              type="number"
              min={1}
              value={maxDaysFilter}
              onChange={(e) => setMaxDaysFilter(e.target.value)}
              placeholder="Lọc giao ≤ (ngày)"
              className="w-32 text-xs border border-[#CBD5E1] rounded-md px-2.5 py-1.5"
            />
            <select
              value={aiProfile}
              onChange={(e) => setAiProfile(e.target.value as 'balanced' | 'cost_focused' | 'speed_focused')}
              className="text-xs border border-[#CBD5E1] rounded-md px-2.5 py-1.5 bg-white"
              title="Trọng số ưu tiên cho AI phân tích"
            >
              <option value="balanced">AI: Cân bằng chuẩn</option>
              <option value="cost_focused">AI: Ưu tiên chi phí (55%)</option>
              <option value="speed_focused">AI: Ưu tiên tiến độ (45%)</option>
            </select>
            <button
              onClick={handleRunAI}
              disabled={rfq.quotes.length === 0 || busyAction === 'ai'}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-[#0F2537] hover:bg-[#193852] text-white text-xs font-semibold disabled:opacity-50"
            >
              <BarChart3 className="w-3.5 h-3.5 text-[#93C5FD]" />
              {busyAction === 'ai' ? 'Đang phân tích...' : 'Phân tích AI hỗ trợ'}
            </button>
          </div>
        </div>

        {sortedQuotes.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#475569]">
            {rfq.quotes.length === 0
              ? 'Chưa có nhà cung cấp nào gửi báo giá cho RFQ này.'
              : 'Không có báo giá nào khớp bộ lọc hiện tại.'}
          </div>
        ) : compareView === 'matrix' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-[13px] text-left border-collapse">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
                  <th className="px-4 py-3 text-xs font-semibold uppercase text-[#64748B] w-48">Tiêu chí đối chiếu</th>
                  {sortedQuotes.map((q) => (
                    <th key={q.id} className="px-4 py-3 border-l border-[#E2E8F0] min-w-[200px]">
                      <p className="font-bold text-[#0F2537]">{q.supplier_name}</p>
                      <span className="font-mono text-[11px] text-[#64748B]">{q.quote_code}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F6]">
                <tr>
                  <td className="px-4 py-2.5 font-semibold text-[#475569] bg-[#F8FAFC]">Đơn giá</td>
                  {sortedQuotes.map((q) => (
                    <td key={q.id} className="px-4 py-2.5 border-l border-[#EEF2F6] num font-medium">
                      {formatVND(q.unit_price)} × {formatNumber(q.quantity)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-semibold text-[#475569] bg-[#F8FAFC]">Tổng giá chào</td>
                  {sortedQuotes.map((q) => (
                    <td key={q.id} className="px-4 py-2.5 border-l border-[#EEF2F6] num font-bold text-[#0F2537]">
                      {formatVND(q.total_price)}
                      {minPrice !== null && q.total_price === minPrice && (
                        <span className="ml-2 text-[10.5px] font-semibold text-[#065F46] bg-[#ECFDF5] px-1.5 py-0.5 rounded">
                          Thấp nhất
                        </span>
                      )}
                    </td>
                  ))}
                </tr>
                {rfq.target_budget && (
                  <tr>
                    <td className="px-4 py-2.5 font-semibold text-[#475569] bg-[#F8FAFC]">So với ngân sách nội bộ</td>
                    {sortedQuotes.map((q) => {
                      const diff = q.total_price - (rfq.target_budget || 0);
                      const pct = ((diff / (rfq.target_budget || 1)) * 100).toFixed(1);
                      return (
                        <td
                          key={q.id}
                          className={`px-4 py-2.5 border-l border-[#EEF2F6] num text-xs font-semibold ${
                            diff <= 0 ? 'text-[#065F46]' : 'text-[#991B1B]'
                          }`}
                        >
                          {diff <= 0 ? `Tiết kiệm ${formatVND(Math.abs(diff))} (${pct}%)` : `Vượt ${formatVND(diff)} (+${pct}%)`}
                        </td>
                      );
                    })}
                  </tr>
                )}
                <tr>
                  <td className="px-4 py-2.5 font-semibold text-[#475569] bg-[#F8FAFC]">Thời gian giao hàng</td>
                  {sortedQuotes.map((q) => (
                    <td key={q.id} className="px-4 py-2.5 border-l border-[#EEF2F6] num">
                      <strong>{q.delivery_days} ngày</strong>
                      {minDays !== null && q.delivery_days === minDays && (
                        <span className="ml-2 text-[10.5px] font-semibold text-[#1E40AF] bg-[#EFF6FF] px-1.5 py-0.5 rounded">
                          Nhanh nhất
                        </span>
                      )}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-semibold text-[#475569] bg-[#F8FAFC]">Điều khoản thanh toán</td>
                  {sortedQuotes.map((q) => (
                    <td key={q.id} className="px-4 py-2.5 border-l border-[#EEF2F6] text-xs">{q.payment_terms}</td>
                  ))}
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-semibold text-[#475569] bg-[#F8FAFC]">Hiệu lực báo giá</td>
                  {sortedQuotes.map((q) => (
                    <td key={q.id} className="px-4 py-2.5 border-l border-[#EEF2F6] text-xs num">{formatDate(q.valid_until)}</td>
                  ))}
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-semibold text-[#475569] bg-[#F8FAFC]">Lịch sử & Đánh giá NCC</td>
                  {sortedQuotes.map((q) => (
                    <td key={q.id} className="px-4 py-2.5 border-l border-[#EEF2F6] text-xs num">
                      <span className="inline-flex items-center gap-1 font-semibold text-[#92400E]">
                        <Star className="w-3.5 h-3.5 fill-[#D97706] text-[#B45309]" /> {q.supplier_rating}/5
                      </span>
                      <span className="text-[#64748B]"> • Đúng hạn {q.supplier_on_time_rate}%</span>
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-semibold text-[#475569] bg-[#F8FAFC]">Trạng thái & Hành động</td>
                  {sortedQuotes.map((q) => (
                    <td key={q.id} className="px-4 py-3 border-l border-[#EEF2F6] space-y-2">
                      <div><StatusBadge status={q.status} /></div>
                      {!['pending_approval', 'approved', 'po_issued', 'closed'].includes(rfq.status) && (
                        <button
                          onClick={() => {
                            setApprovalQuoteId(q.id);
                            setApprovalNote(
                              `Đề xuất chọn ${q.supplier_name} (${q.quote_code}) với tổng giá ${formatVND(q.total_price)}, giao ${q.delivery_days} ngày, ${q.payment_terms}.`
                            );
                          }}
                          className="px-3 py-1.5 rounded-md bg-[#0F2537] text-white hover:bg-[#193852] text-xs font-semibold"
                        >
                          Trình phê duyệt
                        </button>
                      )}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F8FAFC] text-slate-600 text-xs uppercase border-b border-[#DCE2EA]">
                <tr>
                  <th className="px-4 py-3">Nhà cung cấp / Mã BG</th>
                  <th className="px-4 py-3 text-right">Đơn giá</th>
                  <th className="px-4 py-3 text-right">Tổng giá</th>
                  <th className="px-4 py-3 text-center">Giao hàng</th>
                  <th className="px-4 py-3">Thanh toán & Hiệu lực</th>
                  <th className="px-4 py-3">Lịch sử NCC</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-4 py-3 text-right">Chọn trình duyệt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F6]">
                {sortedQuotes.map((q) => {
                  const isCheapest = minPrice !== null && q.total_price === minPrice;
                  const isFastest = minDays !== null && q.delivery_days === minDays;
                  const isAiPick = rfq.ai_analysis?.recommended_quote_id === q.id;
                  return (
                    <tr key={q.id} className={q.status === 'selected' ? 'bg-[#EFF6FF]/60' : 'hover:bg-[#F8FAFC]'}>
                      <td className="px-4 py-3">
                        <p className="font-bold text-[#0F2537]">{q.supplier_name}</p>
                        <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                          <span className="font-mono text-xs text-[#475569]">{q.quote_code}</span>
                          {isAiPick && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#DBEAFE] text-[#1B56A8]">
                              AI Đề xuất
                            </span>
                          )}
                        </div>
                        {q.notes && <p className="text-xs text-[#475569] mt-1 line-clamp-2">{q.notes}</p>}
                        {q.attachments.length > 0 && (
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {q.attachments.map((att) => (
                              <button
                                key={att.id}
                                onClick={() => handleDownload(att)}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#EFF6FF] text-[#1B56A8] hover:bg-[#DBEAFE] text-[11px] font-medium"
                              >
                                <Download className="w-3 h-3" /> {att.original_filename} ({formatFileSize(att.file_size)})
                              </button>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap text-xs">
                        {formatVND(q.unit_price)}
                        <span className="block text-slate-400">× {formatNumber(q.quantity)}</span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <span className="font-bold text-[#0F2537]">{formatVND(q.total_price)}</span>
                        {isCheapest && (
                          <span className="block text-[10px] font-semibold text-[#1B56A8]">Giá tốt nhất</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center whitespace-nowrap">
                        <span className="font-semibold text-slate-800">{q.delivery_days} ngày</span>
                        {isFastest && (
                          <span className="block text-[10px] font-semibold text-[#1B56A8]">Nhanh nhất</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700">
                        <p>{q.payment_terms}</p>
                        <p className="text-slate-400 mt-0.5">Hiệu lực đến: {formatDate(q.valid_until)}</p>
                      </td>
                      <td className="px-4 py-3 text-xs whitespace-nowrap num">
                        <span className="inline-flex items-center gap-1 font-semibold text-[#92400E]">
                          <Star className="w-3.5 h-3.5 fill-[#D99B26] text-[#B4690E]" /> {q.supplier_rating}/5
                        </span>
                        <span className="block text-[#64748B] mt-0.5">Đúng hạn: {q.supplier_on_time_rate}%</span>
                      </td>
                      <td className="px-4 py-3"><StatusBadge status={q.status} /></td>
                      <td className="px-4 py-3 text-right">
                        {!['pending_approval', 'approved', 'po_issued', 'closed'].includes(rfq.status) && (
                          <button
                            onClick={() => {
                              setApprovalQuoteId(q.id);
                              setApprovalNote(
                                `Đề xuất chọn ${q.supplier_name} (${q.quote_code}) với tổng giá ${formatVND(q.total_price)}, giao ${q.delivery_days} ngày, ${q.payment_terms}.`
                              );
                            }}
                            className="px-3 py-1.5 rounded-lg bg-[#0F2537] text-white hover:bg-[#193852] text-xs font-semibold whitespace-nowrap"
                          >
                            Trình phê duyệt
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Executive AI Evaluation Report Panel (Sections 3D & 5) */}
      {rfq.ai_analysis && (
        <div className="bg-white rounded-xl border border-[#DCE2EA] overflow-hidden shadow-[0_2px_10px_-4px_rgba(20,24,31,0.06)]">
          <div className="px-6 py-4 bg-[#0F2537] text-white flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <BarChart3 className="w-[18px] h-[18px] text-[#D99B26]" />
              <h2 className="text-[15px] font-bold tracking-tight">Báo cáo Phân tích & Đề xuất (AI Hỗ trợ)</h2>
            </div>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-white/10 border border-white/15 text-[#E8D5A7] text-[11px] font-semibold">
              {rfq.ai_analysis.simulation_label}
            </span>
          </div>

          <div className="p-6 space-y-5">
            <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-lg px-4 py-3 flex items-start gap-2.5 text-[12.5px] text-[#92400E]">
              <ShieldAlert className="w-4 h-4 text-[#B4690E] shrink-0 mt-0.5" />
              <p>{rfq.ai_analysis.disclaimer}</p>
            </div>

            <p className="text-[13.5px] text-[#2A303C] leading-[1.68] bg-[#F8FAFC] p-4 rounded-xl border border-[#E2E8F0]">
              {rfq.ai_analysis.summary.replace(/\*\*/g, '')}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {rfq.ai_analysis.rankings.map((r) => (
                <div
                  key={r.quote_id}
                  className={`rounded-xl border p-4 bg-white space-y-3 ${
                    r.rank === 1 ? 'border-[#1B56A8] ring-1 ring-[#1B56A8]/20' : 'border-[#DCE2EA]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`font-mono text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                        r.rank === 1 ? 'bg-[#0F2537] text-white' : 'bg-[#F1F5F9] text-[#525866]'
                      }`}
                    >
                      HẠNG #{r.rank}
                    </span>
                    <span className="text-[18px] font-bold text-[#1B56A8] num">{r.scores.total}/100</span>
                  </div>
                  <p className="font-bold text-[#0F2537] text-[14px] leading-snug">{r.supplier_name}</p>

                  <div className="grid grid-cols-2 gap-1.5 text-[11.5px] text-[#525866] bg-[#F8FAFC] p-2.5 rounded-lg border border-[#EEF2F6] num">
                    <span>Giá (40%): <strong className="text-[#0F2537]">{r.scores.price}</strong></span>
                    <span>Giao (25%): <strong className="text-[#0F2537]">{r.scores.delivery}</strong></span>
                    <span>TT (15%): <strong className="text-[#0F2537]">{r.scores.payment}</strong></span>
                    <span>Lịch sử (20%): <strong className="text-[#0F2537]">{r.scores.history}</strong></span>
                  </div>

                  {r.pros.length > 0 && (
                    <ul className="text-[12px] text-[#1B56A8] space-y-1">
                      {r.pros.map((p, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#1B56A8]" />
                          <span>{p}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {r.cons.length > 0 && (
                    <ul className="text-[12px] text-[#475569] space-y-1">
                      {r.cons.map((c, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <span className="text-[#9CA3AF]">•</span>
                          <span>{c}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {r.risks.length > 0 && (
                    <ul className="text-[12px] text-[#92400E] space-y-1">
                      {r.risks.map((rk, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#B4690E]" />
                          <span>{rk}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Submit Approval Form Modal / Inline Card */}
      {approvalQuoteId && (
        <form onSubmit={handleSubmitApproval} className="bg-[#EFF6FF] border border-[#BFDBFE] rounded-xl p-5 space-y-3">
          <h3 className="text-base font-bold text-[#1B56A8] flex items-center gap-2">
            <FileCheck2 className="w-5 h-5" /> Trình Phê duyệt Chọn Nhà cung cấp
          </h3>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Lý do đề xuất gửi Người có thẩm quyền *</label>
            <textarea
              required
              rows={3}
              value={approvalNote}
              onChange={(e) => setApprovalNote(e.target.value)}
              className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setApprovalQuoteId(null)}
              className="px-4 py-2 rounded-xl border border-[#CBD5E1] bg-white text-sm text-slate-700"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={busyAction === 'submit_approval'}
              className="px-5 py-2 rounded-xl bg-[#0F2537] text-white text-sm font-semibold hover:bg-[#193852] disabled:opacity-50"
            >
              Gửi yêu cầu phê duyệt
            </button>
          </div>
        </form>
      )}

      {/* Approval Status & Issue PO Section */}
      <div className="bg-white rounded-xl border border-[#DCE2EA] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#0F2537]">Quy trình Phê duyệt & Phát hành PO</h2>
            <p className="text-xs text-[#475569]">
              Chỉ người có thẩm quyền phê duyệt (Approver) mới được duyệt chọn NCC và phát hành Đơn đặt hàng (PO).
            </p>
          </div>

          {approvedRecord && !rfq.purchase_order && (
            isApprover ? (
              <button
                onClick={openIssuePOModal}
                disabled={busyAction === 'po'}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#0F2537] hover:bg-[#193852] text-white text-sm font-semibold disabled:opacity-50"
              >
                <PackageCheck className="w-4 h-4" />
                Phát hành Đơn đặt hàng (PO)
              </button>
            ) : (
              <span className="text-xs font-medium text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] px-3 py-1.5 rounded-lg">
                Đang chờ Người có thẩm quyền (Approver) phát hành PO
              </span>
            )
          )}
        </div>

        {/* Pending Approval Review Box */}
        {pendingApproval && (
          <div className="p-4 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <p className="text-sm font-bold text-[#92400E]">
                Đang chờ duyệt chọn: {pendingApproval.supplier_name} ({pendingApproval.quote_code}) —{' '}
                {formatVND(pendingApproval.total_price)}
              </p>
              <StatusBadge status={pendingApproval.status} namespace="approval" />
            </div>
            <p className="text-xs text-slate-700">
              <strong>Người trình:</strong> {pendingApproval.requested_by_name} ({formatDateTime(pendingApproval.requested_at)})
            </p>
            <p className="text-sm text-slate-800 bg-white p-3 rounded-lg border border-amber-100">
              {pendingApproval.request_note}
            </p>

            {isApprover ? (
              <div className="space-y-2.5 pt-2">
                <input
                  type="text"
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  placeholder="Ý kiến phê duyệt / lý do từ chối (tùy chọn)..."
                  className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => handleApprovalDecision(pendingApproval.id, 'approve')}
                    disabled={busyAction !== null}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F2537] hover:bg-[#193852] text-white text-xs font-semibold"
                  >
                    <CheckCircle2 className="w-4 h-4" /> Phê duyệt chọn NCC này
                  </button>
                  <button
                    onClick={() => handleApprovalDecision(pendingApproval.id, 'reject')}
                    disabled={busyAction !== null}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-semibold"
                  >
                    <XCircle className="w-4 h-4" /> Từ chối đề xuất
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#92400E] font-medium">
                Tài khoản hiện tại có quyền <strong>Chuyên viên mua hàng</strong>. Hãy đăng nhập tài khoản <strong>Người có thẩm quyền phê duyệt</strong> của doanh nghiệp để duyệt yêu cầu này.
              </p>
            )}
          </div>
        )}

        {/* Approval History */}
        {rfq.approvals.length > 0 ? (
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#475569] uppercase">Lịch sử trình duyệt ({rfq.approvals.length})</p>
            {rfq.approvals.map((a) => (
              <div key={a.id} className="p-3 rounded-xl border border-[#DCE2EA] text-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <span className="font-bold text-[#0F2537]">{a.supplier_name}</span> ({a.quote_code}) • Trình bởi {a.requested_by_name}
                  {a.reviewed_by_name && (
                    <span className="block text-slate-600 mt-0.5">
                      Xử lý bởi: <strong>{a.reviewed_by_name}</strong> ({formatDateTime(a.reviewed_at)}) — {a.review_note}
                    </span>
                  )}
                </div>
                <StatusBadge status={a.status} namespace="approval" />
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[#475569]">Chưa có yêu cầu phê duyệt nào. Hãy chọn một báo giá ở bảng so sánh bên trên để trình duyệt.</p>
        )}
      </div>

      {/* Private Clarification Chat (Section 3F) */}
      <RFQMessagesPanel
        rfqId={rfq.id}
        userRole="buyer"
        invitedSuppliers={rfq.invitations.map((i) => ({
          supplier_company_id: i.supplier_company_id,
          supplier_name: i.supplier_name,
        }))}
      />

      {poModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/55 p-4">
          <form onSubmit={handleIssuePO} className="bg-white rounded-xl border border-[#DCE2EA] max-w-lg w-full p-6 space-y-4 shadow-xl">
            <h3 className="text-[17px] font-bold text-[#0F2537]">Xác nhận Phát hành Đơn đặt hàng (PO)</h3>
            <p className="text-[13px] text-[#475569]">
              Thông tin hàng hóa, đơn giá và điều khoản thanh toán sẽ được khóa theo báo giá đã phê duyệt của{' '}
              <strong>{approvedRecord?.supplier_name}</strong> ({formatVND(approvedRecord?.total_price)}).
            </p>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1.5">Địa điểm giao hàng chính thức *</label>
              <input
                required
                type="text"
                value={poDeliveryLocation}
                onChange={(e) => setPoDeliveryLocation(e.target.value)}
                className="w-full rounded-md border border-[#CBD5E1] px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1.5">Ghi chú & Điều kiện giao nhận trên PO</label>
              <textarea
                rows={3}
                value={poNotes}
                onChange={(e) => setPoNotes(e.target.value)}
                className="w-full rounded-md border border-[#CBD5E1] px-3.5 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPoModalOpen(false)}
                className="px-4 py-2 rounded-md border border-[#CBD5E1] text-sm text-[#334155]"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={busyAction === 'po'}
                className="px-5 py-2 rounded-md bg-[#0F2537] hover:bg-[#193852] text-white text-sm font-semibold disabled:opacity-50"
              >
                {busyAction === 'po' ? 'Đang phát hành...' : 'Xác nhận phát hành PO'}
              </button>
            </div>
          </form>
        </div>
      )}

      <POPrintableModal po={viewingPO} onClose={() => setViewingPO(null)} />
    </div>
  );
};
