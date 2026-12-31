import React, { useEffect, useState } from 'react';
import { Download, Save, Upload } from 'lucide-react';
import { apiRequest, downloadAttachment, uploadAttachment } from '../../lib/api';
import { formatFileSize, SUPPLIER_CATEGORIES } from '../../lib/format';
import type { Company, FileAttachment } from '../../types';

export const SupplierProfilePage: React.FC = () => {
  const [company, setCompany] = useState<Company | null>(null);
  const [certs, setCerts] = useState<FileAttachment[]>([]);
  const [form, setForm] = useState({
    address: '',
    contact_name: '',
    phone: '',
    category: SUPPLIER_CATEGORIES[0],
    products_services: '',
    capabilities: '',
    certifications_summary: '',
    years_in_business: '',
  });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const loadProfile = async () => {
    const data = await apiRequest<{ company: Company; certifications: FileAttachment[] }>('/api/supplier/profile');
    setCompany(data.company);
    setCerts(data.certifications || []);
    setForm({
      address: data.company.address || '',
      contact_name: data.company.contact_name || '',
      phone: data.company.phone || '',
      category: data.company.category || SUPPLIER_CATEGORIES[0],
      products_services: data.company.products_services || '',
      capabilities: data.company.capabilities || '',
      certifications_summary: data.company.certifications_summary || '',
      years_in_business: data.company.years_in_business ? String(data.company.years_in_business) : '',
    });
  };

  useEffect(() => {
    void loadProfile();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await apiRequest<{ message: string }>('/api/supplier/profile', {
        method: 'PUT',
        body: {
          ...form,
          years_in_business: form.years_in_business ? Number(form.years_in_business) : null,
        },
      });
      setMsg(res.message);
      await loadProfile();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Cập nhật hồ sơ thất bại.');
    } finally {
      setSaving(false);
    }
  };

  const handleUploadCert = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setErr(null);
    try {
      await uploadAttachment(file, 'supplier_certification');
      setMsg(`Đã tải lên tệp chứng nhận "${file.name}".`);
      await loadProfile();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Tải lên tệp thất bại.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  if (!company) return <div className="p-8 text-center text-sm text-[#475569]">Đang tải hồ sơ doanh nghiệp...</div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0F2537]">Hồ sơ doanh nghiệp & Danh mục cung cấp</h1>
        <p className="text-sm text-[#475569] mt-1">
          Cập nhật năng lực sản xuất, danh mục hàng hóa/dịch vụ và hồ sơ chứng nhận để Buyer dễ dàng tìm kiếm và mời chào giá.
        </p>
      </div>

      {msg && <div className="p-3.5 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-sm text-[#1B56A8]">{msg}</div>}
      {err && <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#991B1B]">{err}</div>}

      <form onSubmit={handleSave} className="bg-white rounded-xl border border-[#DCE2EA] p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#F8FAFC] p-4 rounded-xl border border-[#EEF2F6] text-sm">
          <div>
            <span className="text-xs font-semibold text-[#475569] block">Tên doanh nghiệp</span>
            <strong className="text-[#0F2537]">{company.name}</strong>
          </div>
          <div>
            <span className="text-xs font-semibold text-[#475569] block">Mã số thuế / Email</span>
            <strong className="font-mono text-[#0F2537]">{company.tax_code}</strong> • {company.email}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Người liên hệ</label>
            <input
              type="text"
              value={form.contact_name}
              onChange={(e) => setForm({ ...form, contact_name: e.target.value })}
              className="w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Số điện thoại</label>
            <input
              type="text"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">Địa chỉ</label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nhóm hàng cung cấp</label>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2 text-sm"
            >
              {SUPPLIER_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Số năm hoạt động</label>
            <input
              type="number"
              min={0}
              value={form.years_in_business}
              onChange={(e) => setForm({ ...form, years_in_business: e.target.value })}
              className="w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">Danh mục sản phẩm / dịch vụ</label>
            <textarea
              rows={2}
              value={form.products_services}
              onChange={(e) => setForm({ ...form, products_services: e.target.value })}
              className="w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">Năng lực cung ứng & Giao hàng</label>
            <textarea
              rows={2}
              value={form.capabilities}
              onChange={(e) => setForm({ ...form, capabilities: e.target.value })}
              className="w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">Tóm tắt chứng nhận chất lượng</label>
            <input
              type="text"
              value={form.certifications_summary}
              onChange={(e) => setForm({ ...form, certifications_summary: e.target.value })}
              className="w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F2537] hover:bg-[#193852] text-white text-sm font-semibold disabled:opacity-50"
        >
          <Save className="w-4 h-4" /> {saving ? 'Đang lưu...' : 'Lưu cập nhật hồ sơ'}
        </button>
      </form>

      {/* Certifications Files */}
      <div className="bg-white rounded-xl border border-[#DCE2EA] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="font-bold text-[#0F2537]">Tài liệu chứng nhận & Hồ sơ năng lực ({certs.length})</h2>
            <p className="text-xs text-[#475569]">Buyer đã xác minh có thể xem/tải các hồ sơ này khi đánh giá NCC.</p>
          </div>
          <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#EFF6FF] text-[#1B56A8] hover:bg-[#DBEAFE] text-xs font-semibold cursor-pointer">
            <Upload className="w-4 h-4" /> {uploading ? 'Đang tải lên...' : 'Tải thêm tài liệu'}
            <input
              type="file"
              className="hidden"
              accept=".pdf,.png,.jpg,.jpeg,.doc,.docx,.txt,.xlsx"
              onChange={handleUploadCert}
              disabled={uploading}
            />
          </label>
        </div>

        {certs.length === 0 ? (
          <p className="text-xs text-[#475569]">Chưa có tệp chứng nhận nào được tải lên.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {certs.map((c) => (
              <button
                key={c.id}
                onClick={() => downloadAttachment(c.id, c.original_filename)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#DCE2EA] bg-[#F8FAFC] hover:bg-[#EFF6FF] hover:text-[#1B56A8] text-xs font-medium"
              >
                <Download className="w-3.5 h-3.5" /> {c.original_filename} ({formatFileSize(c.file_size)})
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
