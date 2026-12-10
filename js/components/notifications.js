
import {
  getNotifications,
  markNotificationAsRead
} from '../api/notifications.api.js';

import { socket } from '../socket/socket-client.js';
import { el, formatDate } from '../utils/dom.js';
import { destinationFor } from '../utils/roles.js';

export function createNotificationCenter(user) {
  let isLoading = false;
  let refreshPending = false;
  let unreadCount = 0;

  const pendingNotifications = new Set();

  const root = el('div', {
    className: 'notification-center'
  });

  const badge = el('span', {
    className: 'notification-badge',
    text: '0'
  });

  badge.hidden = true;

  const trigger = el(
    'button',
    {
      className: 'notification-trigger',
      attrs: {
        type: 'button',
        'aria-label': 'Notificaciones',
        'aria-expanded': 'false',
        'aria-controls': 'notification-panel'
      }
    },
    el('span', {
      text: '🔔',
      attrs: { 'aria-hidden': 'true' }
    }),
    badge
  );

  const panel = el('section', {
    className: 'notification-panel',
    attrs: {
      id: 'notification-panel',
      'aria-label': 'Notificaciones'
    }
  });

  panel.hidden = true;

  const refreshButton = el('button', {
    className: 'button button--ghost button--small',
    text: 'Actualizar',
    attrs: { type: 'button' }
  });

  const header = el(
    'div',
    { className: 'notification-header' },
    el('h3', { text: 'Notificaciones' }),
    refreshButton
  );

  const status = el('output', {
    className: 'notification-status',
    text: 'Cargando notificaciones…',
    attrs: { 'aria-live': 'polite' }
  });

  const list = el('ul', {
    className: 'notification-list'
  });

  panel.append(header, status, list);
  root.append(trigger, panel);

  function updateBadge() {
    badge.textContent = unreadCount > 99
      ? '99+'
      : String(unreadCount);

    badge.hidden = unreadCount === 0;

    trigger.setAttribute(
      'aria-label',
      `Notificaciones: ${unreadCount} sin leer`
    );
  }

  function setPanelOpen(isOpen) {
    panel.hidden = !isOpen;

    trigger.setAttribute(
      'aria-expanded',
      String(isOpen)
    );
  }

  function getTicketUrl(ticketId) {
    const path = user.role === 'CUSTOMER'
      ? '/pages/cliente/ticket.html'
      : destinationFor(user.role);

    const params = new URLSearchParams({
      id: ticketId
    });

    return `${path}?${params}`;
  }

  function createNotificationItem(notification) {
    const isUnread = notification.readAt === null;

    const item = el(
      'li',
      {
        className: isUnread
          ? 'notification-item notification-item--unread'
          : 'notification-item'
      },
      el('p', {
        className: 'notification-message',
        text: notification.body
      }),
      el('time', {
        className: 'small-muted',
        text: formatDate(notification.createdAt),
        attrs: {
          datetime: notification.createdAt
        }
      })
    );

    const actions = el('div', {
      className: 'notification-actions'
    });

    if (isUnread) {
      const readButton = el('button', {
        className: 'notification-read-button',
        text: 'Marcar como leída',
        attrs: { type: 'button' }
      });

      readButton.disabled = pendingNotifications.has(
        notification.id
      );

      readButton.addEventListener('click', () => {
        void markAsRead(notification.id);
      });

      actions.append(readButton);
    } else {
      actions.append(
        el('span', {
          className: 'small-muted',
          text: 'Leída'
        })
      );
    }

    if (notification.ticketId) {
      actions.append(
        el('a', {
          className: 'notification-ticket-link',
          text: 'Consultar ticket →',
          attrs: {
            href: getTicketUrl(notification.ticketId)
          }
        })
      );
    }

    item.append(actions);

    return item;
  }

  function renderNotifications(notifications) {
    list.replaceChildren();

    updateBadge();

    if (!notifications.length) {
      status.textContent = 'No tienes notificaciones.';
      return;
    }

    status.textContent = unreadCount
      ? `${unreadCount} sin leer`
      : 'Estás al día.';

    for (const notification of notifications) {
      list.append(
        createNotificationItem(notification)
      );
    }
  }

  async function loadNotifications() {
    if (isLoading) {
      refreshPending = true;
      return;
    }

    isLoading = true;
    refreshButton.disabled = true;

    try {
      do {
        refreshPending = false;

        const response = await getNotifications();

        unreadCount = response.unreadCount;

        renderNotifications(response.notifications);
      } while (refreshPending);
    } catch (error) {
      status.textContent = error.message;

      if ([401, 403].includes(error.status)) {
        list.replaceChildren();
        unreadCount = 0;
        updateBadge();
      }
    } finally {
      isLoading = false;
      refreshButton.disabled = false;
    }
  }

  async function markAsRead(notificationId) {
    if (pendingNotifications.has(notificationId)) {
      return;
    }

    pendingNotifications.add(notificationId);

    try {
      await markNotificationAsRead(notificationId);
    } catch (error) {
      status.textContent = error.message;
      return;
    } finally {
      pendingNotifications.delete(notificationId);
    }

    await loadNotifications();
  }

  function handleRefresh() {
    void loadNotifications();
  }

  function handleOutsideClick(event) {
    if (!root.contains(event.target)) {
      setPanelOpen(false);
    }
  }

  function handleKeydown(event) {
    if (event.key === 'Escape' && !panel.hidden) {
      setPanelOpen(false);
      trigger.focus();
    }
  }

  trigger.addEventListener('click', () => {
    const isOpen = panel.hidden;

    setPanelOpen(isOpen);

    if (isOpen) {
      void loadNotifications();
    }
  });

  refreshButton.addEventListener('click', handleRefresh);

  document.addEventListener('click', handleOutsideClick);
  document.addEventListener('keydown', handleKeydown);

  socket.on('notifications:changed', handleRefresh);
  socket.on('connect', handleRefresh);

  void loadNotifications();

  return root;
}
