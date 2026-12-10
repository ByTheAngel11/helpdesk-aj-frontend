import { getOrders } from '../api/orders.api.js';
import { getTickets, getCategories, createTicket } from '../api/tickets.api.js';
import { renderLayout } from '../components/layout.js';
import { renderTicketRows } from '../components/tickets.js';
import { requireSession } from '../utils/session.js';
import { el, showMessage, setBusy } from '../utils/dom.js';

import {
  confirmDuplicateTickets
} from '../components/ticket-duplicates.js';

import { socket } from '../socket/socket-client.js';
import { createTicketFilters } from '../components/ticket-filters.js';

const user = await requireSession(['CUSTOMER']);
if (user) {
  renderLayout(user, 'Mis tickets');
  document.querySelector('#greeting').textContent = `Hola, ${user.name.split(' ')[0]}`;
  const list = document.querySelector('#ticket-list');
  const ticketFilters = createTicketFilters(list, user);
  const info = document.querySelector('#tickets-message');
  const form = document.querySelector('#ticket-form');
  const categorySelect = document.querySelector('#category');
  let categories = [];

  async function loadTickets() {
    try {
      const { tickets } = await getTickets();
      renderTicketRows(list, tickets || []);
      ticketFilters.update(tickets || []);
      document.querySelector('#ticket-count').textContent = String(tickets?.length || 0);
    } catch (error) { showMessage(info, error.message, true); }
  }
  async function loadCategories() {
    try {
      const response = await getCategories();
      categories = response.categories || [];
      categorySelect.replaceChildren(el('option', { text: 'Selecciona una categoría', attrs: { value: '' } }));
      for (const cat of categories) {
        categorySelect.append(el('option', { text: cat.name, attrs: { value: cat.id } }));
      }
    } catch (error) { showMessage(document.querySelector('#create-message'), error.message, true); }
  }
  async function loadOrders() {
    try {
      const { orders } = await getOrders();
      const select = document.querySelector('#order-id');
      select.replaceChildren(el('option', { text: 'Selecciona un pedido', attrs: { value: '' } }));
      for (const order of orders || []) {
        select.append(el('option', { text: order.code, attrs: { value: order.id } }));
      }
    } catch (error) {
      showMessage(document.querySelector('#create-message'), error.message, true);
    }
  }
  categorySelect.addEventListener('change', () => {
    const selected = categories.find((cat) => cat.id === categorySelect.value);
    document.querySelector('#order-field').hidden = !selected?.requiresOrder;
    document.querySelector('#order-id').required = Boolean(selected?.requiresOrder);
  });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = form.querySelector('[type=submit]');
    const message = document.querySelector('#create-message');
    const selected = categories.find((item) => item.id === categorySelect.value);
    if (!selected) { showMessage(message, 'Selecciona una categoría.', true); return; }
    const input = {
      categoryId: selected.id,
      title: form.elements.title.value.trim(),
      description: form.elements.description.value.trim()
    };
    if (selected.requiresOrder) {
      const orderId = form.elements.orderId.value.trim();
      if (!orderId) { showMessage(message, 'Selecciona un pedido de tu cuenta.', true); return; }
      input.orderId = orderId;
    }
    setBusy(button, true, 'Creando ticket…');
    try {
      const shouldContinue = await confirmDuplicateTickets(input);

      if (!shouldContinue) {
        return;
      }

      const response = await createTicket(input);
      showMessage(message, `Ticket ${response.ticket.code} creado correctamente.`);
      form.reset();
      document.querySelector('#order-field').hidden = true;
      document.querySelector('#order-id').required = false;
      await loadTickets();
    } catch (error) { showMessage(message, error.message, true); }
    finally { setBusy(button, false); }
  });

    socket.on('conversations:changed', () => {
    void loadTickets();
  });

  socket.on('notifications:changed', () => {
    void loadTickets();
  });

  socket.on('connect', () => {
    void loadTickets();
  });
  await Promise.all([loadCategories(), loadTickets(), loadOrders()]);
}
