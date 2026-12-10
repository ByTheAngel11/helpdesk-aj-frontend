
import {
  getUsers,
  createAgent,
  updateUser,
  updateUserStatus
} from '../api/users.api.js';

import { renderLayout } from '../components/layout.js';
import { requireSession } from '../utils/session.js';
import { roleLabels } from '../utils/roles.js';
import { el, formatDate, showMessage, setBusy } from '../utils/dom.js';

const user = await requireSession(['ADMIN']);

if (user) {
  renderLayout(user, 'Usuarios');

  const list = document.querySelector('#users-list');
  const message = document.querySelector('#users-message');
  const search = document.querySelector('#user-search');
  const roleFilter = document.querySelector('#role-filter');
  const statusFilter = document.querySelector('#status-filter');

  const agentForm = document.querySelector('#agent-form');
  const editForm = document.querySelector('#user-edit-form');
  const editSection = document.querySelector('#user-edit-section');

  const refreshButton = document.querySelector('#refresh-users');

  let users = [];
  let selectedUser = null;
  let isBusy = false;

  function updateStatistics() {
    document.querySelector('#total-users').textContent =
      String(users.length);

    document.querySelector('#active-users').textContent =
      String(users.filter(item => item.isActive).length);

    document.querySelector('#total-agents').textContent =
      String(users.filter(item => item.role === 'AGENT').length);
  }

  function getFilteredUsers() {
    const query = search.value.trim().toLowerCase();

    return users.filter(item => {
      const matchesSearch =
        item.name.toLowerCase().includes(query) ||
        item.email.toLowerCase().includes(query);

      const matchesRole =
        !roleFilter.value ||
        item.role === roleFilter.value;

      const matchesStatus =
        !statusFilter.value ||
        (
          statusFilter.value === 'active'
            ? item.isActive
            : !item.isActive
        );

      return matchesSearch && matchesRole && matchesStatus;
    });
  }

  function openEditForm(item) {
    if (isBusy) {
      return;
    }

    selectedUser = item;

    editForm.elements.name.value = item.name;
    editForm.elements.email.value = item.email;

    document.querySelector('#selected-user-label').textContent =
      `Cuenta: ${roleLabels[item.role]}`;

    editSection.hidden = false;

    editSection.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest'
    });

    editForm.elements.name.focus();
  }

  function closeEditForm() {
    selectedUser = null;
    editForm.reset();
    editSection.hidden = true;
  }

  function createUserRow(item) {
    const editButton = el('button', {
      className: 'button button--ghost button--small',
      text: 'Editar',
      attrs: { type: 'button' }
    });

    editButton.disabled = isBusy;

    editButton.addEventListener('click', () => {
      openEditForm(item);
    });

    const statusButton = el('button', {
      className: item.isActive
        ? 'button button--small button--danger'
        : 'button button--ghost button--small',
      text: item.isActive ? 'Desactivar' : 'Activar',
      attrs: { type: 'button' }
    });

    statusButton.disabled =
      isBusy || (item.id === user.id && item.isActive);

    if (item.id === user.id) {
      statusButton.title = 'No puedes desactivar tu propia cuenta.';
    }

    statusButton.addEventListener('click', () => {
      void toggleUserStatus(item, statusButton);
    });

    return el(
      'tr',
      {},
      el(
        'td',
        {},
        el(
          'div',
          { className: 'admin-identity' },
          el('strong', { text: item.name }),
          el('span', {
            className: 'small-muted',
            text: item.email
          })
        )
      ),
      el('td', {
        text: roleLabels[item.role] || item.role
      }),
      el(
        'td',
        {},
        el('span', {
          className: item.isActive
            ? 'admin-status admin-status--active'
            : 'admin-status admin-status--inactive',
          text: item.isActive ? 'Activo' : 'Inactivo'
        })
      ),
      el('td', {
        className: 'small-muted',
        text: formatDate(item.createdAt)
      }),
      el(
        'td',
        {},
        el(
          'div',
          { className: 'admin-actions' },
          editButton,
          statusButton
        )
      )
    );
  }

  function renderUsers() {
    list.replaceChildren();

    const filteredUsers = getFilteredUsers();

    if (!filteredUsers.length) {
      list.append(
        el(
          'tr',
          {},
          el('td', {
            className: 'empty-state',
            text: 'No se encontraron usuarios.',
            attrs: { colspan: '5' }
          })
        )
      );

      return;
    }

    for (const item of filteredUsers) {
      list.append(createUserRow(item));
    }
  }

  async function loadUsers() {
    const response = await getUsers();

    users = response.users || [];

    updateStatistics();
    renderUsers();
  }

  async function execute(button, action) {
    if (isBusy) {
      return false;
    }

    isBusy = true;
    message.hidden = true;

    const controls = [
      ...document.querySelectorAll(
        '#agent-form input, #agent-form button, ' +
        '#user-edit-form input, #user-edit-form button, ' +
        '#users-list button, #refresh-users'
      )
    ];

    const previousStates = controls.map(control => ({
      control,
      disabled: control.disabled
    }));

    for (const control of controls) {
      control.disabled = true;
    }

    setBusy(button, true);

    let success = false;

    try {
      await action();
      success = true;
    } catch (error) {
      showMessage(message, error.message, true);
    } finally {
      setBusy(button, false);

      for (const state of previousStates) {
        state.control.disabled = state.disabled;
      }

      isBusy = false;
    }

    return success;
  }

  async function refreshUsers() {
    await execute(refreshButton, loadUsers);

    renderUsers();
  }

  async function reloadAfterMutation(successMessage) {
    try {
      await loadUsers();

      showMessage(message, successMessage);
    } catch {
      showMessage(
        message,
        `${successMessage} No se pudo actualizar el listado. Pulsa Actualizar.`,
        true
      );
    }
  }

  async function toggleUserStatus(item, button) {
    if (
      isBusy ||
      (item.id === user.id && item.isActive)
    ) {
      return;
    }

    const newStatus = !item.isActive;
    const action = newStatus ? 'activar' : 'desactivar';

    const confirmed = window.confirm(
      `¿Deseas ${action} la cuenta de ${item.name}?`
    );

    if (!confirmed) {
      return;
    }

    await execute(button, async () => {
      await updateUserStatus(item.id, newStatus);

      if (selectedUser?.id === item.id) {
        closeEditForm();
      }

      await reloadAfterMutation(
        newStatus
          ? 'Usuario activado correctamente.'
          : 'Usuario desactivado correctamente.'
      );
    });

    renderUsers();
  }

  agentForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    if (isBusy) {
      return;
    }

    const button = agentForm.querySelector('[type=submit]');

    const input = {
      name: agentForm.elements.name.value.trim(),
      email: agentForm.elements.email.value.trim(),
      password: agentForm.elements.password.value
    };

    if (
      input.name.length < 2 ||
      input.name.length > 160 ||
      input.password.length < 12 ||
      input.password.length > 128
    ) {
      showMessage(
        message,
        'Comprueba el nombre y la longitud de la contraseña.',
        true
      );

      return;
    }

    await execute(button, async () => {
      await createAgent(input);

      agentForm.reset();

      await reloadAfterMutation(
        'Agente registrado correctamente.'
      );
    });

    renderUsers();
  });

  editForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    if (!selectedUser || isBusy) {
      return;
    }

    const id = selectedUser.id;
    const button = editForm.querySelector('[type=submit]');

    const input = {
      name: editForm.elements.name.value.trim(),
      email: editForm.elements.email.value.trim()
    };

    if (input.name.length < 2 || input.name.length > 160) {
      showMessage(message, 'El nombre no es válido.', true);
      return;
    }

    await execute(button, async () => {
      await updateUser(id, input);

      closeEditForm();

      await reloadAfterMutation(
        'Usuario actualizado correctamente.'
      );
    });

    renderUsers();
  });

  document.querySelector('#cancel-user-edit').addEventListener(
    'click',
    closeEditForm
  );

  search.addEventListener('input', renderUsers);
  roleFilter.addEventListener('change', renderUsers);
  statusFilter.addEventListener('change', renderUsers);

  refreshButton.addEventListener('click', () => {
    void refreshUsers();
  });

  await refreshUsers();
}
