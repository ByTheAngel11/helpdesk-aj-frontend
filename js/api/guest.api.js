import { apiRequest, jsonRequest } from './api-client.js';

const base = '/api/guest';
const session = `${base}/sessions/me`;
const conversation = id => `${base}/conversations/${encodeURIComponent(id)}`;
const ticket = id => `${base}/tickets/${encodeURIComponent(id)}`;

export const getGuestSession = () => apiRequest(session);
export const createGuestSession = () => jsonRequest(`${base}/sessions`, 'POST');
export const updateGuestIdentity = input => jsonRequest(session, 'PATCH', input);
export const requestGuestCode = () => jsonRequest(`${session}/verifications`, 'POST');
export const confirmGuestCode = code => jsonRequest(`${session}/verifications/confirm`, 'POST', { code });
export const endGuestSession = () => jsonRequest(session, 'DELETE');
export const createGuestConversation = () => jsonRequest(`${base}/conversations`, 'POST', {});
export const getGuestConversations = () => apiRequest(`${base}/conversations`);
export const getGuestConversation = id => apiRequest(conversation(id));
export function getGuestMessages(id, afterId) {
  const params = new URLSearchParams({ limit: '100' });
  if (afterId) params.set('afterId', afterId);
  return apiRequest(`${conversation(id)}/messages?${params}`);
}
export const sendGuestMessage = (id, body, clientMessageId) =>
  jsonRequest(`${conversation(id)}/messages`, 'POST', { body, clientMessageId });
export const getGuestFlows = () => apiRequest(`${base}/bot/flows`);
export const startGuestBot = (id, flowId) => jsonRequest(`${conversation(id)}/bot/start`, 'POST', { flowId });
export const getGuestBotState = id => apiRequest(`${conversation(id)}/bot/state`);
export const respondGuestBot = (id, input) => jsonRequest(`${conversation(id)}/bot/respond`, 'POST', input);
export const getGuestCategories = () => apiRequest(`${base}/categories`);
export const escalateGuest = (id, input) => jsonRequest(`${conversation(id)}/escalate`, 'POST', input);
export const getGuestTickets = () => apiRequest(`${base}/tickets`);
export const getGuestTicket = id => apiRequest(ticket(id));
export const getGuestTicketHistory = id => apiRequest(`${ticket(id)}/history`);
export const reopenGuestTicket = (id, reason) => jsonRequest(`${ticket(id)}/reopen`, 'PATCH', { reason });
