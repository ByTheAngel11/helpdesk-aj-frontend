
import {
  getAdminCategories,
  createCategory,
  updateCategory,
  deactivateCategory
} from '../api/categories.api.js';

import { renderLayout } from '../components/layout.js';
import { requireSession } from '../utils/session.js';
import { priorities } from '../utils/roles.js';
import { el, showMessage, setBusy } from '../utils/dom.js';

const user = await requireSession(['ADMIN']);

if (user) {
  renderLayout(user, 'Categorías');

  const list = document.querySelector('#categories-list');
  const message = document.querySelector('#categories-message');
  const search = document.querySelector('#category-search');
  const statusFilter = document.querySelector('#category-status');

  const form = document.querySelector('#category-form');
  const formTitle = document.querySelector('#category-form-title');
  const formDescription = document.querySelector('#category-form-description');

  const saveButton = document.querySelector('#save-category');
  const cancelButton = document.querySelector('#cancel-category-edit');
  const refreshButton = document.querySelector('#refresh-categories');

  let categories = [];
  let selectedCategory = null;
  let isBusy = false;

  function updateStatistics() {
    document.querySelector('#total-categories').textContent =
      String(categories.length);

    document.querySelector('#active-categories').textContent =
      String(categories.filter(item => item.isActive).length);

    document.querySelector('#inactive-categories').textContent =
      String(categories.filter(item => !item.isActive).length);
  }

  function getFilteredCategories() {
    const query = search.value.trim().toLowerCase();

    return categories.filter(item => {
      const matchesSearch =
        item.name.toLowerCase().includes(query);

      const matchesStatus =
        !statusFilter.value ||
        (
          statusFilter.value === 'active'
            ? item.isActive
            : !item.isActive
        );

      return matchesSearch && matchesStatus;
    });
  }

  function openEditForm(item) {
    if (isBusy) {
      return;
    }

    selectedCategory = item;

    form.elements.name.value = item.name;
    form.elements.defaultPriority.value = item.defaultPriority;
    form.elements.requiresOrder.checked = item.requiresOrder;

    formTitle.textContent = 'Editar categoría';

    formDescription.textContent =
      `Modifica la configuración de ${item.name}.`;

    saveButton.textContent = 'Guardar cambios';
    cancelButton.hidden = false;

    document.querySelector('#category-form-section').scrollIntoView({
      behavior: 'smooth',
      block: 'nearest'
    });

    form.elements.name.focus();
  }

  function resetForm() {
    selectedCategory = null;

    form.reset();

    formTitle.textContent = 'Crear categoría';

    formDescription.textContent =
      'Define las características de una nueva categoría.';

    saveButton.textContent = 'Crear categoría';
    cancelButton.hidden = true;
  }

  function createCategoryCard(item) {
    const editButton = el('button', {
      className: 'button button--ghost button--small',
      text: 'Editar',
      attrs: { type: 'button' }
    });

    editButton.disabled = isBusy;

    editButton.addEventListener('click', () => {
      openEditForm(item);
    });

    const deactivateButton = el('button', {
      className: 'button button--danger button--small',
      text: 'Desactivar',
      attrs: { type: 'button' }
    });

    deactivateButton.disabled = isBusy || !item.isActive;

    deactivateButton.hidden = !item.isActive;

    deactivateButton.addEventListener('click', () => {
      void handleDeactivate(item, deactivateButton);
    });

    return el(
      'article',
      { className: 'category-card' },
      el(
        'div',
        { className: 'category-card__header' },
        el('strong', {
          className: 'category-card__name',
          text: item.name
        }),
        el('span', {
          className: item.isActive
            ? 'admin-status admin-status--active'
            : 'admin-status admin-status--inactive',
          text: item.isActive ? 'Activa' : 'Inactiva'
        })
      ),
      el(
        'div',
        { className: 'category-card__details' },
        el('span', {
          className: 'small-muted',
          text: 'Prioridad predeterminada'
        }),
        el('span', {
          className: `priority-label priority-label--${item.defaultPriority.toLowerCase()}`,
          text: priorities[item.defaultPriority]
        })
      ),
      el('p', {
        className: 'small-muted',
        text: item.requiresOrder
          ? 'Requiere un pedido asociado'
          : 'No requiere un pedido'
      }),
      el(
        'div',
        { className: 'admin-actions' },
        editButton,
        deactivateButton
      )
    );
  }

  function renderCategories() {
    list.replaceChildren();

    const filteredCategories = getFilteredCategories();

    if (!filteredCategories.length) {
      list.append(
        el('p', {
          className: 'empty-state',
          text: 'No se encontraron categorías.'
        })
      );

      return;
    }

    for (const item of filteredCategories) {
      list.append(createCategoryCard(item));
    }
  }

  async function loadCategories() {
    const response = await getAdminCategories();

    categories = response.categories || [];

    updateStatistics();
    renderCategories();
  }

  async function execute(button, action) {
    if (isBusy) {
      return;
    }

    isBusy = true;
    message.hidden = true;

    const controls = [
      ...form.querySelectorAll('input, select, button'),
      ...list.querySelectorAll('button'),
      refreshButton
    ];

    const previousStates = controls.map(control => ({
      control,
      disabled: control.disabled
    }));

    for (const control of controls) {
      control.disabled = true;
    }

    setBusy(button, true);

    try {
      await action();
    } catch (error) {
      showMessage(message, error.message, true);
    } finally {
      setBusy(button, false);

      for (const state of previousStates) {
        state.control.disabled = state.disabled;
      }

      isBusy = false;
    }

    saveButton.textContent = selectedCategory
      ? 'Guardar cambios'
      : 'Crear categoría';

    renderCategories();
  }

  async function reloadAfterMutation(successMessage) {
    try {
      await loadCategories();

      showMessage(message, successMessage);
    } catch {
      showMessage(
        message,
        `${successMessage} No se pudo actualizar el listado. Pulsa Actualizar.`,
        true
      );
    }
  }

  async function handleDeactivate(item, button) {
    if (!item.isActive || isBusy) {
      return;
    }

    const confirmed = window.confirm(
      `¿Deseas desactivar la categoría "${item.name}"?`
    );

    if (!confirmed) {
      return;
    }

    await execute(button, async () => {
      await deactivateCategory(item.id);

      if (selectedCategory?.id === item.id) {
        resetForm();
      }

      await reloadAfterMutation(
        'Categoría desactivada correctamente.'
      );
    });
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();

    if (isBusy) {
      return;
    }

    const input = {
      name: form.elements.name.value.trim(),
      defaultPriority: form.elements.defaultPriority.value,
      requiresOrder: form.elements.requiresOrder.checked
    };

    if (!input.name || input.name.length > 120) {
      showMessage(message, 'El nombre no es válido.', true);
      return;
    }

    if (!Object.hasOwn(priorities, input.defaultPriority)) {
      showMessage(message, 'Selecciona una prioridad válida.', true);
      return;
    }

    const isEditing = Boolean(selectedCategory);
    const categoryId = selectedCategory?.id;

    await execute(saveButton, async () => {
      if (isEditing) {
        await updateCategory(categoryId, input);
      } else {
        await createCategory(input);
      }

      resetForm();

      await reloadAfterMutation(
        isEditing
          ? 'Categoría actualizada correctamente.'
          : 'Categoría creada correctamente.'
      );
    });
  });

  cancelButton.addEventListener('click', resetForm);

  search.addEventListener('input', renderCategories);
  statusFilter.addEventListener('change', renderCategories);

  refreshButton.addEventListener('click', () => {
    void execute(refreshButton, loadCategories);
  });

  await execute(refreshButton, loadCategories);
}
