import { el } from '../utils/dom.js';
import { endSession } from '../utils/session.js';
import { roleLabels } from '../utils/roles.js';
import {
  connectSocket,
  disconnectSocket
} from '../socket/socket-client.js';  

import {
  createNotificationCenter
} from './notifications.js';

const menu = {
  CUSTOMER: [
  {
    title: 'Mis tickets',
    href: '/pages/cliente/index.html',
    icon: '◫'
  },
  {
    title: 'Chat de soporte',
    href: '/pages/cliente/chat.html',
    icon: '◉'
  }
],
  AGENT: [
  {
    title: 'Bandeja de tickets',
    href: '/pages/agente/index.html',
    icon: '▤'
  },
  {
    title: 'Conversaciones',
    href: '/pages/agente/chat.html',
    icon: '◉'
  }
],
ADMIN: [
  {
    title: 'Supervisión',
    href: '/pages/administrador/index.html',
    icon: '▦'
  },
  {
    title: 'Conversaciones',
    href: '/pages/administrador/chat.html',
    icon: '◉'
  }
]
};

export function renderLayout(user, activeLabel) {
  const sidebar = document.querySelector('#sidebar');
  const header = document.querySelector('#app-header');
  if (!sidebar || !header) { return; }
  connectSocket();
  sidebar.replaceChildren();
  const brand = el('a', { className: 'brand brand--sidebar', attrs: { href: '/' } },
    el('span', { className: 'brand__mark', text: 'AJ' }),
    el('span', { className: 'brand__words' }, el('strong', { text: 'Helpdesk AJ' }), el('small', { text: 'Centro de soporte' }))
  );
  const nav = el('nav', { className: 'side-nav', attrs: { 'aria-label': 'Navegación principal' } });
  for (const item of menu[user.role] || []) {
    const link = el('a', { className: `side-nav__link ${activeLabel === item.title ? 'is-active' : ''}`,
      attrs: { href: item.href, ...(activeLabel === item.title ? { 'aria-current': 'page' } : {}) } },
      el('span', { text: item.icon, attrs: { 'aria-hidden': 'true' } }), el('span', { text: item.title }));
    nav.append(link);
  }
  const foot = el('div', { className: 'sidebar__foot' },
    el('span', { className: 'eyebrow', text: 'ÁREA DE TRABAJO' }),
    el('p', { className: 'small-muted', text: roleLabels[user.role] || '' })
  );
  sidebar.append(brand, nav, foot);
  const logoutButton = el('button', {
  className: 'button button--ghost button--small',
  text: 'Cerrar sesión',
  attrs: { type: 'button' }
});
  
header.replaceChildren(
  el(
    'div',
    { className: 'header-title' },
    el('span', {
      className: 'eyebrow',
      text: 'PLATAFORMA DE ATENCIÓN'
    }),
    el('strong', {
      text: activeLabel
    })
  ),
  el(
    'div',
    { className: 'header-actions' },
    createNotificationCenter(),
    el(
      'span',
      { className: 'user-chip' },
      el('span', {
        className: 'avatar',
        text: user.name.slice(0, 1).toUpperCase()
      }),
      el('span', {
        text: user.name
      })
    ),
    logoutButton
  )
);

  logoutButton.addEventListener('click', () => {
  disconnectSocket();
  void endSession();
});
  document.querySelector('#menu-toggle')?.addEventListener('click', () => {
    document.body.classList.toggle('sidebar-open');
  });
}
