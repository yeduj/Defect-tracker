const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';
const DEFAULT_USER_ID = import.meta.env.VITE_USER_ID || '';
const TOKEN_KEY = 'dev_tracker_auth_token';

let authToken = typeof window !== 'undefined' ? window.localStorage.getItem(TOKEN_KEY) : null;

export function setAuthToken(token) {
  authToken = token || null;
  if (typeof window !== 'undefined') {
    if (authToken) {
      window.localStorage.setItem(TOKEN_KEY, authToken);
    } else {
      window.localStorage.removeItem(TOKEN_KEY);
    }
  }
}

export function getAuthToken() {
  return authToken;
}

export function clearAuthToken() {
  setAuthToken(null);
}

async function request(path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (authToken && !options.skipAuth) {
    headers.Authorization = `Bearer ${authToken}`;
  } else if (DEFAULT_USER_ID) {
    headers['x-user-id'] = DEFAULT_USER_ID;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const contentType = response.headers.get('content-type') || '';
    let message = `Request failed (${response.status})`;

    if (contentType.includes('application/json')) {
      const data = await response.json();
      message = data.message || message;
    } else {
      const text = await response.text();
      message = text || message;
    }

    throw new Error(message);
  }

  if (response.status === 204) {
    return null;
  }

  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    return response.json();
  }

  return response.blob();
}

export const api = {
  register(payload) {
    return request('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
      skipAuth: true,
    });
  },

  login(payload) {
    return request('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
      skipAuth: true,
    });
  },

  me() {
    return request('/auth/me');
  },

  listUsers() {
    return request('/auth/users');
  },

  getTasks(params = {}) {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        query.set(key, value);
      }
    });

    const suffix = query.toString() ? `?${query.toString()}` : '';
    return request(`/tasks${suffix}`);
  },

  getTask(taskId) {
    return request(`/tasks/${taskId}`);
  },

  createTask(payload) {
    return request('/tasks', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  quickAddTask(payload) {
    return request('/tasks/quick-add', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  suggestPriority(params = {}) {
    const query = new URLSearchParams();
    if (params.title) query.set('title', params.title);
    if (params.description) query.set('description', params.description);
    const suffix = query.toString() ? `?${query.toString()}` : '';
    return request(`/tasks/priority/suggest${suffix}`);
  },

  updateTask(taskId, payload) {
    return request(`/tasks/${taskId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  quickUpdateTask(taskId, payload) {
    return request(`/tasks/${taskId}/quick`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  deleteTask(taskId) {
    return request(`/tasks/${taskId}`, { method: 'DELETE' });
  },

  startTaskTimer(taskId) {
    return request(`/tasks/${taskId}/timer/start`, { method: 'POST' });
  },

  pauseTaskTimer(taskId) {
    return request(`/tasks/${taskId}/timer/pause`, { method: 'POST' });
  },

  resumeTaskTimer(taskId) {
    return request(`/tasks/${taskId}/timer/resume`, { method: 'POST' });
  },

  stopTaskTimer(taskId) {
    return request(`/tasks/${taskId}/timer/stop`, { method: 'POST' });
  },

  getActiveTimers() {
    return request('/tasks/timers/active');
  },

  pauseAllTimers() {
    return request('/tasks/timers/pause-all', { method: 'POST' });
  },

  addSubtask(taskId, payload) {
    return request(`/tasks/${taskId}/subtasks`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateSubtask(taskId, subtaskId, payload) {
    return request(`/tasks/${taskId}/subtasks/${subtaskId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  deleteSubtask(taskId, subtaskId) {
    return request(`/tasks/${taskId}/subtasks/${subtaskId}`, { method: 'DELETE' });
  },

  startSubtaskTimer(taskId, subtaskId) {
    return request(`/tasks/${taskId}/subtasks/${subtaskId}/timer/start`, { method: 'POST' });
  },

  pauseSubtaskTimer(taskId, subtaskId) {
    return request(`/tasks/${taskId}/subtasks/${subtaskId}/timer/pause`, { method: 'POST' });
  },

  stopSubtaskTimer(taskId, subtaskId) {
    return request(`/tasks/${taskId}/subtasks/${subtaskId}/timer/stop`, { method: 'POST' });
  },

  getDashboard() {
    return request('/dashboard');
  },

  getReportSummary(period = 'daily') {
    return request(`/reports/summary?period=${period}`);
  },

  async exportReport(params = {}) {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        query.set(key, value);
      }
    });

    const headers = {};
    if (authToken) {
      headers.Authorization = `Bearer ${authToken}`;
    } else if (DEFAULT_USER_ID) {
      headers['x-user-id'] = DEFAULT_USER_ID;
    }

    const suffix = query.toString() ? `?${query.toString()}` : '';
    const response = await fetch(`${API_BASE}/reports/export${suffix}`, { headers });

    if (!response.ok) {
      throw new Error(`Export failed (${response.status})`);
    }

    const blob = await response.blob();
    const disposition = response.headers.get('content-disposition') || '';
    const match = disposition.match(/filename=([^;]+)/i);
    const filename = match ? match[1].replaceAll('"', '') : `task_report.${params.format || 'xlsx'}`;

    return { blob, filename };
  },
};
