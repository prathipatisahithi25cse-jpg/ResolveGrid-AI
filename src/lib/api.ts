import type {
  AdminAuthStatus,
  AdminDashboardStats,
  AdminUser,
  ComplaintAdminRecord,
  ComplaintPublicRecord,
  ComplaintStatus,
  ComplaintSubmissionPayload,
  Department,
  DepartmentCode,
  PublicOverviewStats,
} from '../types';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function requestJson<T>(url: string, options: RequestInit = {}, token?: string | null): Promise<T> {
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> | undefined),
  };

  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(url, { ...options, headers });
  const text = await res.text();
  let payload: Record<string, unknown> = {};
  if (text) {
    try {
      payload = JSON.parse(text) as Record<string, unknown>;
    } catch {
      payload = { error: text };
    }
  }

  if (!res.ok) {
    const message =
      typeof payload.error === 'string' && payload.error.length > 0
        ? payload.error
        : `Request failed with status ${res.status}`;
    throw new ApiError(message, res.status);
  }

  return payload as unknown as T;
}

export function fetchOverview(): Promise<PublicOverviewStats> {
  return requestJson<PublicOverviewStats>('/api/overview');
}

export function fetchDepartments(): Promise<{ departments: Department[] }> {
  return requestJson<{ departments: Department[] }>('/api/departments');
}

export function fetchPublicComplaints(params?: {
  department?: string;
  priority?: string;
  status?: string;
  limit?: number;
}): Promise<{ complaints: ComplaintPublicRecord[] }> {
  const search = new URLSearchParams();
  if (params?.department) search.set('department', params.department);
  if (params?.priority) search.set('priority', params.priority);
  if (params?.status) search.set('status', params.status);
  if (params?.limit) search.set('limit', String(params.limit));
  const qs = search.toString();
  return requestJson<{ complaints: ComplaintPublicRecord[] }>(
    qs ? `/api/complaints?${qs}` : '/api/complaints',
  );
}

export function trackComplaint(trackingId: string): Promise<{ complaint: ComplaintPublicRecord }> {
  return requestJson<{ complaint: ComplaintPublicRecord }>(
    `/api/complaints/track/${encodeURIComponent(trackingId.trim())}`,
  );
}

export function submitComplaint(
  payload: ComplaintSubmissionPayload,
): Promise<{ complaint: ComplaintPublicRecord }> {
  return requestJson<{ complaint: ComplaintPublicRecord }>('/api/complaints', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchAdminAuthStatus(token?: string | null): Promise<AdminAuthStatus> {
  return requestJson<AdminAuthStatus>('/api/admin/auth/status', {}, token);
}

export function bootstrapAdmin(payload: {
  fullName: string;
  email: string;
  password: string;
}): Promise<{ token: string; expiresAt: string; admin: AdminUser }> {
  return requestJson('/api/admin/auth/bootstrap', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function loginAdmin(payload: {
  email: string;
  password: string;
}): Promise<{ token: string; expiresAt: string; admin: AdminUser }> {
  return requestJson('/api/admin/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function logoutAdmin(token: string): Promise<{ ok: boolean }> {
  return requestJson('/api/admin/auth/logout', { method: 'POST' }, token);
}

export function fetchAdminDashboard(token: string): Promise<AdminDashboardStats> {
  return requestJson<AdminDashboardStats>('/api/admin/dashboard', {}, token);
}

export function fetchAdminComplaints(
  token: string,
  filters: {
    search?: string;
    category?: string;
    priority?: string;
    department?: string;
    status?: string;
  },
): Promise<{ complaints: ComplaintAdminRecord[] }> {
  const params = new URLSearchParams();
  if (filters.search) params.set('search', filters.search);
  if (filters.category) params.set('category', filters.category);
  if (filters.priority) params.set('priority', filters.priority);
  if (filters.department) params.set('department', filters.department);
  if (filters.status) params.set('status', filters.status);
  const qs = params.toString();
  return requestJson<{ complaints: ComplaintAdminRecord[] }>(
    qs ? `/api/admin/complaints?${qs}` : '/api/admin/complaints',
    {},
    token,
  );
}

export function updateComplaintStatus(
  token: string,
  complaintId: number,
  payload: {
    status: ComplaintStatus;
    note?: string;
    departmentCode?: DepartmentCode;
  },
): Promise<{ complaint: ComplaintAdminRecord }> {
  return requestJson<{ complaint: ComplaintAdminRecord }>(
    `/api/complaints/${complaintId}/status`,
    {
      method: 'PUT',
      body: JSON.stringify(payload),
    },
    token,
  );
}

export function deleteAdminComplaint(
  token: string,
  complaintId: number,
): Promise<{ deleted: boolean; id: number }> {
  return requestJson(`/api/admin/complaints/${complaintId}`, { method: 'DELETE' }, token);
}
