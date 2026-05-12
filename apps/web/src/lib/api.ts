const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

export async function api(path: string, options: RequestInit = {}) {
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
  const headers: Record<string, string> = { 'Content-Type': 'application/json', ...options.headers as any };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  
  // Don't set Content-Type for FormData
  if (options.body instanceof FormData) {
    delete headers['Content-Type'];
  }

  const res = await fetch(`${API_URL}${path}`, { ...options, headers });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || 'Request failed');
  return data;
}

export const authApi = {
  register: (email: string, password: string, name: string) =>
    api('/api/v1/auth/register', { method: 'POST', body: JSON.stringify({ email, password, name }) }),
  login: (email: string, password: string) =>
    api('/api/v1/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  me: () => api('/api/v1/auth/me'),
};

export const workspaceApi = {
  list: () => api('/api/v1/workspaces'),
  create: (name: string) => api('/api/v1/workspaces', { method: 'POST', body: JSON.stringify({ name }) }),
  dashboards: (id: string) => api(`/api/v1/workspaces/${id}/dashboards`),
  createDashboard: (id: string, title: string) =>
    api(`/api/v1/workspaces/${id}/dashboards`, { method: 'POST', body: JSON.stringify({ title }) }),
};

export const dashboardApi = {
  get: (id: string) => api(`/api/v1/dashboards/${id}`),
  update: (id: string, data: any) => api(`/api/v1/dashboards/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  delete: (id: string) => api(`/api/v1/dashboards/${id}`, { method: 'DELETE' }),
  share: (id: string) => api(`/api/v1/dashboards/${id}/share`, { method: 'POST' }),
  addWidget: (id: string, widget: any) =>
    api(`/api/v1/dashboards/${id}/widgets`, { method: 'POST', body: JSON.stringify(widget) }),
};

export const widgetApi = {
  update: (id: string, data: any) => api(`/api/v1/widgets/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  delete: (id: string) => api(`/api/v1/widgets/${id}`, { method: 'DELETE' }),
};

export const datasourceApi = {
  upload: (formData: FormData) => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    return fetch(`${API_URL}/api/v1/datasources/upload`, {
      method: 'POST',
      headers: token ? { 'Authorization': `Bearer ${token}` } : {},
      body: formData
    }).then(r => r.json());
  },
  list: (workspaceId: string) => api(`/api/v1/datasources?workspaceId=${workspaceId}`),
  data: (id: string) => api(`/api/v1/datasources/${id}/data`),
  preview: (id: string) => api(`/api/v1/datasources/${id}/preview`),
};
