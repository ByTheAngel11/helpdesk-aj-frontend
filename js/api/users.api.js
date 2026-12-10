
import { apiRequest } from './api-client.js';

export const getUsers = () =>
  apiRequest('/api/users');

export const getUser = (id) =>
  apiRequest(`/api/users/${encodeURIComponent(id)}`);

export const createAgent = (input) =>
  apiRequest('/api/users/agents', {
    method: 'POST',
    body: JSON.stringify(input)
  });

export const updateUser = (id, input) =>
  apiRequest(`/api/users/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(input)
  });

export const updateUserStatus = (id, isActive) =>
  apiRequest(`/api/users/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ isActive })
  });
