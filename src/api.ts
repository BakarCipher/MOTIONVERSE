export type User = {
  id: string;
  name: string;
  email: string;
  role: 'USER' | 'SUPER_ADMIN' | 'CONTENT_MANAGER' | 'CREATIVE_DESIGNER';
};
let csrf: string | null = null;
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}
export function setCsrf(value: string | null) {
  csrf = value;
}
export async function api<T = any>(url: string, options: RequestInit = {}): Promise<T> {
  const isForm = options.body instanceof FormData;
  const response = await fetch(`/api${url}`, {
    ...options,
    credentials: 'same-origin',
    headers: {
      ...(!isForm ? { 'Content-Type': 'application/json' } : {}),
      ...(csrf ? { 'x-csrf-token': csrf } : {}),
      ...options.headers,
    },
  });
  const data = await response.json().catch(() => ({ error: 'Unexpected server response.' }));
  if (!response.ok) throw new ApiError(data.error ?? 'Request failed.', response.status);
  return data;
}
export const send = (url: string, body: any = {}, method = 'POST') =>
  api(url, { method, body: JSON.stringify(body) });
export function download(data: Blob | string, filename: string, type = 'application/json') {
  const url =
    typeof data === 'string' && data.startsWith('data:')
      ? data
      : URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  if (url.startsWith('blob:')) setTimeout(() => URL.revokeObjectURL(url), 1000);
}
