
import {
  getCategories,
  createManualTicket
} from '../api/tickets.api.js';

import { getUsers } from '../api/users.api.js';

import {
  confirmDuplicateTickets
} from '../components/ticket-duplicates.js';

import { renderLayout } from '../components/layout.js';
import { requireSession } from '../utils/session.js';
import { priorities, destinationFor } from '../utils/roles.js';
import { el, setBusy, showMessage } from '../utils/dom.js';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const user = await requireSession(['AGENT', 'ADMIN']);

if (user) {
  renderLayout(user, 'Crear ticket');

  const isAdmin = user.role === 'ADMIN';

  const form = document.querySelector('#manual-ticket-form');
  const message = document.querySelector('#manual-ticket-message');
  const button = form.querySelector('[type=submit]');

  const customerInputField = document.querySelector('#customer-input-field');
  const customerSelectField = document.querySelector('#customer-select-field');

  const customerInput = document.querySelector('#customer-id');
  const customerSelect = document.querySelector('#customer-select');
  const customerSearch = document.querySelector('#customer-search');

  const category = document.querySelector('#category');
  const orderField = document.querySelector('#order-field');
  const orderInput = document.querySelector('#order-id');

  let customers = [];
  let categories = [];
  let isSubmitting = false;
  let isReady = false;

  function configureCustomerField() {
    customerInputField.hidden = isAdmin;
    customerSelectField.hidden = !isAdmin;

    customerInput.disabled = isAdmin;
    customerInput.required = !isAdmin;

    customerSelect.disabled = !isAdmin;
    customerSelect.required = isAdmin;
  }

  function getSelectedCategory() {
    return categories.find(
      item => item.id === category.value
    );
  }

  function getCustomerId() {
    return isAdmin
      ? customerSelect.value
      : customerInput.value.trim();
  }

  function renderCustomers() {
    const previousId = customerSelect.value;
    const query = customerSearch.value.trim().toLowerCase();

    const filteredCustomers = customers.filter(customer =>
      customer.name.toLowerCase().includes(query) ||
      customer.email.toLowerCase().includes(query)
    );

    customerSelect.replaceChildren(
      el('option', {
        text: filteredCustomers.length
          ? 'Selecciona un cliente'
          : 'No hay clientes disponibles',
        attrs: { value: '' }
      })
    );

    for (const customer of filteredCustomers) {
      customerSelect.append(
        el('option', {
          text: `${customer.name} — ${customer.email}`,
          attrs: { value: customer.id }
        })
      );
    }

    if (
      filteredCustomers.some(
        customer => customer.id === previousId
      )
    ) {
      customerSelect.value = previousId;
    }

    updateSummary();
  }

  async function loadCustomers() {
    if (!isAdmin) {
      return;
    }

    const response = await getUsers();

    customers = (response.users || []).filter(
      item => item.role === 'CUSTOMER' && item.isActive
    );

    renderCustomers();
  }

  async function loadCategories() {
    const response = await getCategories();

    categories = response.categories || [];

    category.replaceChildren(
      el('option', {
        text: 'Selecciona una categoría',
        attrs: { value: '' }
      })
    );

    for (const item of categories) {
      category.append(
        el('option', {
          text: item.name,
          attrs: { value: item.id }
        })
      );
    }
  }

  function updateSummary() {
    const selectedCategory = getSelectedCategory();

    const selectedCustomer = customers.find(
      item => item.id === customerSelect.value
    );

    document.querySelector('#summary-customer').textContent =
      isAdmin
        ? selectedCustomer?.name || 'Sin seleccionar'
        : customerInput.value.trim() || 'Sin seleccionar';

    document.querySelector('#summary-category').textContent =
      selectedCategory?.name || 'Sin seleccionar';

    document.querySelector('#summary-priority').textContent =
      selectedCategory
        ? priorities[selectedCategory.defaultPriority]
        : '—';

    document.querySelector('#summary-order').textContent =
      selectedCategory
        ? selectedCategory.requiresOrder ? 'Sí' : 'No'
        : '—';
  }

  function updateOrderField() {
    const selectedCategory = getSelectedCategory();

    const requiresOrder = Boolean(
      selectedCategory?.requiresOrder
    );

    orderField.hidden = !requiresOrder;
    orderInput.required = requiresOrder;
    orderInput.disabled = !requiresOrder;

    if (!requiresOrder) {
      orderInput.value = '';
    }

    updateSummary();
  }

  function getInput() {
    const selectedCategory = getSelectedCategory();

    if (!selectedCategory) {
      throw new Error('Selecciona una categoría válida.');
    }

    const customerId = getCustomerId();

    if (!UUID_PATTERN.test(customerId)) {
      throw new Error('Selecciona o proporciona un cliente válido.');
    }

    if (
      isAdmin &&
      !customers.some(customer => customer.id === customerId)
    ) {
      throw new Error('El cliente seleccionado no está disponible.');
    }

    const title = form.elements.title.value.trim();
    const description = form.elements.description.value.trim();

    if (title.length < 5 || title.length > 200) {
      throw new Error('El título debe contener entre 5 y 200 caracteres.');
    }

    if (description.length < 10 || description.length > 5000) {
      throw new Error('La descripción debe contener entre 10 y 5000 caracteres.');
    }

    const input = {
      customerId,
      categoryId: selectedCategory.id,
      title,
      description
    };

    if (selectedCategory.requiresOrder) {
      const orderId = orderInput.value.trim();

      if (!UUID_PATTERN.test(orderId)) {
        throw new Error('El identificador del pedido no es válido.');
      }

      input.orderId = orderId;
    }

    return input;
  }

  function resetForm() {
    form.reset();

    if (isAdmin) {
      renderCustomers();
    }

    updateOrderField();
  }

  function showCreatedTicket(ticket) {
    showMessage(
      message,
      `Ticket ${ticket.code} registrado correctamente.`
    );

    const params = new URLSearchParams({
      id: ticket.id
    });

    message.append(
      document.createTextNode(' '),
      el('a', {
        className: 'notification-ticket-link',
        text: 'Consultar ticket →',
        attrs: {
          href: `${destinationFor(user.role)}?${params}`
        }
      })
    );
  }

  category.addEventListener('change', updateOrderField);
  customerSearch.addEventListener('input', renderCustomers);
  customerInput.addEventListener('input', updateSummary);
  customerSelect.addEventListener('change', updateSummary);

  form.addEventListener('submit', async (event) => {
    event.preventDefault();

    if (!isReady || isSubmitting) {
      return;
    }

    isSubmitting = true;
    message.hidden = true;

    setBusy(button, true);

    try {
      const input = getInput();

      const shouldContinue = await confirmDuplicateTickets(input);

      if (!shouldContinue) {
        return;
      }

      const { ticket } = await createManualTicket(input);

      resetForm();
      showCreatedTicket(ticket);
    } catch (error) {
      showMessage(message, error.message, true);
    } finally {
      isSubmitting = false;
      setBusy(button, false);
    }
  });

  configureCustomerField();

  try {
    await Promise.all([
      loadCustomers(),
      loadCategories()
    ]);

    isReady = categories.length > 0 &&
      (!isAdmin || customers.length > 0);

    button.disabled = !isReady;

    if (!isReady) {
      showMessage(
        message,
        'No hay clientes o categorías disponibles.',
        true
      );
    }

    updateSummary();
  } catch (error) {
    showMessage(message, error.message, true);
  }
}
