import type { Booking, Complaint, Dashboard, Quote, User } from './types';

const TOKEN_KEY = 'jalsetu.token';

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t: string) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

export class ApiError extends Error {
  constructor(public status: number, message: string, public details?: { field: string; message: string }[]) {
    super(message);
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = tokenStore.get();
  const res = await fetch(`/api${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });
  const body = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    const details = body?.details as { field: string; message: string }[] | undefined;
    const msg = details?.length ? details.map((d) => d.message).join('. ') : body?.error ?? res.statusText;
    throw new ApiError(res.status, msg, details);
  }
  return body as T;
}

const json = (data: unknown) => JSON.stringify(data);

export const api = {
  login: (email: string, password: string) => request<{ token: string; user: User }>('/auth/login', { method: 'POST', body: json({ email, password }) }),
  register: (data: { name: string; email: string; password: string; flatNo: string; joinCode: string }) =>
    request<{ token: string; user: User }>('/auth/register', { method: 'POST', body: json(data) }),
  me: () => request<User>('/auth/me'),
  dashboard: (societyId: number) => request<Dashboard>(`/societies/${societyId}/dashboard`),
  addReading: (societyId: number, levelL: number) => request(`/societies/${societyId}/readings`, { method: 'POST', body: json({ levelL }) }),
  quotes: (capacityL: number, distanceKm?: number) =>
    request<{ capacityL: number; distanceKm: number; quotes: Quote[] }>(
      `/vendors/quotes?capacityL=${capacityL}${distanceKm !== undefined ? `&distanceKm=${distanceKm}` : ''}`,
    ),
  bookings: (status?: string) => request<Booking[]>(`/bookings${status ? `?status=${status}` : ''}`),
  createBooking: (data: { vendorId: number; capacityL: number; slotDate: string; slotWindow: string; notes?: string }) =>
    request<Booking>('/bookings', { method: 'POST', body: json(data) }),
  transition: (id: number, data: Record<string, unknown>) => request<Booking>(`/bookings/${id}/status`, { method: 'PATCH', body: json(data) }),
  complaints: () => request<Complaint[]>('/complaints'),
  createComplaint: (data: { category: string; description: string }) => request<Complaint>('/complaints', { method: 'POST', body: json(data) }),
  updateComplaint: (id: number, data: { status: string; managerNote?: string }) =>
    request<Complaint>(`/complaints/${id}`, { method: 'PATCH', body: json(data) }),
};
