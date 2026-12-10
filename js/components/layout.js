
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

const MENU = {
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
    },
    {
      title: 'Crear ticket',
      href: '/pages/atencion/crear-ticket.html',
      icon: '+'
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
    },
    {
      title: 'Crear ticket',
      href: '/pages/atencion/crear-ticket.html',
      icon: '+'
    },
    {
      title: 'Usuarios',
      href: '/pages/administrador/usuarios.html',
      icon: '♙'
    },
    {
      title: 'Categorías',
      href: '/pages/administrador/categorias.html',
      icon: '◇'
    }
  ]
};

const areaByRole = { CUSTOMER: 'cliente', AGENT: 'agente', ADMIN: 'administrador' };
for (const [role, area] of Object.entries(areaByRole)) {
  MENU[role].push(
    { title: 'Base de conocimientos', href: `/pages/${area}/conocimiento.html`, icon: '▤' },
    { title: 'Buscar soluciones', href: `/pages/${area}/buscar.html`, icon: '⌕' }
  );
}
MENU.CUSTOMER.push({ title: 'Tienda y pedidos', href: '/pages/tienda/index.html', icon: '◇' });
MENU.ADMIN.push(
  { title: 'Flujos del bot', href: '/pages/administrador/bots.html', icon: '◉' },
  { title: 'SLA', href: '/pages/administrador/sla.html', icon: '◷' }
);

function renderSidebar(sidebar, user, activeLabel) {
  const brand = el(
    'a',
    {
      className: 'brand brand--sidebar',
      attrs: { href: '/' }
    },
    el('span', {
      className: 'brand__mark',
      text: 'AJ'
    }),
    el(
      'span',
      { className: 'brand__words' },
      el('strong', { text: 'Helpdesk AJ' }),
      el('small', { text: 'Centro de soporte' })
    )
  );

  const nav = el('nav', {
    className: 'side-nav',
    attrs: {
      'aria-label': 'Navegación principal'
    }
  });

  for (const item of MENU[user.role] || []) {
    const isActive = activeLabel === item.title;

    nav.append(
      el(
        'a',
        {
          className: `side-nav__link ${isActive ? 'is-active' : ''}`,
          attrs: {
            href: item.href,
            ...(isActive ? { 'aria-current': 'page' } : {})
          }
        },
        el('span', {
          text: item.icon,
          attrs: { 'aria-hidden': 'true' }
        }),
        el('span', {
          text: item.title
        })
      )
    );
  }

  const foot = el(
    'div',
    { className: 'sidebar__foot' },
    el('span', {
      className: 'eyebrow',
      text: 'ÁREA DE TRABAJO'
    }),
    el('p', {
      className: 'small-muted',
      text: roleLabels[user.role] || ''
    })
  );

  sidebar.replaceChildren(brand, nav, foot);
}

function renderHeader(header, user, activeLabel) {
  const logoutButton = el('button', {
    className: 'button button--ghost button--small',
    text: 'Cerrar sesión',
    attrs: { type: 'button' }
  });

  logoutButton.addEventListener('click', () => {
    disconnectSocket();
    void endSession();
  });

  const title = el(
    'div',
    { className: 'header-title' },
    el('span', {
      className: 'eyebrow',
      text: 'PLATAFORMA DE ATENCIÓN'
    }),
    el('strong', {
      text: activeLabel
    })
  );

  const userChip = el(
    'span',
    { className: 'user-chip' },
    el('span', {
      className: 'avatar',
      text: user.name.slice(0, 1).toUpperCase()
    }),
    el('span', {
      text: user.name
    })
  );

  const actions = el(
    'div',
    { className: 'header-actions' },
    createNotificationCenter(user),
    userChip,
    logoutButton
  );

  header.replaceChildren(title, actions);
}

export function renderLayout(user, activeLabel) {
  const sidebar = document.querySelector('#sidebar');
  const header = document.querySelector('#app-header');

  if (!sidebar || !header) {
    return;
  }

  renderSidebar(sidebar, user, activeLabel);
  renderHeader(header, user, activeLabel);

  document.querySelector('#menu-toggle')?.addEventListener(
    'click',
    () => {
      document.body.classList.toggle('sidebar-open');
    }
  );

  connectSocket();
}
