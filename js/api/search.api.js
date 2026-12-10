import { apiRequest, jsonRequest } from './api-client.js';

export const search = (query, guest = false) => apiRequest(`${guest ? '/api/guest/search' : '/api/search'}?${new URLSearchParams({ q: query })}`);
export const rebuildSearch = () => jsonRequest('/api/search/reindex', 'POST');
