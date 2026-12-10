# Helpdesk AJ: presentación al profesor

Helpdesk AJ es una plataforma web de soporte para una tienda ficticia. Centraliza
consultas frecuentes, atención humana, tickets, seguimiento y supervisión.
El bot utiliza flujos y árboles de decisión configurables, no IA generativa.
El catálogo y los pedidos son datos de demostración, sin compras ni pagos reales.

## Tecnologías

HTML, CSS y JavaScript vanilla; Node.js, Express y TypeScript; monolito modular con
arquitectura hexagonal; PostgreSQL y Prisma; API REST y Socket.IO; Nodemailer y SMTP
(Mailtrap en desarrollo); Elasticsearch; Docker Compose. Las sesiones emplean cookies
HttpOnly y la autorización se comprueba en el servidor. El SLA mide primera respuesta
y resolución según prioridad y horario laboral.

## Preparación

- Iniciar servicios y verificar el correo SMTP, Elasticsearch y PostgreSQL.
- Usar perfiles de navegador separados para administrador, agente y usuario/invitado.
- Cuentas de semilla: admin@helpdeskaj.test, agente@helpdeskaj.test y cliente@helpdeskaj.test.
  Contraseñas: las configuradas en el .env local; no mostrarlas al exponer.
- Marcar al agente disponible; confirmar que tiene capacidad para un ticket nuevo.
- Confirmar que existe el pedido PED-DEMO-001 y usar el correo asociado en la verificación.
- No restablecer datos sin respaldo; preparar artículos y flujos de ejemplo antes de exponer.

## Demostración sugerida

1. Presentar la página principal y el catálogo. Explicar el problema que resuelve.
2. Entrar como invitado e iniciar una conversación con el bot.
3. Solicitar verificación, mostrar el mensaje en Mailtrap y confirmar el OTP.
4. Consultar el pedido simulado y escalar una consulta a atención humana.
5. Mostrar el ticket asignado en la bandeja del agente y el estado en el invitado.
6. Intercambiar mensajes en tiempo real, adjuntar una imagen y descargarla.
7. Mostrar el panel administrativo, disponibilidad, prioridad y ciclos SLA.
8. Iniciar y resolver el ticket con el agente responsable; mostrar el historial y aviso.
9. Mostrar los flujos del bot, artículos de conocimiento y búsqueda por permisos.
10. Cerrar explicando separación de responsabilidades, seguridad y despliegue.

Validar el flujo completo antes de la presentación. Mostrar únicamente las operaciones
que hayan sido comprobadas contra el backend real.
