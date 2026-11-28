const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'

async function request(path, options = {}) {
  const token = localStorage.getItem('foody_bd_token')
  const headers = { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(options.headers || {}) }
  if (token) headers.Authorization = `Bearer ${token}`

  const response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.message || 'Request failed')
  return data
}

export const api = {
  login: (email, password) => request('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  getMenu: () => request('/menu'),
  createMenuItem: (item) => request('/menu', { method: 'POST', body: JSON.stringify(item) }),
  updateMenuItem: (id, item) => request(`/menu/${id}`, { method: 'PUT', body: JSON.stringify(item) }),
  deleteMenuItem: (id) => request(`/menu/${id}`, { method: 'DELETE' }),
  createContact: (item) => request('/contacts', { method: 'POST', body: JSON.stringify(item) }),
  getContacts: () => request('/contacts'),
  updateContact: (id, patch) => request(`/contacts/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
  deleteContact: (id) => request(`/contacts/${id}`, { method: 'DELETE' }),
  createReservation: (item) => request('/reservations', { method: 'POST', body: JSON.stringify(item) }),
  getReservations: () => request('/reservations'),
  updateReservation: (id, status) => request(`/reservations/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  deleteReservation: (id) => request(`/reservations/${id}`, { method: 'DELETE' }),
  // Foody Bot — AI meal planner
  planMeal: (message, history = [], context = null) => request('/ai/plan', { method: 'POST', body: JSON.stringify({ message, history, context }) }),
}

export function isAuthenticated() {
  return Boolean(localStorage.getItem('foody_bd_token'))
}

export function logout() {
  localStorage.removeItem('foody_bd_token')
  localStorage.removeItem('foody_bd_admin')
}
