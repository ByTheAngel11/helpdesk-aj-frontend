# Helpdesk AJ — Frontend

Interfaz inicial de Helpdesk AJ, desarrollada en HTML5, CSS3 y JavaScript ES Modules, sin frameworks.

## Ejecutar en Windows

1. Tener el backend iniciado en `http://localhost:3000` (`npm run dev` en el repositorio backend).
2. En este repositorio ejecutar `npm run dev`.
3. Abrir `http://localhost:5500`.

No requiere `npm install` para ejecutar: utiliza exclusivamente Node.js integrado. También puede abrirse con VS Code Live Server, **siempre en el puerto 5500**.

**No** abrir `index.html` con `file://`: las llamadas `fetch` con cookies requieren un servidor HTTP.

## Backend compatible

Conectado al repositorio `ByTheAngel11/helpdesk-aj-backend`:

- `POST /api/auth/login`, `POST /api/auth/register`, `GET /api/auth/me`, `POST /api/auth/logout`.
- `GET /api/tickets`, `GET /api/tickets/:id`, `GET /api/tickets/categories`, `POST /api/tickets`.
- `PATCH /api/tickets/:id/start`, `/resolve` y `/reopen`, `GET /api/tickets/:id/history`.
- `GET /api/agents`, `PATCH /api/agents/me/availability`, `POST /api/agents/dispatch`.

El backend debe permitir el origen `http://localhost:5500` mediante `FRONTEND_URL` y `credentials: true`.

## Alcance de esta entrega

- Página de inicio de demostración.
- Login, registro, recuperación de sesión por rol y logout.
- Panel de cliente: listar, crear, ver detalle y solicitar reapertura de tickets.
- Panel de agente: bandeja, disponibilidad, iniciar atención y resolver tickets propios.
- Panel administrativo: supervisión de tickets/agentes y procesamiento de cola.
- Diseño adaptable, componentes reutilizables y cliente HTTP común.

**Pendiente:** API del catálogo y pedidos, bot, Chat Web, Socket.IO autenticado, adjuntos, SLA completo y notificaciones. No se simulan estas funcionalidades.

## Seguridad

- Cookies de sesión `HttpOnly` gestionadas por el backend (`credentials: 'include'`).
- No se guardan contraseñas ni tokens en localStorage o sessionStorage.
- Se usa `textContent` para mostrar datos procedentes de usuarios.
- La navegación por rol complementa, pero no sustituye, el control de permisos del servidor.
- Para un despliegue público, agregar la protección CSRF/Origin acordada en el backend antes de exponer formularios autenticados.

## Organización

- `pages/`: pantallas agrupadas por rol.
- `css/`: estilos globales y particulares.
- `js/api/`: llamadas REST centralizadas.
- `js/components/`: elementos de interfaz reutilizables.
- `js/pages/`: lógica de las páginas.
- `js/utils/`: sesión, roles y utilidades.
- `js/socket/`: reservado para el adaptador Socket.IO futuro.

En `js/api/api-client.js` se configura `API_BASE_URL` para el backend local.
