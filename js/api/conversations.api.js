import { apiRequest } from './api-client.js';

const conversationPath = (id) =>
  `/api/conversations/${encodeURIComponent(id)}`;

export const createConversation = () =>
  apiRequest('/api/conversations', {
    method: 'POST',
    body: JSON.stringify({})
  });

export const getConversations = () =>
  apiRequest('/api/conversations');

export const getConversation = (id) =>
  apiRequest(conversationPath(id));

export const getMessages = (id, limit = 50, afterId) => {
  const params = new URLSearchParams({
    limit: String(limit)
  });

  if (afterId) {
    params.set('afterId', afterId);
  }

  return apiRequest(
    `${conversationPath(id)}/messages?${params}`
  );
};

export const sendMessage = (id, body, clientMessageId) =>
  apiRequest(`${conversationPath(id)}/messages`, {
    method: 'POST',
    body: JSON.stringify({
      body,
      clientMessageId
    })
  });

export const escalateConversation = (id, input) =>
  apiRequest(`${conversationPath(id)}/escalate`, {
    method: 'POST',
    body: JSON.stringify(input)
  });