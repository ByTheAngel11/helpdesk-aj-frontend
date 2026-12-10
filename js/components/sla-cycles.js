import { el, formatDate } from '../utils/dom.js';
import { getTicketCycles } from '../api/sla.api.js';
import { priorities } from '../utils/roles.js';
import { empty, text } from './support-ui.js';

function metric(label, target, completed, warning, breach) {
  const state = breach ? 'Incumplido' : completed ? 'Registrado' : warning ? 'Alerta preventiva' : 'En seguimiento';
  return text(`${label}: ${target} min · ${state}${completed ? ` · ${formatDate(completed)}` : ''}${breach ? ` · ${formatDate(breach)}` : ''}`);
}

export function renderCycles(container, cycles) {
  container.replaceChildren();
  if (!cycles.length) container.append(empty('No hay ciclos SLA registrados.'));
  for (const cycle of cycles) {
    container.append(el('article', { className: 'support-item' },
      el('h3', { text: `${cycle.ticket?.code || 'Ticket'} · Ciclo ${cycle.cycleNumber}` }),
      text(`Prioridad: ${priorities[cycle.prioritySnapshot] || cycle.prioritySnapshot} · Inicio: ${formatDate(cycle.startedAt)}`),
      metric('Primera respuesta', cycle.firstResponseTargetMinutes, cycle.firstRespondedAt, cycle.firstWarningAt, cycle.firstBreachedAt),
      metric('Resolución', cycle.resolutionTargetMinutes, cycle.resolvedAt, cycle.resolutionWarningAt, cycle.resolutionBreachedAt)));
  }
}

export function ticketCycles(ticketId) {
  const container = el('section', { className: 'support-item' }, el('h3', { text: 'Seguimiento SLA' }));
  const content = el('div', { text: 'Consultando SLA…' });
  container.append(content);
  getTicketCycles(ticketId).then(({ cycles }) => renderCycles(content, cycles)).catch(error => {
    content.textContent = error.message;
  });
  return container;
}
