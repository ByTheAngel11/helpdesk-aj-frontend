
# Helpdesk AJ — Frontend

Interfaz web de una plataforma de soporte al cliente y
gestión de tickets con atención automatizada y humana.

## Tecnologías

- HTML5.
- CSS3.
- JavaScript ES Modules.
- Fetch API.
- Socket.IO Client.
- Node.js para el servidor local.

La aplicación no utiliza frameworks de frontend.

## Requisitos

- Node.js 22 o superior.
- npm.
- Git.
- Backend de Helpdesk AJ actualizado y en ejecución.
- Base de datos configurada desde el backend.

## Instalación

```bash
git clone https://github.com/ByTheAngel11/helpdesk-aj-frontend.git
cd helpdesk-aj-frontend
npm ci
```

## Ejecución

Iniciar el backend en http://localhost:3000.

Ejecutar:

```bash
npm run dev
```

Abrir http://localhost:5500.

No abrir index.html directamente mediante file://.

## Funcionalidades disponibles

### Cliente

- Registro e inicio de sesión.
- Creación y consulta de tickets.
- Advertencias de posibles tickets duplicados.
- Historial de movimientos.
- Reapertura de tickets dentro del plazo permitido.
- Chat con el bot de soporte.
- Solicitud de atención humana.
- Comunicación en tiempo real.
- Consulta de notificaciones.
- Acceso a tickets desde las notificaciones.

### Agente

- Bandeja de tickets.
- Filtros de solicitudes.
- Cambio de disponibilidad.
- Inicio de atención de tickets asignados.
- Resolución de tickets.
- Cambio de prioridad de tickets propios.
- Creación manual de tickets.
- Consulta del historial.
- Atención mediante Chat Web.
- Notificaciones en tiempo real.

### Administrador

- Supervisión de tickets y agentes.
- Consulta de disponibilidad y capacidad.
- Asignación y transferencia de tickets.
- Procesamiento de la cola de asignación.
- Cambio de prioridad.
- Creación manual de tickets.
- Registro de agentes.
- Consulta y edición de usuarios.
- Activación y desactivación de usuarios.
- Creación y edición de categorías.
- Desactivación de categorías.
- Consulta de notificaciones y alertas SLA.

## Organización del proyecto

```text
helpdesk-aj-frontend/
├── css/
│   ├── global.css
│   ├── components.css
│   └── pages/
├── js/
│   ├── api/
│   ├── components/
│   ├── pages/
│   ├── socket/
│   └── utils/
├── pages/
│   ├── administrador/
│   ├── agente/
│   ├── atencion/
│   ├── auth/
│   ├── cliente/
│   └── tienda/
├── index.html
├── package.json
├── server.mjs
└── README.md
```

## Configuración

El backend utiliza el puerto 3000 y el frontend el
puerto 5500.

La dirección del backend se configura en:

js/api/api-client.js

Las solicitudes HTTP se centralizan mediante apiRequest.

La conexión en tiempo real se centraliza en:

js/socket/socket-client.js

## Seguridad

- Sesiones mediante cookies HttpOnly.
- Solicitudes HTTP con credenciales.
- Validación de sesión mediante /api/auth/me.
- Navegación de acuerdo con el rol.
- Renderizado seguro mediante textContent.
- Validación de datos en formularios.
- Autorización definitiva en el backend.
- No se almacenan contraseñas ni tokens de sesión
  en LocalStorage o SessionStorage.

## Validación manual

Antes de integrar cambios se deben verificar:

- Inicio y cierre de sesión.
- Restricciones de acceso por rol.
- Creación, asignación y resolución de tickets.
- Reapertura dentro del plazo permitido.
- Detección de duplicados.
- Transferencia entre agentes elegibles.
- Cambio de prioridad.
- Chat y reconexión.
- Lectura y persistencia de notificaciones.
- Administración de usuarios.
- Administración de categorías.
- Diseño adaptable.

## Integración ampliada

El frontend incorpora chat de invitados con OTP, catálogo y pedidos, adjuntos,
administración de bots y SLA, conocimiento y búsqueda. Requiere el backend actualizado
y el parche de integración que acompaña esta entrega. Consulta `docs/integration.md`.

## Limitaciones y verificación

- La creación manual de tickets por personal conserva los campos UUID donde la API no ofrece selectores autorizados.
- La selección de agentes destino por agentes ordinarios y la reactivación de categorías conservan el comportamiento anterior.
- Los adjuntos recién cargados pueden requerir actualizar los mensajes en la otra ventana; el invitado cuenta con consulta periódica.
- La búsqueda depende de la indexación asíncrona del backend.
- Las pruebas del cliente HTTP no sustituyen las pruebas de integración con PostgreSQL, SMTP, Elasticsearch y Socket.IO.

## Backend

https://github.com/ByTheAngel11/helpdesk-aj-backend
