
# Pruebas manuales del frontend

## Precondiciones

- Backend actualizado y en ejecución.
- Base de datos disponible.
- Frontend ejecutándose en el puerto 5500.
- Usuarios de prueba con roles CUSTOMER, AGENT y ADMIN.

## Casos de prueba

| ID | Rol | Operación | Resultado esperado |
|---|---|---|---|
| PF-01 | Todos | Iniciar sesión | Acceso al área correspondiente |
| PF-02 | Todos | Cerrar sesión | Regreso al inicio de sesión |
| PF-03 | Cliente | Acceder al área administrativa | Acceso rechazado |
| PF-04 | Cliente | Crear ticket válido | Ticket registrado |
| PF-05 | Cliente | Crear ticket similar | Advertencia de duplicados |
| PF-06 | Cliente | Cancelar duplicado | No se registra el ticket |
| PF-07 | Cliente | Consultar historial | Movimientos visibles |
| PF-08 | Cliente | Reabrir ticket vigente | Ticket abierto nuevamente |
| PF-09 | Agente | Cambiar disponibilidad | Estado actualizado |
| PF-10 | Agente | Iniciar ticket propio | Estado en progreso |
| PF-11 | Agente | Resolver ticket propio | Estado resuelto |
| PF-12 | Agente | Cambiar prioridad | Prioridad actualizada |
| PF-13 | Administrador | Transferir ticket | Nuevo agente asignado |
| PF-14 | Administrador | Seleccionar agente sin capacidad | Operación impedida |
| PF-15 | Administrador | Registrar agente | Cuenta creada |
| PF-16 | Administrador | Editar usuario | Datos actualizados |
| PF-17 | Administrador | Desactivar usuario | Cuenta inactiva |
| PF-18 | Administrador | Reactivar usuario | Cuenta activa |
| PF-19 | Administrador | Crear categoría | Categoría registrada |
| PF-20 | Administrador | Editar categoría | Configuración actualizada |
| PF-21 | Administrador | Desactivar categoría | Categoría no disponible al crear tickets |
| PF-22 | Todos | Consultar notificaciones | Listado correspondiente al usuario |
| PF-23 | Todos | Marcar notificación como leída | Contador actualizado |
| PF-24 | Todos | Consultar ticket desde notificación | Ticket correspondiente visible |
| PF-25 | Cliente y agente | Intercambiar mensajes | Comunicación en tiempo real |
| PF-26 | Todos | Recuperar conexión | Sincronización de información |
| PF-27 | Administrador | Crear ticket seleccionando cliente | Solicitud registrada para el cliente |
| PF-28 | Todos | Filtrar tickets | Resultados acordes con los filtros |
| PF-29 | Todos | Utilizar interfaz móvil | Navegación y formularios accesibles |

## Registro de ejecución

Registrar la fecha, responsable, resultado obtenido
y observaciones de cada prueba ejecutada.

Estados permitidos:

- Aprobada.
- Fallida.
- Pendiente.
- Bloqueada.

No marcar una prueba como aprobada sin ejecutarla.

## Integración ampliada

- [ ] Inicio público, tienda y catálogo desde la API.
- [ ] Invitado anónimo: crear conversación, iniciar bot, responder texto y opciones.
- [ ] Invitado no verificado: denegación de historial y pedidos privados.
- [ ] OTP: correo recibido en Mailtrap, confirmación y consulta de historial de la sesión.
- [ ] Cliente e invitado verificado: consultar PED-DEMO-001 con el correo asociado.
- [ ] Escalar a agente disponible, verificar WAITING_AGENT y HUMAN, intercambiar mensajes.
- [ ] Disponibilidad manual y desconexión: panel del administrador actualizado, ticket conservado.
- [ ] Adjuntar JPG, PNG y PDF; descargar y comprobar contenido. Rechazar tipo o tamaño inválido.
- [ ] Invitado: adjunto asociado a mensaje propio, no a mensaje del agente.
- [ ] Resolver y reabrir un ticket autorizado.
- [ ] Administrador: crear borrador de bot, configurar nodos y opciones, publicar y probar flujo.
- [ ] Administrador: editar políticas SLA y horario laboral; visualizar ciclos por ticket.
- [ ] Crear artículo, editar, desactivar y reactivar; usuario no administrador no ve inactivos.
- [ ] Buscar tickets, conversaciones y artículos según permisos; esperar indexación si procede.
- [ ] Notificaciones de mensajes, resolución, SLA y disponibilidad; reconexión sin duplicados.
- [ ] Revisar navegación y formularios en pantalla pequeña.
- [ ] Arranque con Docker Compose completo, sin backend local duplicado.
