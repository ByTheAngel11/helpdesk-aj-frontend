
import { apiRequest } from './api-client.js';

export const getAdminCategories = () =>
  apiRequest('/api/categories');

export const createCategory = (input) =>
  apiRequest('/api/categories', {
    method: 'POST',
    body: JSON.stringify(input)
  });

export const updateCategory = (id, input) =>
  apiRequest(`/api/categories/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(input)
  });

export const deactivateCategory = (id) =>
  apiRequest(`/api/categories/${encodeURIComponent(id)}/deactivate`, {
    method: 'PATCH'
  });
