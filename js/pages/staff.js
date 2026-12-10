
import {
  getTickets,
  getTicket,
  startTicket,
  resolveTicket,
  assignTicket,
  transferTicket
} from '../api/tickets.api.js';

import {
  getAgents,
  getMyAvailability,
  changeAvailability,
  dispatch
} from '../api/agents.api.js';

import {
  createStaffTicketActions
} from '../components/staff-ticket-actions.js';

import { requireSession } from '../utils/session.js';
import { renderLayout } from '../components/layout.js';
import { el, formatDate, showMessage, setBusy } from '../utils/dom.js';
import { priorities, statuses } from '../utils/roles.js';
import { socket } from '../socket/socket-client.js';
import { attachmentForm, renderAttachments } from '../components/attachments.js';
import { ticketCycles } from '../components/sla-cycles.js';
import { createTicketFilters } from '../components/ticket-filters.js';

const MAX_ACTIVE_TICKETS = 5;

const AVAILABILITY_LABELS = {
  AVAILABLE: 'Disponible',
  BUSY: 'Ocupado',
  OFFLINE: 'Desconectado'
};

const isAdmin = document.body.dataset.role === 'ADMIN';
const user = await requireSession(
  isAdmin ? ['ADMIN'] : ['AGENT']
);

if (user) {
  renderLayout(
    user,
    isAdmin ? 'Supervisión' : 'Bandeja de tickets'
  );

  const rows = document.querySelector('#staff-tickets');
  const ticketFilters = createTicketFilters(rows, user);
  const select = document.querySelector('#ticket-select');
  const message = document.querySelector('#staff-message');
  const detail = document.querySelector('#selected-ticket');

  const startButton = document.querySelector('#start-button');
  const resolveButton = document.querySelector('#resolve-button');
  const resolveForm = document.querySelector('#resolve-form');

  const assignmentForm = document.querySelector('#assignment-form');
  const targetAgent = document.querySelector('#target-agent');
  const assignmentReason = document.querySelector('#assignment-reason');

  const availability = document.querySelector('#availability');
  const availabilityForm = document.querySelector('#availability-form');
  const availabilityButton = availabilityForm.querySelector('[type=submit]');

  let tickets = [];
  let agents = [];
  let selectedTicket = null;
  let selectedTicketId = null;
  let selectionVersion = 0;

  let isRefreshing = false;
  let refreshPending = false;
  let isPerformingAction = false;

  const ticketActions = createStaffTicketActions(
    user,
    refreshSelectedTicket
  );

  document.querySelector('#greeting').textContent = isAdmin
    ? 'Centro de supervisión'
    : `Hola, ${user.name.split(' ')[0]}`;

  function getAgentName(agentId) {
    if (!agentId) {
      return 'Sin asignar';
    }

    if (agentId === user.id) {
      return user.name;
    }

    return agents.find(
      agent => agent.userId === agentId
    )?.name || 'Otro agente';
  }

  function getAgentCapacity(agent) {
    return Math.min(
      agent.capacity,
      MAX_ACTIVE_TICKETS
    );
  }

  function getAssignmentRestriction(agent, ticket) {
    if (!agent.isActive) {
      return 'Cuenta inactiva';
    }

    if (agent.userId === ticket.assignedAgentId) {
      return 'Responsable actual';
    }

    if (agent.availability !== 'AVAILABLE') {
      return AVAILABILITY_LABELS[agent.availability] ||
        'No disponible';
    }

    if (agent.activeTickets >= getAgentCapacity(agent)) {
      return 'Capacidad máxima alcanzada';
    }

    return '';
  }

  function createTicketOption(ticket) {
    return el('option', {
      text: `${ticket.code} — ${ticket.title}`,
      attrs: { value: ticket.id }
    });
  }

  function createTicketRow(ticket) {
    const row = el(
      'button',
      {
        className: 'ticket-row ticket-row--button',
        attrs: { type: 'button' }
      },
      el(
        'div',
        { className: 'ticket-row__main' },
        el('span', {
          className: 'ticket-code',
          text: ticket.code
        }),
        el('strong', {
          text: ticket.title
        }),
        el('span', {
          className: 'small-muted',
          text: formatDate(ticket.createdAt)
        })
      ),
      el(
        'div',
        { className: 'ticket-row__meta' },
        el('span', {
          className: `pill pill--${ticket.status.toLowerCase()}`,
          text: statuses[ticket.status]
        }),
        el('span', {
          className: 'small-muted',
          text: priorities[ticket.priority]
        })
      )
    );

    row.addEventListener('click', () => {
      select.value = ticket.id;
      void loadSelectedTicket(ticket.id);
    });

    return row;
  }

  async function reloadTickets() {
    const response = await getTickets();

    tickets = response.tickets || [];

    rows.replaceChildren();

    select.replaceChildren(
      el('option', {
        text: 'Selecciona un ticket',
        attrs: { value: '' }
      })
    );

    document.querySelector('#total-tickets').textContent =
      String(tickets.length);

    document.querySelector('#open-tickets').textContent =
      String(
        tickets.filter(
          ticket => ticket.status !== 'RESOLVED'
        ).length
      );

    if (!tickets.length) {
      rows.append(
        el('p', {
          className: 'empty-state',
          text: 'No hay tickets registrados.'
        })
      );
    }

    for (const ticket of tickets) {
      select.append(createTicketOption(ticket));
      rows.append(createTicketRow(ticket));
    }

    ticketFilters.update(tickets);

    if (
      selectedTicketId &&
      tickets.some(ticket => ticket.id === selectedTicketId)
    ) {
      select.value = selectedTicketId;
    }
  }

  async function reloadAgents() {
    if (!isAdmin) {
      return;
    }

    const response = await getAgents();

    agents = response.agents || [];

    const container = document.querySelector('#agents-list');

    container.replaceChildren();

    for (const agent of agents) {
      const capacity = getAgentCapacity(agent);

      const hasCapacity = agent.activeTickets < capacity;

      const availabilityLabel =
        AVAILABILITY_LABELS[agent.availability] ||
        'No disponible';

      const label = agent.isActive
        ? availabilityLabel
        : 'Cuenta inactiva';

      container.append(
        el(
          'div',
          { className: 'agent-row' },
          el('strong', {
            text: agent.name
          }),
          el('span', {
            className: 'small-muted',
            text: `${label} · ${agent.activeTickets}/${capacity} tickets`
          }),
          !hasCapacity
            ? el('span', {
              className: 'agent-capacity-label',
              text: 'Capacidad completa'
            })
            : null
        )
      );
    }
  }

  function renderAssignmentForm(ticket) {
    if (!isAdmin || !assignmentForm) {
      return;
    }

    assignmentForm.hidden =
      !ticket || ticket.status === 'RESOLVED';

    if (assignmentForm.hidden) {
      return;
    }

    const previousTarget = targetAgent.value;

    const button = assignmentForm.querySelector('[type=submit]');

    targetAgent.replaceChildren(
      el('option', {
        text: 'Selecciona un agente',
        attrs: { value: '' }
      })
    );

    let availableCount = 0;

    for (const agent of agents) {
      const restriction = getAssignmentRestriction(
        agent,
        ticket
      );

      const capacity = getAgentCapacity(agent);

      const label = `${agent.name} (${agent.activeTickets}/${capacity})`;

      const option = el('option', {
        text: restriction
          ? `${label} — ${restriction}`
          : label,
        attrs: { value: agent.userId }
      });

      option.disabled = Boolean(restriction);

      if (!restriction) {
        availableCount += 1;
      }

      targetAgent.append(option);
    }

    const previousOption = [...targetAgent.options].find(
      option => option.value === previousTarget
    );

    targetAgent.value =
      previousOption && !previousOption.disabled
        ? previousTarget
        : '';

    targetAgent.disabled = availableCount === 0;

    assignmentReason.required = Boolean(
      ticket.assignedAgentId
    );

    button.disabled = availableCount === 0;

    button.textContent = ticket.assignedAgentId
      ? 'Transferir ticket'
      : 'Asignar ticket';

    let hint = document.querySelector('#assignment-hint');

    if (!hint) {
      hint = el('p', {
        className: 'small-muted',
        attrs: { id: 'assignment-hint' }
      });

      assignmentForm.append(hint);
    }

    hint.textContent = availableCount
      ? 'Selecciona un agente activo, disponible y con capacidad.'
      : 'No hay agentes elegibles. Consulta su disponibilidad y carga.';
  }

  function renderTicketDetail(ticket) {
    detail.replaceChildren(
      el('span', {
        className: 'ticket-code',
        text: ticket.code
      }),
      el('h3', {
        text: ticket.title
      }),
      el('p', {
        text: ticket.description || 'Sin descripción'
      }),
      el('p', {
        className: 'small-muted',
        text: `Estado: ${statuses[ticket.status]}`
      }),
      el('p', {
        className: 'small-muted',
        text: `Prioridad: ${priorities[ticket.priority]}`
      }),
      el('p', {
        className: 'small-muted',
        text: `Agente: ${getAgentName(ticket.assignedAgentId)}`
      })
    );

    if (ticket.resolutionText) {
      detail.append(
        el('strong', {
          text: 'Solución registrada'
        }),
        el('p', {
          text: ticket.resolutionText
        })
      );
    }

    const isOwner = ticket.assignedAgentId === user.id;
    detail.append(el('h3', { text: 'Archivos adjuntos' }), renderAttachments(ticket.attachments), ticketCycles(ticket.id));
    if ((isAdmin || isOwner) && ticket.status !== 'RESOLVED') {
      detail.append(attachmentForm('ticketId', ticket.id, false, () => refreshSelectedTicket(ticket.id)));
    }

    startButton.disabled =
      !isOwner || ticket.status !== 'OPEN';

    resolveButton.disabled =
      !isOwner || ticket.status !== 'IN_PROGRESS';
  }

  function clearSelection() {
    selectedTicket = null;
    ticketActions.clear();

    startButton.disabled = true;
    resolveButton.disabled = true;

    if (assignmentForm) {
      assignmentForm.hidden = true;
    }
  }

  async function loadSelectedTicket(ticketId) {
    const version = ++selectionVersion;

    const hasChanged = selectedTicketId !== ticketId;

    selectedTicketId = ticketId || null;

    clearSelection();

    if (hasChanged) {
      resolveForm.reset();

      if (assignmentForm) {
        assignmentForm.reset();
      }
    }

    if (!ticketId) {
      detail.textContent =
        'Selecciona un ticket para consultar sus datos.';

      return;
    }

    detail.textContent = 'Cargando ticket…';

    try {
      const { ticket } = await getTicket(ticketId);

      if (version !== selectionVersion) {
        return;
      }

      selectedTicket = ticket;

      const exists = [...select.options].some(
        option => option.value === ticket.id
      );

      if (!exists) {
        select.append(createTicketOption(ticket));
      }

      select.value = ticket.id;

      renderTicketDetail(ticket);
      renderAssignmentForm(ticket);

      await ticketActions.selectTicket(ticket);

      if (version !== selectionVersion) {
        return;
      }

      const url = new URL(window.location.href);

      url.searchParams.set('id', ticket.id);

      window.history.replaceState(null, '', url);
    } catch (error) {
      if (version !== selectionVersion) {
        return;
      }

      detail.textContent =
        'No fue posible consultar el ticket.';

      showMessage(message, error.message, true);
    }
  }

  async function refreshSelectedTicket(ticketId) {
    try {
      await Promise.all([
        reloadTickets(),
        reloadAgents()
      ]);

      if (selectedTicketId === ticketId) {
        await loadSelectedTicket(ticketId);
      }
    } catch (error) {
      showMessage(message, error.message, true);
    }
  }

  async function refreshStaffTickets() {
    if (isRefreshing || isPerformingAction) {
      refreshPending = true;
      return;
    }

    isRefreshing = true;

    try {
      do {
        refreshPending = false;

        await Promise.all([
          reloadTickets(),
          reloadAgents()
        ]);

        if (selectedTicketId) {
          await loadSelectedTicket(selectedTicketId);
        }
      } while (refreshPending && !isPerformingAction);
    } catch (error) {
      showMessage(message, error.message, true);
    } finally {
      isRefreshing = false;
    }
  }

  async function withTicketAction(action, button, successMessage) {
    if (!selectedTicket || isPerformingAction) {
      return false;
    }

    const ticketId = selectedTicket.id;
    const previousLabel = button.textContent;

    isPerformingAction = true;
    setBusy(button, true);

    try {
      await action(ticketId);

      showMessage(message, successMessage);

      return true;
    } catch (error) {
      showMessage(message, error.message, true);

      return false;
    } finally {
      isPerformingAction = false;

      setBusy(button, false);
      button.textContent = previousLabel;

      await refreshStaffTickets();
    }
  }

  select.addEventListener('change', () => {
    void loadSelectedTicket(select.value);
  });

  startButton.addEventListener('click', () => {
    void withTicketAction(
      startTicket,
      startButton,
      'Atención iniciada correctamente.'
    );
  });

  resolveForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    const resolutionText =
      resolveForm.elements.resolutionText.value.trim();

    if (
      resolutionText.length < 10 ||
      resolutionText.length > 5000
    ) {
      showMessage(
        message,
        'La solución debe contener entre 10 y 5000 caracteres.',
        true
      );

      return;
    }

    const success = await withTicketAction(
      id => resolveTicket(id, resolutionText),
      resolveButton,
      'Ticket resuelto correctamente.'
    );

    if (success) {
      resolveForm.reset();
    }
  });

  async function loadAvailability() {
    availability.disabled = true;
    availabilityButton.disabled = true;

    try {
      const { agent } = await getMyAvailability();

      availability.value = agent.availability;

      availability.disabled = false;
      availabilityButton.disabled = false;
    } catch (error) {
      showMessage(message, error.message, true);
    }
  }

  availabilityForm.hidden = false;

  availabilityForm.addEventListener(
    'submit',
    async (event) => {
      event.preventDefault();

      if (availabilityButton.disabled) {
        return;
      }

      setBusy(availabilityButton, true);
      availability.disabled = true;

      try {
        const { agent } = await changeAvailability(
          availability.value
        );

        availability.value = agent.availability;

        showMessage(
          message,
          'Disponibilidad actualizada.'
        );

        await refreshStaffTickets();
      } catch (error) {
        showMessage(message, error.message, true);
      } finally {
        setBusy(availabilityButton, false);
        availability.disabled = false;
      }
    }
  );

  if (isAdmin && assignmentForm) {
    assignmentForm.addEventListener(
      'submit',
      async (event) => {
        event.preventDefault();

        if (!selectedTicket || !targetAgent.value) {
          showMessage(
            message,
            'Selecciona un ticket y un agente.',
            true
          );

          return;
        }

        const agentId = targetAgent.value;
        const reason = assignmentReason.value.trim();

        const agent = agents.find(
          item => item.userId === agentId
        );

        if (
          !agent ||
          getAssignmentRestriction(agent, selectedTicket)
        ) {
          showMessage(
            message,
            'El agente seleccionado no puede recibir el ticket.',
            true
          );

          return;
        }

        const isTransfer = Boolean(
          selectedTicket.assignedAgentId
        );

        if (
          (isTransfer && reason.length < 5) ||
          (reason && reason.length < 5) ||
          reason.length > 1000
        ) {
          showMessage(
            message,
            'El motivo debe contener entre 5 y 1000 caracteres.',
            true
          );

          return;
        }

        const button = assignmentForm.querySelector(
          '[type=submit]'
        );

        const action = isTransfer
          ? id => transferTicket(id, agentId, reason)
          : id => assignTicket(id, agentId, reason);

        const success = await withTicketAction(
          action,
          button,
          isTransfer
            ? 'Ticket transferido correctamente.'
            : 'Ticket asignado correctamente.'
        );

        if (success) {
          assignmentForm.reset();
        }
      }
    );

    const dispatchButton = document.querySelector(
      '#dispatch-button'
    );

    dispatchButton.hidden = false;

    dispatchButton.addEventListener('click', async () => {
      if (dispatchButton.disabled) {
        return;
      }

      setBusy(dispatchButton, true);

      try {
        const result = await dispatch();

        showMessage(
          message,
          `Cola procesada. Asignaciones: ${result.assigned?.length ?? 0}.`
        );

        await refreshStaffTickets();
      } catch (error) {
        showMessage(message, error.message, true);
      } finally {
        setBusy(dispatchButton, false);
      }
    });
  }

  selectedTicketId = new URLSearchParams(
    window.location.search
  ).get('id');

  socket.on('conversations:changed', () => {
    void refreshStaffTickets();
  });

  socket.on('agents:changed', () => {
    void refreshStaffTickets();
    if (!isAdmin && !availabilityButton.disabled) void loadAvailability();
  });

  socket.on('notifications:changed', () => {
    void refreshStaffTickets();
  });

  socket.on('connect', () => {
    void refreshStaffTickets();
  });

  await Promise.all([
    refreshStaffTickets(),
    loadAvailability()
  ]);
}
