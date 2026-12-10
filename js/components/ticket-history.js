
import { el, formatDate } from '../utils/dom.js';
import { priorities } from '../utils/roles.js';

const EVENT_LABELS = {
  CREATED: 'Ticket creado',
  ASSIGNED: 'Agente asignado',
  AUTO_ASSIGNED: 'Asignación automática',
  MANUAL_ASSIGNED: 'Asignación manual',
  TRANSFERRED: 'Ticket transferido',
  STARTED: 'Atención iniciada',
  RESOLVED: 'Ticket resuelto',
  REOPENED: 'Ticket reabierto',
  PRIORITY_CHANGED: 'Prioridad modificada'
};

function getEventDescription(event) {
  const details = event.details || {};

  switch (event.eventType) {
    case 'PRIORITY_CHANGED':
      return `${priorities[details.previousPriority]} → ${
        priorities[details.newPriority]
      }`;

    case 'TRANSFERRED':
    case 'MANUAL_ASSIGNED':
    case 'REOPENED':
      return details.reason || '';

    case 'RESOLVED':
      return details.resolutionText || '';

    default:
      return '';
  }
}

export function renderTicketHistory(container, history) {
  container.replaceChildren();

  if (!history.length) {
    container.append(
      el('li', {
        className: 'empty-state',
        text: 'No hay movimientos registrados.'
      })
    );

    return;
  }

  for (const event of [...history].reverse()) {
    const description = getEventDescription(event);

    const item = el(
      'li',
      { className: 'ticket-history__item' },
      el('strong', {
        text: EVENT_LABELS[event.eventType] ||
          'Actualización del ticket'
      }),
      el('time', {
        className: 'small-muted',
        text: formatDate(event.createdAt),
        attrs: { datetime: event.createdAt }
      })
    );

    if (description) {
      item.append(
        el('p', {
          className: 'ticket-history__description',
          text: description
        })
      );
    }

    container.append(item);
  }
}
