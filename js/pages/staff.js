import {
  getTickets,
  startTicket,
  resolveTicket,
  getTicket,
  assignTicket
} from '../api/tickets.api.js';
import {
  getAgents,
  getMyAvailability,
  changeAvailability,
  dispatch
} from '../api/agents.api.js';
import { requireSession } from '../utils/session.js';
import { renderLayout } from '../components/layout.js';
import { el, formatDate, showMessage, setBusy } from '../utils/dom.js';
import { priorities, statuses } from '../utils/roles.js';

const isAdmin = document.body.dataset.role === 'ADMIN';
const user = await requireSession(isAdmin ? ['ADMIN'] : ['AGENT']);
if (user) {
  renderLayout(user, isAdmin ? 'Supervisión' : 'Bandeja de tickets');
  document.querySelector('#greeting').textContent = isAdmin ? 'Centro de supervisión' : `Hola, ${user.name.split(' ')[0]}`;
  const rows = document.querySelector('#staff-tickets');
  const select = document.querySelector('#ticket-select');
  const message = document.querySelector('#staff-message');
  const availability = document.querySelector('#availability');
  let tickets = [];
  let selectedTicket = null;

  const assignmentForm = document.querySelector('#assignment-form');
  const targetAgent = document.querySelector('#target-agent');
  const assignmentReason = document.querySelector('#assignment-reason');

  async function reloadTickets() {
    try {
      const response = await getTickets();
      tickets = response.tickets || [];
      rows.replaceChildren();
      select.replaceChildren(el('option', { text: 'Selecciona un ticket', attrs: { value: '' } }));
      document.querySelector('#total-tickets').textContent = String(tickets.length);
      document.querySelector('#open-tickets').textContent = String(tickets.filter((t) => t.status !== 'RESOLVED').length);
      if (tickets.length === 0) { rows.append(el('p', { className: 'empty-state', text: 'No hay tickets registrados.' })); }
      for (const ticket of tickets) {
        const option = el('option', { text: `${ticket.code} — ${ticket.title}`, attrs: { value: ticket.id } });
        select.append(option);
        const line = el('button', { className: 'ticket-row ticket-row--button', attrs: { type: 'button' } },
          el('div', { className: 'ticket-row__main' },
            el('span', { className: 'ticket-code', text: ticket.code }), el('strong', { text: ticket.title }),
            el('span', { className: 'small-muted', text: formatDate(ticket.createdAt) })),
          el('div', { className: 'ticket-row__meta' },
            el('span', { className: `pill pill--${ticket.status.toLowerCase()}`, text: statuses[ticket.status] }),
            el('span', { className: 'small-muted', text: priorities[ticket.priority] })));
        line.addEventListener('click', () => { select.value = ticket.id; select.dispatchEvent(new Event('change')); });
        rows.append(line);
      }
    } catch (error) { showMessage(message, error.message, true); }
  }
  select.addEventListener('change', async () => {
    const detail = document.querySelector('#selected-ticket');
    if (!select.value) { detail.textContent = 'Selecciona un ticket para consultar sus datos.'; return; }
    selectedTicket = null;

    if (assignmentForm) {
      assignmentForm.hidden = true;
    }
    try {
      const { ticket } = await getTicket(select.value);

      selectedTicket = ticket;

      await loadAssignmentAgents(ticket);
      detail.replaceChildren(el('strong', { text: ticket.title }),
        el('p', { text: ticket.description || 'Sin descripción' }),
        el('p', { className: 'small-muted', text: `Estado: ${statuses[ticket.status]} · Agente: ${ticket.assignedAgentId || 'Sin asignar'}` }));
      const canChange = ticket.assignedAgentId === user.id;
      document.querySelector('#start-button').disabled = !canChange || ticket.status !== 'OPEN';
      document.querySelector('#resolve-button').disabled = !canChange || ticket.status !== 'IN_PROGRESS';
    } catch (error) { showMessage(message, error.message, true); }
  });

  async function withTicketAction(action) {
    if (!select.value) {
      showMessage(message, 'Selecciona un ticket.', true);
      return false;
    }

    try {
      await action(select.value);
      showMessage(message, 'Operación realizada correctamente.');
      await reloadTickets();

      return true;
    } catch (error) {
      showMessage(message, error.message, true);

      return false;
    }
  }
  document.querySelector('#start-button').addEventListener('click', () => withTicketAction(startTicket));
  document.querySelector('#resolve-form').addEventListener('submit', async (event) => {
    event.preventDefault();

    const form = event.currentTarget;
    const resolutionText = form.elements.resolutionText.value.trim();

    if (resolutionText.length < 10 || resolutionText.length > 5000) {
      showMessage(
        message,
        'La solución debe contener entre 10 y 5000 caracteres.',
        true
      );
      return;
    }

    const success = await withTicketAction(
      (id) => resolveTicket(id, resolutionText)
    );

    if (success) {
      form.reset();
    }
  });
    async function reloadAgents() {
    if (!isAdmin) {
      return;
    }

    try {
      const { agents } = await getAgents();
      const target = document.querySelector('#agents-list');

      target.replaceChildren();

      for (const agent of agents || []) {
        target.append(
          el('div', { className: 'agent-row' },
            el('strong', { text: agent.name }),
            el('span', {
              className: 'small-muted',
              text: `${agent.availability} · ${agent.activeTickets}/${agent.capacity} tickets`
            })
          )
        );
      }
    } catch (error) {
      showMessage(message, error.message, true);
    }
  }

  const availabilityForm = document.querySelector(
    '#availability-form'
  );

  const availabilityButton = availabilityForm.querySelector(
    '[type=submit]'
  );

  availabilityForm.hidden = false;

  availability.disabled = true;
  availabilityButton.disabled = true;

  async function loadAvailability() {
    try {
      const { agent } = await getMyAvailability();

      availability.value = agent.availability;
      availability.disabled = false;
      availabilityButton.disabled = false;
    } catch (error) {
      showMessage(message, error.message, true);
    }
  }

  availabilityForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    if (!availability.value) {
      showMessage(
        message,
        'Selecciona un estado válido.',
        true
      );

      return;
    }

    setBusy(availabilityButton, true);
    availability.disabled = true;

    try {
      const { agent } = await changeAvailability(
        availability.value
      );

      availability.value = agent.availability;

      showMessage(message, 'Disponibilidad actualizada.');

      await reloadTickets();
      await reloadAgents();
    } catch (error) {
      showMessage(message, error.message, true);
    } finally {
      setBusy(availabilityButton, false);
      availability.disabled = false;
    }
  });

  if (isAdmin) {
    const dispatchButton = document.querySelector('#dispatch-button');

    dispatchButton.hidden = false;

    dispatchButton.addEventListener('click', async () => {
      try {
        const result = await dispatch();

        showMessage(
          message,
          `Cola procesada. Asignaciones: ${result.assigned?.length ?? 0}.`
        );

        await reloadTickets();
        await reloadAgents();
      } catch (error) {
        showMessage(message, error.message, true);
      }
    });

      assignmentForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    if (!selectedTicket || !targetAgent.value) {
      showMessage(message, 'Selecciona un ticket y un agente.', true);
      return;
    }

    const reason = assignmentReason.value.trim();

    if (selectedTicket.assignedAgentId && reason.length < 5) {
      showMessage(
        message,
        'Debes indicar un motivo para la reasignación.',
        true
      );
      return;
    }

    const button = assignmentForm.querySelector('[type=submit]');

    setBusy(button, true);

    try {
      await assignTicket(
        selectedTicket.id,
        targetAgent.value,
        reason
      );

      showMessage(message, 'Ticket asignado correctamente.');

      selectedTicket = null;
      assignmentForm.hidden = true;

      await reloadTickets();
      await reloadAgents();
    } catch (error) {
      showMessage(message, error.message, true);
    } finally {
      setBusy(button, false);
    }
  });
  }

    async function loadAssignmentAgents(ticket) {
    if (!isAdmin || !assignmentForm) {
      return;
    }

    assignmentForm.hidden = true;

    if (!ticket || ticket.status === 'RESOLVED') {
      return;
    }

    const { agents } = await getAgents();

    const availableAgents = agents.filter((agent) =>
      agent.isActive &&
      agent.availability === 'AVAILABLE' &&
      agent.activeTickets < Math.min(agent.capacity, 5) &&
      agent.userId !== ticket.assignedAgentId
    );

    targetAgent.replaceChildren(
      el('option', {
        text: availableAgents.length
          ? 'Selecciona un agente'
          : 'No hay otros agentes disponibles',
        attrs: { value: '' }
      })
    );

    for (const agent of availableAgents) {
      targetAgent.append(
        el('option', {
          text: `${agent.name} (${agent.activeTickets}/${agent.capacity})`,
          attrs: { value: agent.userId }
        })
      );
    }

    assignmentReason.value = '';
    assignmentReason.required = Boolean(ticket.assignedAgentId);

    assignmentForm.querySelector('button').disabled =
      availableAgents.length === 0;

    assignmentForm.hidden = false;
  }

  await reloadTickets();
  await reloadAgents();
  await loadAvailability();
}