import { apiRequest, jsonRequest } from './api-client.js';

const base = '/api/sla/admin';
export const getPolicies = () => apiRequest(`${base}/policies`);
export const updatePolicy = (priority, input) => jsonRequest(`${base}/policies/${encodeURIComponent(priority)}`, 'PATCH', input);
export const getBusinessHours = () => apiRequest(`${base}/business-hours`);
export const saveBusinessHours = hours => jsonRequest(`${base}/business-hours`, 'PUT', { hours });
export const getSettings = () => apiRequest(`${base}/settings`);
export const updateTimezone = timezone => jsonRequest(`${base}/settings`, 'PATCH', { timezone });
export const getCycles = ticketId => apiRequest(`${base}/cycles${ticketId ? `?ticketId=${encodeURIComponent(ticketId)}` : ''}`);
export const getTicketCycles = ticketId => apiRequest(`/api/tickets/${encodeURIComponent(ticketId)}/sla`);
