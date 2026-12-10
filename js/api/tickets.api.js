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


export const changeTicketPriority = (id, priority) =>
  apiRequest(`/api/tickets/${encodeURIComponent(id)}/priority`, {
    method: 'PATCH',
    body: JSON.stringify({ priority })
  });

export const transferTicket = (id, toAgentId, reason) =>
  apiRequest(`/api/tickets/${encodeURIComponent(id)}/transfer`, {
    method: 'POST',
    body: JSON.stringify({ toAgentId, reason })
  });

export const createManualTicket = (input) =>
  apiRequest('/api/tickets/manual', {
    method: 'POST',
    body: JSON.stringify(input)
  });

export function getDuplicateTickets(categoryId, orderId) {
  const params = new URLSearchParams({ categoryId });

  if (orderId) {
    params.set('orderId', orderId);
  }

  return apiRequest(`/api/tickets/duplicates?${params}`);
}

export function getManualDuplicateTickets(
  customerId,
  categoryId,
  orderId
) {
  const params = new URLSearchParams({
    customerId,
    categoryId
  });

  if (orderId) {
    params.set('orderId', orderId);
  }

  return apiRequest(`/api/tickets/manual/duplicates?${params}`);
}
