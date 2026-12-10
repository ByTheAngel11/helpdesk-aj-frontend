import { el, showMessage } from '../utils/dom.js';
import { ATTACHMENT_ACCEPT, uploadAttachment, downloadAttachment } from '../api/attachments.api.js';
import { actionButton, bindForm, field, notice, submitButton } from './support-ui.js';

export function renderAttachments(attachments = [], guest = false) {
  const list = el('div', { className: 'attachment-list' });
  if (!attachments.length) return list;
  const status = notice();
  for (const attachment of attachments) {
    list.append(actionButton(`↓ ${attachment.originalName} (${Math.ceil(attachment.sizeBytes / 1024)} KB)`, status,
      () => downloadAttachment(attachment, guest), true));
  }
  list.append(status);
  return list;
}

export function attachmentForm(parentType, parentId, guest, onUploaded) {
  const form = el('form', { className: 'attachment-form' });
  const picker = el('input', { attrs: { type: 'file', accept: ATTACHMENT_ACCEPT, required: '' } });
  const status = notice();
  form.append(field('Adjuntar JPG, PNG o PDF (máx. 5 MB)', picker), submitButton('Adjuntar'), status);
  bindForm(form, status, async () => {
    const { attachment } = await uploadAttachment(picker.files[0], parentType, parentId, guest);
    form.reset();
    showMessage(status, 'Archivo adjuntado correctamente.');
    await onUploaded?.(attachment);
  });
  return form;
}

export function messageAttachments(message, guest, canAttach, onUploaded) {
  const container = el('div', { className: 'message-attachments' }, renderAttachments(message.attachments, guest));
  if (canAttach) {
    const details = el('details', {}, el('summary', { text: 'Adjuntar archivo a este mensaje' }),
      attachmentForm('messageId', message.id, guest, onUploaded));
    container.append(details);
  }
  return container;
}
