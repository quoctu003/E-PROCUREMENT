import type { FileAttachment } from '../types';

const TOKEN_KEY = 'eprocure_access_token';

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    headers?: Record<string, string>;
  } = {}
): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    ...(options.headers || {}),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  let bodyToSend: BodyInit | undefined;
  if (options.body instanceof FormData) {
    bodyToSend = options.body;
  } else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    bodyToSend = JSON.stringify(options.body);
  }

  const res = await fetch(path, {
    method: options.method || 'GET',
    headers,
    body: bodyToSend,
  });

  if (!res.ok) {
    let msg = `Lỗi máy chủ (${res.status})`;
    try {
      const errData = await res.json();
      if (typeof errData?.detail === 'string') {
        msg = errData.detail;
      } else if (Array.isArray(errData?.detail) && errData.detail[0]?.msg) {
        msg = errData.detail.map((d: { loc?: string[]; msg: string }) => `${d.loc?.slice(-1)[0] || ''}: ${d.msg}`).join('; ');
      }
    } catch {
      // ignore json parse failure
    }
    throw new ApiError(msg, res.status);
  }

  if (res.status === 204) {
    return undefined as T;
  }
  return res.json() as Promise<T>;
}

export async function uploadAttachment(
  file: File,
  entityType: 'supplier_certification' | 'quote_attachment' | 'rfq_attachment',
  entityId?: number
): Promise<FileAttachment> {
  const form = new FormData();
  form.append('file', file);
  form.append('entity_type', entityType);
  if (entityId !== undefined) {
    form.append('entity_id', String(entityId));
  }
  return apiRequest<FileAttachment>('/api/files/upload', {
    method: 'POST',
    body: form,
  });
}

export async function downloadAttachment(fileId: number, filename: string): Promise<void> {
  const token = getToken();
  const res = await fetch(`/api/files/${fileId}/download`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    let msg = 'Không có quyền tải tài liệu này.';
    try {
      const d = await res.json();
      if (d?.detail) msg = d.detail;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
