import { el, formatDate } from '../utils/dom.js';
import { priorities, statuses } from '../utils/roles.js';

export function ticketListRow(ticket) {
  const ticketData = ticket.ticket || ticket;
  const link = el('a', { className: 'ticket-row', attrs: { href: `/pages/cliente/ticket.html?id=${encodeURIComponent(ticketData.id)}` } });
  link.append(
    el('div', { className: 'ticket-row__main' },
      el('span', { className: 'ticket-code', text: ticketData.code }),
      el('strong', { text: ticketData.title }),
      el('span', { className: 'small-muted', text: formatDate(ticketData.updatedAt || ticketData.createdAt) })
    ),
    el('div', { className: 'ticket-row__meta' },
      el('span', { className: `pill pill--${ticketData.status?.toLowerCase() || 'open'}`, text: statuses[ticketData.status] || ticketData.status }),
      el('span', { className: 'small-muted', text: priorities[ticketData.priority] || ticketData.priority })
    )
  );
  return link;
}
export function renderTicketRows(target, tickets) {
  target.replaceChildren();
  if (!tickets.length) {
    target.append(el('div', { className: 'empty-state' },
      el('strong', { text: 'No hay tickets para mostrar' }),
      el('p', { text: 'Cuando se registren solicitudes aparecerán aquí.' })));
    return;
  }
  for (const ticket of tickets) { target.append(ticketListRow(ticket)); }
}
