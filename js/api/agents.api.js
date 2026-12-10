import { apiRequest } from './api-client.js';

export const getAgents = () => apiRequest('/api/agents');
export const changeAvailability = (availability) => apiRequest('/api/agents/me/availability', {
  method: 'PATCH', body: JSON.stringify({ availability })
});
export const dispatch = () => apiRequest('/api/agents/dispatch', { method: 'POST', body: JSON.stringify({}) });

export const getMyAvailability = () =>
  apiRequest('/api/agents/me/availability');