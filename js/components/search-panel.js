import { search, rebuildSearch } from '../api/search.api.js';
import { el, formatDate } from '../utils/dom.js';
import { actionButton, bindForm, empty, field, input, row, section, submitButton, success, text } from './support-ui.js';

function resultLink(label, href) {
  return el('a', { className: 'button button--ghost button--small', text: label, attrs: { href } });
}

function renderResults(target, results, role, selectConversation) {
  const folder = { CUSTOMER: 'cliente', AGENT: 'agente', ADMIN: 'administrador' }[role];
  const tickets = results.tickets || [];
  const articles = results.articles || [];
  const conversations = results.conversations || [];
  const ticketItems = tickets.map(ticket => {
    const card = el('article', { className: 'support-item' }, el('h3', { text: `${ticket.code} · ${ticket.title}` }),
      text(ticket.resolutionText || 'Sin solución registrada'), text(`Resolución: ${formatDate(ticket.resolvedAt)}`));
    if (folder) card.append(resultLink('Ver ticket', `/pages/${folder}/${role === 'CUSTOMER' ? 'ticket' : 'index'}.html?id=${encodeURIComponent(ticket.id)}`));
    return card;
  });
  const articleItems = articles.map(article => el('article', { className: 'support-item' },
    el('h3', { text: article.title }), text(article.content), text(`Actualizado: ${formatDate(article.updatedAt)}`)));
  const conversationItems = conversations.map(conversation => {
    const card = el('article', { className: 'support-item' }, el('h3', { text: `Conversación del ${formatDate(conversation.updatedAt)}` }));
    for (const message of conversation.messages || []) card.append(text(message.body));
    if (folder) card.append(resultLink('Ver conversación', `/pages/${folder}/chat.html?id=${encodeURIComponent(conversation.id)}`));
    else if (selectConversation) card.append(actionButton('Ver conversación', target.closest('main').querySelector('#page-notice'), () => selectConversation(conversation.id), true));
    return card;
  });
  target.replaceChildren(
    section(`Soluciones de tickets (${tickets.length})`, ...(tickets.length ? ticketItems : [empty('No hay coincidencias.') ])),
    section(`Artículos (${articles.length})`, ...(articles.length ? articleItems : [empty('No hay coincidencias.') ])),
    section(`Conversaciones (${conversations.length})`, ...(conversations.length ? conversationItems : [empty('No hay coincidencias.') ]))
  );
}

export function mountSearch(container, status, role, selectConversation) {
  const form = el('form', { className: 'support-actions' });
  const query = input('query', { type: 'search', required: '', minlength: 2, maxlength: 200, placeholder: 'Ej. devoluciones' });
  const results = el('div', {});
  form.append(field('Texto de búsqueda', query), submitButton('Buscar'));
  container.replaceChildren(section('Buscar en soluciones e historial autorizado', form), results);
  bindForm(form, status, async () => {
    results.replaceChildren(text('Buscando…'));
    try { renderResults(results, await search(query.value.trim(), role === 'GUEST'), role, selectConversation); }
    catch (error) { results.replaceChildren(); throw error; }
  });
  if (role === 'ADMIN') {
    container.prepend(row(actionButton('Reconstruir índices', status, async () => {
      const response = await rebuildSearch();
      success(status, response.message || 'Reconstrucción programada.');
    }, true)));
  }
}
