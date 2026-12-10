import { getTicket, reopenTicket, getTicketHistory } from '../api/tickets.api.js';
import { requireSession } from '../utils/session.js';
import { renderLayout } from '../components/layout.js';
import { el, formatDate, showMessage, setBusy } from '../utils/dom.js';
import { priorities, statuses } from '../utils/roles.js';
import { attachmentForm, renderAttachments } from '../components/attachments.js';
import { ticketCycles } from '../components/sla-cycles.js';
import {
  renderTicketHistory
} from '../components/ticket-history.js';

const REOPEN_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

const user = await requireSession(['CUSTOMER']);
if (user) {
  renderLayout(user, 'Mis tickets');
  const params = new URLSearchParams(window.location.search);
  const id = params.get('id');
  const info = document.querySelector('#detail-message');
  const content = document.querySelector('#ticket-content');
  const form = document.querySelector('#reopen-form');
  async function load() {
    if (!id) { showMessage(info, 'No se proporcionó un ticket.', true); return; }
    try {
      const { ticket } = await getTicket(id);
      content.replaceChildren(
        el('div', { className: 'detail-heading' },
          el('div', {}, el('span', { className: 'ticket-code', text: ticket.code }), el('h2', { text: ticket.title })),
          el('span', { className: `pill pill--${ticket.status.toLowerCase()}`, text: statuses[ticket.status] })
        ),
        el('dl', { className: 'detail-grid' },
          el('div', {}, el('dt', { text: 'Prioridad' }), el('dd', { text: priorities[ticket.priority] })),
          el('div', {}, el('dt', { text: 'Creado' }), el('dd', { text: formatDate(ticket.createdAt) })),
          el('div', {}, el('dt', { text: 'Actualizado' }), el('dd', { text: formatDate(ticket.updatedAt) })),
          el('div', {}, el('dt', { text: 'Estado' }), el('dd', { text: statuses[ticket.status] }))
        ),
        el('h3', { text: 'Descripción' }), el('p', { className: 'description', text: ticket.description || 'Sin descripción' })
      );
      if (ticket.resolutionText) {
        content.append(el('div', { className: 'resolution-box' },
          el('strong', { text: 'Solución registrada' }), el('p', { text: ticket.resolutionText })));
      }
      content.append(el('h3', { text: 'Archivos adjuntos' }), renderAttachments(ticket.attachments),
        ...(ticket.status !== 'RESOLVED' ? [attachmentForm('ticketId', ticket.id, false, load)] : []), ticketCycles(ticket.id));
      const canReopen =
        ticket.status === 'RESOLVED' &&
        Boolean(ticket.resolvedAt) &&
        Date.now() - new Date(ticket.resolvedAt).getTime() <=
          REOPEN_WINDOW_MS;

      form.hidden = !canReopen;
      const log = document.querySelector('#ticket-history');

      try {
        const { history } = await getTicketHistory(id);

        renderTicketHistory(log, history || []);
      } catch {
        log.replaceChildren(
          el('li', {
            className: 'small-muted',
            text: 'No fue posible consultar el historial.'
          })
        );
      }
    } catch (error) { showMessage(info, error.message, true); }
  }
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = form.querySelector('[type=submit]');
    setBusy(button, true);
    try { await reopenTicket(id, form.elements.reason.value.trim()); form.reset(); await load(); showMessage(info, 'Solicitud reabierta correctamente.'); }
    catch (error) { showMessage(info, error.message, true); }
    finally { setBusy(button, false); }
  });
  await load();
}
