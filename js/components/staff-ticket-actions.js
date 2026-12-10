
import {
  changeTicketPriority,
  getTicketHistory
} from '../api/tickets.api.js';

import { renderTicketHistory } from './ticket-history.js';
import { el, setBusy, showMessage } from '../utils/dom.js';

export function createStaffTicketActions(user, onUpdated) {
  const form = document.querySelector('#priority-form');
  const priority = document.querySelector('#ticket-priority');
  const history = document.querySelector('#staff-ticket-history');
  const section = document.querySelector('#ticket-history-section');
  const message = document.querySelector('#staff-message');
  const button = form.querySelector('[type=submit]');

  let selectedTicket = null;
  let isSubmitting = false;
  let selectionVersion = 0;

  function clear() {
    selectionVersion += 1;
    selectedTicket = null;

    form.hidden = true;
    section.hidden = true;

    history.replaceChildren();
  }

  function canChangePriority(ticket) {
    return Boolean(
      ticket &&
      ticket.status !== 'RESOLVED' &&
      (
        user.role === 'ADMIN' ||
        ticket.assignedAgentId === user.id
      )
    );
  }

  async function selectTicket(ticket) {
    const version = ++selectionVersion;

    selectedTicket = ticket;

    form.hidden = !canChangePriority(ticket);
    priority.value = ticket.priority;

    section.hidden = false;

    history.replaceChildren(
      el('li', {
        className: 'small-muted',
        text: 'Cargando historial…'
      })
    );

    try {
      const response = await getTicketHistory(ticket.id);

      if (version === selectionVersion) {
        renderTicketHistory(history, response.history || []);
      }
    } catch {
      if (version === selectionVersion) {
        history.replaceChildren(
          el('li', {
            className: 'small-muted',
            text: 'No fue posible consultar el historial.'
          })
        );
      }
    }
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();

    if (isSubmitting || !canChangePriority(selectedTicket)) {
      return;
    }

    const ticketId = selectedTicket.id;
    const newPriority = priority.value;

    isSubmitting = true;

    setBusy(button, true);
    priority.disabled = true;

    try {
      await changeTicketPriority(ticketId, newPriority);
      await onUpdated(ticketId);

      showMessage(
        message,
        'Prioridad actualizada correctamente.'
      );
    } catch (error) {
      showMessage(message, error.message, true);
    } finally {
      isSubmitting = false;

      setBusy(button, false);
      priority.disabled = false;
    }
  });

  return {
    clear,
    selectTicket
  };
}
