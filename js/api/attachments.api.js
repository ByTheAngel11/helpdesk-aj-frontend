import { apiRequest } from './api-client.js';

export const ATTACHMENT_ACCEPT = 'image/jpeg,image/png,application/pdf';
const path = guest => guest ? '/api/guest/attachments' : '/api/attachments';

export function validateAttachment(file) {
  if (!file || file.size < 1 || file.size > 5 * 1024 * 1024) {
    throw new Error('El archivo debe pesar entre 1 byte y 5 MB.');
  }
  if (!ATTACHMENT_ACCEPT.split(',').includes(file.type)) {
    throw new Error('Selecciona un archivo JPG, PNG o PDF.');
  }
}

export function uploadAttachment(file, parentType, parentId, guest = false) {
  validateAttachment(file);
  if (!['ticketId', 'messageId'].includes(parentType) || !parentId) {
    throw new Error('Selecciona un recurso para adjuntar el archivo.');
  }
  const body = new FormData();
  body.append(parentType, parentId);
  body.append('file', file, file.name);
  return apiRequest(path(guest), { method: 'POST', body });
}

export async function downloadAttachment(attachment, guest = false) {
  const blob = await apiRequest(`${path(guest)}/${encodeURIComponent(attachment.id)}`, { responseType: 'blob' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = attachment.originalName || 'archivo';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
