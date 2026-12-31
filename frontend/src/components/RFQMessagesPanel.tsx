import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Lock, MessageSquare, Send } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { formatDateTime } from '../lib/format';
import type { RFQMessage } from '../types';

interface RFQMessagesPanelProps {
  rfqId: number;
  userRole: 'buyer' | 'supplier';
  invitedSuppliers?: Array<{ supplier_company_id: number; supplier_name: string }>;
}

export const RFQMessagesPanel: React.FC<RFQMessagesPanelProps> = ({
  rfqId,
  userRole,
  invitedSuppliers = [],
}) => {
  const [selectedSupplierId, setSelectedSupplierId] = useState<number | null>(
    invitedSuppliers[0]?.supplier_company_id ?? null
  );
  const [messages, setMessages] = useState<RFQMessage[]>([]);
  const [notice, setNotice] = useState<string>(
    'Lưu ý: Kênh trao đổi chỉ dùng để làm rõ quy cách, số lượng, thời gian giao hoặc điều kiện. Báo giá chính thức bắt buộc phải gửi qua Biểu mẫu báo giá.'
  );
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (userRole === 'buyer' && !selectedSupplierId && invitedSuppliers.length > 0) {
      setSelectedSupplierId(invitedSuppliers[0].supplier_company_id);
    }
  }, [invitedSuppliers, selectedSupplierId, userRole]);

  const loadMessages = useCallback(async () => {
    if (userRole === 'buyer' && !selectedSupplierId) {
      setMessages([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const qs = userRole === 'buyer' && selectedSupplierId ? `?supplier_company_id=${selectedSupplierId}` : '';
      const data = await apiRequest<{ formal_quote_notice: string; messages: RFQMessage[] }>(
        `/api/rfqs/${rfqId}/messages${qs}`
      );
      setMessages(data.messages || []);
      if (data.formal_quote_notice) setNotice(data.formal_quote_notice);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không tải được lịch sử trao đổi.');
    } finally {
      setLoading(false);
    }
  }, [rfqId, selectedSupplierId, userRole]);

  useEffect(() => {
    void loadMessages();
  }, [loadMessages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;
    if (userRole === 'buyer' && !selectedSupplierId) return;

    setSending(true);
    setError(null);
    try {
      await apiRequest(`/api/rfqs/${rfqId}/messages`, {
        method: 'POST',
        body: {
          supplier_company_id: userRole === 'buyer' ? selectedSupplierId : undefined,
          content: content.trim(),
        },
      });
      setContent('');
      await loadMessages();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể gửi tin nhắn.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-[#DCE2EA] overflow-hidden">
      <div className="px-5 py-4 border-b border-[#EEF2F6] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <MessageSquare className="w-[18px] h-[18px] text-[#1B56A8]" strokeWidth={1.8} />
          <div>
            <h3 className="text-[14.5px] font-bold text-[#0F2537]">Trao đổi & Làm rõ yêu cầu theo RFQ</h3>
            <p className="text-[12px] text-[#64748B] flex items-center gap-1 mt-0.5">
              <Lock className="w-3.5 h-3.5 text-[#1B56A8]" />
              Luồng trao đổi riêng tư 1-1 — chỉ các bên liên quan xem được.
            </p>
          </div>
        </div>

        {userRole === 'buyer' && invitedSuppliers.length > 0 && (
          <div className="flex items-center gap-2">
            <label className="text-[12px] font-semibold text-[#525866] whitespace-nowrap">Luồng NCC:</label>
            <select
              value={selectedSupplierId ?? ''}
              onChange={(e) => setSelectedSupplierId(Number(e.target.value))}
              className="text-[13px] border border-[#CBD5E1] rounded-lg px-3 py-1.5 bg-white"
            >
              {invitedSuppliers.map((s) => (
                <option key={s.supplier_company_id} value={s.supplier_company_id}>
                  {s.supplier_name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className="px-5 py-2.5 bg-[#FFFBEB] border-b border-[#FDE68A] flex items-start gap-2 text-[12px] text-[#92400E]">
        <AlertCircle className="w-4 h-4 shrink-0 text-[#B4690E] mt-0.5" />
        <span>{notice}</span>
      </div>

      {userRole === 'buyer' && invitedSuppliers.length === 0 ? (
        <div className="p-8 text-center text-[13px] text-[#64748B]">
          Hãy mời ít nhất một Nhà cung cấp để bắt đầu trao đổi làm rõ yêu cầu.
        </div>
      ) : (
        <>
          <div className="p-5 space-y-3 max-h-80 overflow-y-auto bg-[#F8FAFC]">
            {loading && messages.length === 0 ? (
              <p className="text-[13px] text-[#64748B] text-center py-4">Đang tải trao đổi...</p>
            ) : messages.length === 0 ? (
              <p className="text-[13px] text-[#64748B] text-center py-6">
                Chưa có tin nhắn trao đổi nào trong luồng này.
              </p>
            ) : (
              messages.map((m) => {
                const isMine = m.sender_role === userRole;
                return (
                  <div key={m.id} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                    <div
                      className={`max-w-[85%] rounded-lg px-4 py-2.5 text-[13.5px] ${
                        isMine
                          ? 'bg-[#0F2537] text-white'
                          : 'bg-white border border-[#DCE2EA] text-[#0F172A]'
                      }`}
                    >
                      <div className={`text-[11px] font-medium mb-1 ${isMine ? 'text-[#93C5FD]' : 'text-[#64748B]'}`}>
                        {m.sender_name || (m.sender_role === 'buyer' ? 'Buyer' : 'Supplier')} •{' '}
                        {m.sender_role === 'buyer' ? 'Bên mua' : 'Nhà cung cấp'}
                      </div>
                      <p className="whitespace-pre-wrap leading-relaxed">{m.content}</p>
                    </div>
                    <span className="text-[11px] text-[#808694] mt-1 px-1 num">{formatDateTime(m.created_at)}</span>
                  </div>
                );
              })
            )}
          </div>

          {error && <div className="px-5 py-2 text-[12px] text-[#991B1B] bg-[#FEF2F2]">{error}</div>}

          <form onSubmit={handleSend} className="p-3.5 bg-white border-t border-[#EEF2F6] flex gap-2">
            <input
              type="text"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Nhập nội dung làm rõ quy cách, số lượng, thời gian giao..."
              className="flex-1 text-[13.5px] border border-[#CBD5E1] rounded-lg px-3.5 py-2"
            />
            <button
              type="submit"
              disabled={sending || !content.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0F2537] text-white text-[13px] font-semibold rounded-md hover:bg-[#193852] disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" /> Gửi
            </button>
          </form>
        </>
      )}
    </div>
  );
};
