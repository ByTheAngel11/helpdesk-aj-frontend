import { apiRequest, jsonRequest } from './api-client.js';

const base = '/api/bot/admin';
const flow = id => `${base}/flows/${encodeURIComponent(id)}`;
const version = id => `${base}/versions/${encodeURIComponent(id)}`;
export const listFlows = () => apiRequest(`${base}/flows`);
export const getFlow = id => apiRequest(flow(id));
export const createFlow = name => jsonRequest(`${base}/flows`, 'POST', { name });
export const createDraft = id => jsonRequest(`${flow(id)}/versions`, 'POST');
export const saveGraph = (id, nodes) => jsonRequest(`${version(id)}/nodes`, 'PUT', { nodes });
export const publishVersion = id => jsonRequest(`${version(id)}/publish`, 'POST');
export const setFlowStatus = (id, isActive) => jsonRequest(`${flow(id)}/status`, 'PATCH', { isActive });
