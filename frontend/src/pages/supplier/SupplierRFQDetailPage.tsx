import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Download, Lock, Send, Upload } from 'lucide-react';
import { apiRequest, downloadAttachment, uploadAttachment } from '../../lib/api';
import { formatDateTime, formatFileSize, formatNumber, formatVND } from '../../lib/format';
import type { FileAttachment, SupplierRFQItem } from '../../types';
import { StatusBadge } from '../../components/StatusBadge';
import { RFQMessagesPanel } from '../../components/RFQMessagesPanel';

export const SupplierRFQDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [rfq, setRfq] = useState<SupplierRFQItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const defaultValidUntil = new Date(Date.now() + 20 * 86400 * 1000).toISOString().slice(0, 10);
  const [form, setForm] = useState({
    unit_price: '',
    quantity: '',
    delivery_days: '5',
    payment_terms: 'Công nợ 30 ngày sau nghiệm thu',
    valid_until: defaultValidUntil,
    notes: '',
  });
  const [uploadedFiles, setUploadedFiles] = useState<FileAttachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<SupplierRFQItem>(`/api/supplier/rfqs/${id}`);
      setRfq(data);
      if (data.my_quote) {
        setForm({
          unit_price: String(data.my_quote.unit_price),
          quantity: String(data.my_quote.quantity),
          delivery_days: String(data.my_quote.delivery_days),
          payment_terms: data.my_quote.payment_terms,
          valid_until: data.my_quote.valid_until.slice(0, 10),
          notes: data.my_quote.notes || '',
        });
        setUploadedFiles(data.my_quote.attachments || []);
      } else {
        setForm((prev) => ({ ...prev, quantity: String(data.quantity) }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể truy cập RFQ này.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setFeedback(null);
    try {
      const att = await uploadAttachment(file, 'quote_attachment');
      setUploadedFiles((prev) => [...prev, att]);
      setFeedback({ type: 'success', text: `Đã đính kèm tệp "${att.original_filename}".` });
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Tải tệp thất bại.' });
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSubmitQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rfq) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await apiRequest<{ message: string }>(`/api/supplier/rfqs/${rfq.id}/quote`, {
        method: 'POST',
        body: {
          unit_price: Number(form.unit_price),
          quantity: Number(form.quantity),
          delivery_days: Number(form.delivery_days),
          payment_terms: form.payment_terms,
          valid_until: new Date(form.valid_until + 'T23:59:59Z').toISOString(),
          notes: form.notes || null,
          attachment_ids: uploadedFiles.map((f) => f.id),
        },
      });
      setFeedback({ type: 'success', text: res.message });
      await loadDetail();
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Gửi báo giá thất bại.' });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="p-8 text-center text-sm text-[#475569]">Đang tải chi tiết RFQ...</div>;
  if (error || !rfq) {
    return (
      <div className="space-y-4">
        <Link to="/supplier/rfqs" className="inline-flex items-center gap-1 text-sm text-[#1B56A8] hover:underline">
          <ArrowLeft className="w-4 h-4" /> Quay lại danh sách RFQ
        </Link>
        <div className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#991B1B]">{error}</div>
      </div>
    );
  }

  const unitPriceNum = Number(form.unit_price) || 0;
  const qtyNum = Number(form.quantity) || 0;
  const computedTotal = unitPriceNum * qtyNum;
  const canEditQuote = !['pending_approval', 'approved', 'po_issued', 'closed'].includes(rfq.rfq_status);

  return (
    <div className="space-y-6">
      <div>
        <Link to="/supplier/rfqs" className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B56A8] hover:underline mb-2">
          <ArrowLeft className="w-3.5 h-3.5" /> Danh sách RFQ được mời
        </Link>
        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="font-mono text-sm font-bold bg-[#DBEAFE] text-[#1B56A8] px-2.5 py-0.5 rounded-lg">
            {rfq.rfq_code}
          </span>
          <h1 className="text-xl sm:text-2xl font-bold text-[#0F2537]">{rfq.title}</h1>
          <StatusBadge status={rfq.rfq_status} namespace="rfq" />
        </div>
        <p className="text-sm text-slate-600 mt-1">
          Doanh nghiệp mời chào giá: <strong>{rfq.buyer_company_name}</strong>
        </p>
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

      {/* RFQ Specifications */}
      <div className="bg-white rounded-xl border border-[#DCE2EA] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EEF2F6] pb-3">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1B56A8] bg-[#EFF6FF] border border-[#BFDBFE] px-2.5 py-1 rounded-full">
            <Lock className="w-3.5 h-3.5" /> Báo giá bảo mật — Không hiển thị báo giá đối thủ
          </span>
          <span className="text-xs text-slate-600">
            Hạn gửi báo giá: <strong className="text-[#991B1B]">{formatDateTime(rfq.quote_deadline)}</strong>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-xs font-semibold text-[#475569] uppercase">Hàng hóa & Số lượng yêu cầu</p>
            <p className="font-bold text-[#0F2537] mt-1">{rfq.item_name}</p>
            <p className="text-slate-700">
              Số lượng: <strong>{formatNumber(rfq.quantity)} {rfq.unit}</strong> • Nhóm hàng: {rfq.category}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold text-[#475569] uppercase">Địa điểm giao hàng</p>
            <p className="text-slate-800 mt-1">{rfq.delivery_location}</p>
          </div>
          <div className="md:col-span-2">
            <p className="text-xs font-semibold text-[#475569] uppercase">Quy cách kỹ thuật</p>
            <p className="text-slate-700 mt-1 whitespace-pre-line">{rfq.specifications}</p>
          </div>
          {rfq.conditions && (
            <div className="md:col-span-2">
              <p className="text-xs font-semibold text-[#475569] uppercase">Điều kiện liên quan từ Buyer</p>
              <p className="text-slate-700 mt-1 whitespace-pre-line">{rfq.conditions}</p>
            </div>
          )}
          {rfq.show_budget_to_suppliers && rfq.target_budget && (
            <div>
              <p className="text-xs font-semibold text-[#475569] uppercase">Ngân sách tham khảo (Buyer cho phép hiển thị)</p>
              <p className="font-bold text-[#1B56A8] mt-1 num">{formatVND(rfq.target_budget)}</p>
            </div>
          )}
          {rfq.rfq_attachments && rfq.rfq_attachments.length > 0 && (
            <div className="md:col-span-2 pt-2 border-t border-[#E2E8F0]">
              <p className="text-xs font-semibold text-[#475569] uppercase mb-2">Tài liệu quy cách kỹ thuật từ Buyer</p>
              <div className="flex flex-wrap gap-2">
                {rfq.rfq_attachments.map((att) => (
                  <button
                    key={att.id}
                    type="button"
                    onClick={() => downloadAttachment(att.id, att.original_filename)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#EFF6FF] text-[#1B56A8] border border-[#BFDBFE] hover:bg-[#DBEAFE] text-xs font-semibold"
                  >
                    <Download className="w-3.5 h-3.5" /> {att.original_filename} ({formatFileSize(att.file_size)})
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Formal Quote Submission Form (Section 3E) */}
      <form onSubmit={handleSubmitQuote} className="bg-white rounded-xl border border-[#DCE2EA] p-6 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-[#EEF2F6] pb-3">
          <div>
            <h2 className="text-lg font-bold text-[#0F2537]">Biểu mẫu Gửi Báo giá Chính thức</h2>
            <p className="text-xs text-[#475569]">
              {rfq.my_quote
                ? `Bạn đã gửi báo giá ${rfq.my_quote.quote_code}.`
                : 'Điền đầy đủ đơn giá, thời gian giao, điều khoản thanh toán, hiệu lực báo giá và file đính kèm (nếu có).'}
            </p>
          </div>
          {rfq.my_quote && <StatusBadge status={rfq.my_quote.status} />}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Đơn giá (VNĐ / {rfq.unit}) *</label>
            <input
              required
              disabled={!canEditQuote}
              type="number"
              min={1}
              value={form.unit_price}
              onChange={(e) => setForm({ ...form, unit_price: e.target.value })}
              placeholder="Ví dụ: 28000"
              className="w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm disabled:bg-[#F1F5F9]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Số lượng chào ({rfq.unit}) *</label>
            <input
              required
              disabled={!canEditQuote}
              type="number"
              min={1}
              value={form.quantity}
              onChange={(e) => setForm({ ...form, quantity: e.target.value })}
              className="w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm disabled:bg-[#F1F5F9]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Tổng giá chào (tự động tính)</label>
            <div className="w-full rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 py-2 text-sm font-bold text-[#1B56A8]">
              {formatVND(computedTotal)}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Thời gian giao hàng (số ngày) *</label>
            <input
              required
              disabled={!canEditQuote}
              type="number"
              min={1}
              max={365}
              value={form.delivery_days}
              onChange={(e) => setForm({ ...form, delivery_days: e.target.value })}
              className="w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm disabled:bg-[#F1F5F9]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Điều khoản thanh toán *</label>
            <input
              required
              disabled={!canEditQuote}
              type="text"
              value={form.payment_terms}
              onChange={(e) => setForm({ ...form, payment_terms: e.target.value })}
              placeholder="Ví dụ: Công nợ 30 ngày sau nghiệm thu"
              className="w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm disabled:bg-[#F1F5F9]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Hiệu lực báo giá đến ngày *</label>
            <input
              required
              disabled={!canEditQuote}
              type="date"
              value={form.valid_until}
              onChange={(e) => setForm({ ...form, valid_until: e.target.value })}
              className="w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm disabled:bg-[#F1F5F9]"
            />
          </div>

          <div className="sm:col-span-3">
            <label className="block text-xs font-semibold text-slate-700 mb-1">Ghi chú & Cam kết bổ sung</label>
            <textarea
              disabled={!canEditQuote}
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Ví dụ: Đã bao gồm VAT 8%, miễn phí giao hàng tận kho KCN Tân Bình, hỗ trợ in mẫu trước khi sản xuất..."
              className="w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm disabled:bg-[#F1F5F9]"
            />
          </div>
        </div>

        {/* File Attachments */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-semibold text-slate-700">Tệp báo giá đính kèm (PDF, Excel, Ảnh...)</label>
            {canEditQuote && (
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F1F5F9] hover:bg-slate-200 text-xs font-semibold text-slate-700 cursor-pointer">
                <Upload className="w-3.5 h-3.5" /> {uploading ? 'Đang tải...' : 'Đính kèm file'}
                <input
                  type="file"
                  className="hidden"
                  accept=".pdf,.png,.jpg,.jpeg,.xlsx,.xls,.csv,.doc,.docx,.txt"
                  onChange={handleFileUpload}
                  disabled={uploading}
                />
              </label>
            )}
          </div>
          {uploadedFiles.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {uploadedFiles.map((f) => (
                <button
                  type="button"
                  key={f.id}
                  onClick={() => downloadAttachment(f.id, f.original_filename)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#EFF6FF] text-[#1B56A8] text-xs font-medium hover:bg-[#DBEAFE]"
                >
                  <Download className="w-3.5 h-3.5" /> {f.original_filename} ({formatFileSize(f.file_size)})
                </button>
              ))}
            </div>
          )}
        </div>

        {canEditQuote ? (
          <div className="flex items-center justify-between gap-3 pt-2">
            <span className="text-xs text-[#475569] flex items-center gap-1">
              <CheckCircle2 className="w-4 h-4 text-[#1B56A8]" />
              Báo giá gửi qua biểu mẫu sẽ được mã hóa truyền tải và chỉ gửi riêng tới {rfq.buyer_company_name}.
            </span>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#0F2537] hover:bg-[#193852] text-white text-sm font-semibold disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              {submitting ? 'Đang gửi...' : rfq.my_quote ? 'Cập nhật báo giá' : 'Gửi báo giá chính thức'}
            </button>
          </div>
        ) : (
          <p className="text-xs text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] rounded-lg p-3">
            RFQ đã chuyển sang giai đoạn phê duyệt hoặc đã phát hành PO nên không thể chỉnh sửa báo giá.
          </p>
        )}
      </form>

      {/* Private Clarification Chat (Section 3F) */}
      <RFQMessagesPanel rfqId={rfq.id} userRole="supplier" />
    </div>
  );
};
