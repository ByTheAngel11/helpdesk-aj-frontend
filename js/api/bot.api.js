import { apiRequest } from './api-client.js';

const conversationPath = (id) =>
  `/api/bot/conversations/${encodeURIComponent(id)}`;

export const getBotFlows = () =>
  apiRequest('/api/bot/flows');

export const startBot = (conversationId, flowId) =>
  apiRequest(`${conversationPath(conversationId)}/start`, {
    method: 'POST',
    body: JSON.stringify({ flowId })
  });

export const getBotState = (conversationId) =>
  apiRequest(`${conversationPath(conversationId)}/state`);

export const respondToBot = (conversationId, input) =>
  apiRequest(`${conversationPath(conversationId)}/respond`, {
    method: 'POST',
    body: JSON.stringify(input)
  });