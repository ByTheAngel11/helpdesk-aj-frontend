import { apiRequest } from './api-client.js';

export const getTickets = () => apiRequest('/api/tickets');
export const getTicket = (id) => apiRequest(`/api/tickets/${encodeURIComponent(id)}`);
export const getCategories = () => apiRequest('/api/tickets/categories');
export const createTicket = (input) => apiRequest('/api/tickets', { method: 'POST', body: JSON.stringify(input) });
export const startTicket = (id) => apiRequest(`/api/tickets/${encodeURIComponent(id)}/start`, { method: 'PATCH' });
export const resolveTicket = (id, resolutionText) => apiRequest(`/api/tickets/${encodeURIComponent(id)}/resolve`, {
  method: 'PATCH', body: JSON.stringify({ resolutionText })
});
export const reopenTicket = (id, reason) => apiRequest(`/api/tickets/${encodeURIComponent(id)}/reopen`, {
  method: 'PATCH', body: JSON.stringify({ reason })
});
export const getTicketHistory = (id) => apiRequest(`/api/tickets/${encodeURIComponent(id)}/history`);

export const assignTicket = (id, toAgentId, reason) =>
  apiRequest(`/api/tickets/${encodeURIComponent(id)}/assign`, {
    method: 'POST',
    body: JSON.stringify({
      toAgentId,
      ...(reason ? { reason } : {})
    })
  });