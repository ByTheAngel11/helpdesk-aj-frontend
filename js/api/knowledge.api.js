import { apiRequest, jsonRequest } from './api-client.js';

const base = '/api/knowledge';
const article = id => `${base}/${encodeURIComponent(id)}`;
export const getArticles = () => apiRequest(base);
export const getArticle = id => apiRequest(article(id));
export const createArticle = input => jsonRequest(base, 'POST', input);
export const updateArticle = (id, input) => jsonRequest(article(id), 'PATCH', input);
export const setArticleStatus = (id, isActive) => jsonRequest(`${article(id)}/status`, 'PATCH', { isActive });
