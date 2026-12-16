import axios from 'axios';

const envApiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();
const API_BASE_URL = (
  envApiBaseUrl || (import.meta.env.PROD ? '/api' : 'http://localhost:5000/api')
).replace(/\/+$/, '');

export const TOKEN_STORAGE_KEY = 'zinmatt_jwt_token';
export const USER_STORAGE_KEY = 'zinmatt_user_profile';

const BACKEND_UNREACHABLE_MSG = import.meta.env.PROD
  ? 'Unable to connect to the Zinmatt CRM API. Please try again in a moment.'
  : `Unable to connect to backend server (${API_BASE_URL}). Please ensure the backend server is running.`;

export const http = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

http.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

function formatApiError(err) {
  if (!err?.response) {
    return new Error(BACKEND_UNREACHABLE_MSG);
  }
  return new Error(
    err.response?.data?.message ||
      err.message ||
      'Request failed. Please try again.'
  );
}

async function callApi(requestPromise) {
  try {
    const res = await requestPromise;
    return res.data;
  } catch (err) {
    throw formatApiError(err);
  }
}

export const api = {
  isDemoMode: () => false,

  register(payload) {
    return callApi(http.post('/auth/register', payload));
  },

  login(payload) {
    return callApi(http.post('/auth/login', payload));
  },

  getMe() {
    return callApi(
      http.get('/auth/me', {
        headers: { 'Cache-Control': 'no-cache' },
      })
    );
  },

  updateProfile(payload) {
    return callApi(http.patch('/auth/profile', payload));
  },

  // Executive & shared ticket endpoints
  getMyTickets(params = {}) {
    return callApi(http.get('/tickets/my', { params }));
  },

  getDepartmentQueue() {
    return callApi(http.get('/tickets/department'));
  },

  getExecutives() {
    return callApi(http.get('/tickets/executives'));
  },

  getStudentHistory(mobile) {
    return callApi(
      http.get('/tickets/student-history', { params: { mobile } })
    );
  },

  getAllTickets(params = {}) {
    return callApi(http.get('/tickets/all', { params }));
  },

  createTicket(payload) {
    return callApi(http.post('/tickets', payload));
  },

  updateTicket(ticketId, payload) {
    return callApi(http.patch(`/tickets/${ticketId}`, payload));
  },

  claimTicket(ticketId) {
    return callApi(http.patch(`/tickets/${ticketId}/claim`));
  },

  updateTicketStatus(ticketId, status) {
    return callApi(http.patch(`/tickets/${ticketId}/status`, { status }));
  },

  assignTicket(ticketId, assignedTo) {
    return callApi(http.patch(`/tickets/${ticketId}/assign`, { assignedTo }));
  },

  addTicketReply(ticketId, payload) {
    return callApi(http.post(`/tickets/${ticketId}/replies`, payload));
  },

  deleteTicket(ticketId) {
    return callApi(http.delete(`/tickets/${ticketId}`));
  },

  bulkDeleteTickets(ids) {
    return callApi(http.post('/tickets/bulk-delete', { ids }));
  },

  // Admin Master Portal endpoints
  getAdminOverview() {
    return callApi(http.get('/admin/overview'));
  },

  getAdminUsers() {
    return callApi(http.get('/admin/users'));
  },

  createAdminUser(payload) {
    return callApi(http.post('/admin/users', payload));
  },

  updateAdminUser(userId, payload) {
    return callApi(http.patch(`/admin/users/${userId}`, payload));
  },

  resetAdminUserPassword(userId, password) {
    return callApi(
      http.patch(`/admin/users/${userId}/reset-password`, { password })
    );
  },

  getAdminUserTickets(userId) {
    return callApi(http.get(`/admin/users/${userId}/tickets`));
  },
};

export default api;
