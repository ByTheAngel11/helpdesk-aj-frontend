
import { el } from '../utils/dom.js';
import { priorities, statuses } from '../utils/roles.js';

function createSelectField(id, label, options) {
  const select = el('select', {
    attrs: { id }
  });

  for (const [value, text] of options) {
    select.append(
      el('option', {
        text,
        attrs: { value }
      })
    );
  }

  const field = el(
    'div',
    { className: 'field' },
    el('label', {
      text: label,
      attrs: { for: id }
    }),
    select
  );

  return { field, select };
}

export function createTicketFilters(container, user) {
  const search = el('input', {
    attrs: {
      id: 'ticket-search',
      type: 'search',
      placeholder: 'Código o título'
    }
  });

  const searchField = el(
    'div',
    { className: 'field' },
    el('label', {
      text: 'Buscar ticket',
      attrs: { for: 'ticket-search' }
    }),
    search
  );

  const statusField = createSelectField(
    'ticket-status-filter',
    'Estado',
    [
      ['', 'Todos'],
      ...Object.entries(statuses)
    ]
  );

  const priorityField = createSelectField(
    'ticket-priority-filter',
    'Prioridad',
    [
      ['', 'Todas'],
      ...Object.entries(priorities)
    ]
  );

  const assignmentField = createSelectField(
    'ticket-assignment-filter',
    'Asignación',
    [
      ['', 'Todos'],
      ['mine', 'Mis tickets asignados'],
      ['unassigned', 'Sin asignar'],
      ['other', 'Otros agentes']
    ]
  );

  const counter = el('output', {
    className: 'small-muted',
    attrs: {
      'aria-live': 'polite'
    }
  });

  const filters = el(
    'div',
    { className: 'ticket-filters' },
    searchField,
    statusField.field,
    priorityField.field
  );

  const isStaff = user.role !== 'CUSTOMER';

  if (isStaff) {
    filters.append(assignmentField.field);
  }

  container.before(filters, counter);

  let currentTickets = [];
  let currentRows = [];

  function matchesTicket(ticket) {
    const query = search.value.trim().toLowerCase();

    const matchesSearch =
      ticket.code.toLowerCase().includes(query) ||
      ticket.title.toLowerCase().includes(query);

    const matchesStatus =
      !statusField.select.value ||
      ticket.status === statusField.select.value;

    const matchesPriority =
      !priorityField.select.value ||
      ticket.priority === priorityField.select.value;

    let matchesAssignment = true;

    if (isStaff) {
      switch (assignmentField.select.value) {
        case 'mine':
          matchesAssignment = ticket.assignedAgentId === user.id;
          break;

        case 'unassigned':
          matchesAssignment = !ticket.assignedAgentId;
          break;

        case 'other':
          matchesAssignment = Boolean(
            ticket.assignedAgentId &&
            ticket.assignedAgentId !== user.id
          );
          break;
      }
    }

    return matchesSearch &&
      matchesStatus &&
      matchesPriority &&
      matchesAssignment;
  }

  function applyFilters() {
    let visibleCount = 0;

    for (const [index, ticket] of currentTickets.entries()) {
      const row = currentRows[index];

      if (!row) {
        continue;
      }

      const isVisible = matchesTicket(ticket);

      row.hidden = !isVisible;

      if (isVisible) {
        visibleCount += 1;
      }
    }

    counter.textContent =
      `${visibleCount} de ${currentTickets.length} tickets visibles`;
  }

  function update(tickets) {
    currentTickets = tickets;
    currentRows = [...container.querySelectorAll('.ticket-row')];

    applyFilters();
  }

  search.addEventListener('input', applyFilters);
  statusField.select.addEventListener('change', applyFilters);
  priorityField.select.addEventListener('change', applyFilters);
  assignmentField.select.addEventListener('change', applyFilters);

  return { update };
}
