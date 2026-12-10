import { apiRequest } from './api-client.js';

export const getProducts = () => apiRequest('/api/products');
const path = guest => guest ? '/api/guest/orders' : '/api/orders';
export const getOrders = (guest = false) => apiRequest(path(guest));
export const getOrder = (code, guest = false) => apiRequest(`${path(guest)}/${encodeURIComponent(code)}`);
