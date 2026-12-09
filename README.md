
# Helpdesk AJ — Frontend

Interfaz web de una plataforma de soporte al cliente y gestión de tickets.

## Tecnologías

- HTML5.
- CSS3.
- JavaScript ES Modules.
- Fetch API.
- Node.js para el servidor local.

No utiliza frameworks ni dependencias externas para su ejecución local.

## Requisitos

- Node.js 22 o superior.
- Git.
- Backend de Helpdesk AJ en ejecución.

## Instalación

```bash
git clone https://github.com/ByTheAngel11/helpdesk-aj-frontend.git
cd helpdesk-aj-frontend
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
- Creación de tickets.
- Consulta de tickets e historial.
- Reapertura de solicitudes.

### Agente

- Bandeja de tickets.
- Cambio de disponibilidad.
- Inicio de atención.
- Resolución de tickets asignados.

### Administrador

- Supervisión de tickets y agentes.
- Cambio de disponibilidad propia.
- Procesamiento de la cola de asignación.
- Atención de tickets propios.
- Actualización del listado de agentes.

## Organización

- pages/: pantallas agrupadas por rol.
- css/: estilos globales y particulares.
- js/api/: comunicación con el backend.
- js/components/: componentes reutilizables.
- js/pages/: lógica de las páginas.
- js/utils/: utilidades y manejo de sesión.
- js/socket/: reservado para la integración Socket.IO.

## Configuración

El backend utiliza el puerto 3000 y el frontend el puerto 5500.

La dirección del backend se configura en js/api/api-client.js.

## Seguridad

- Cookies de sesión HttpOnly gestionadas por el backend.
- Peticiones HTTP con credenciales.
- Navegación según el rol del usuario.
- Los permisos se validan en el servidor.

## Pruebas manuales

Durante la etapa de consolidación se comprobó:

- Resolución de tickets desde el panel administrativo.
- Validación de soluciones entre 10 y 5000 caracteres.
- Disponibilidad de agentes y administradores.
- Actualización del listado administrativo de agentes.
- Procesamiento de la cola de asignación.

## Funcionalidades pendientes

- Chat Web y bot conversacional.
- Integración Socket.IO.
- Atención de invitados.
- Consulta de pedidos.
- Interfaces de administración restantes.
- Notificaciones.
- Archivos adjuntos.
- Visualización de SLA.

## Backend

https://github.com/ByTheAngel11/helpdesk-aj-backend
