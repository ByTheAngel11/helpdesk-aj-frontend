import { apiRequest } from './api-client.js';

export const getCurrentUser = () => apiRequest('/api/auth/me');
export const login = (email, password) => apiRequest('/api/auth/login', {
  method: 'POST', body: JSON.stringify({ email, password })
});
export const register = (name, email, password) => apiRequest('/api/auth/register', {
  method: 'POST', body: JSON.stringify({ name, email, password })
});
export const logout = () => apiRequest('/api/auth/logout', { method: 'POST' });
