# Integración y validación

Conservar ambos repositorios como carpetas hermanas. Aplicar el parche del backend
sobre la rama que contiene la implementación completa y la corrección de invitados.
No sustituir el backend completo ni ejecutar migraciones destructivas.

Desde el backend, en PowerShell (ajusta la ubicación del archivo descargado):

```powershell
git status --short
git apply --check --ignore-space-change "$HOME\Downloads\HelpdeskAJ_backend_frontend_integration.patch"
git apply --ignore-space-change "$HOME\Downloads\HelpdeskAJ_backend_frontend_integration.patch"
npm run build
npm test
docker compose up -d postgres elasticsearch
npm run dev
```

Si el parche no aplica, revisar las diferencias locales antes de continuar.
Mantener un único backend escuchando en el puerto 3000. No iniciar simultáneamente
el backend en Docker y mediante npm. Configurar SMTP en el .env local y conservar
la configuración de Elasticsearch existente.

Desde el frontend, tras extraer el ZIP sobre la carpeta del proyecto sin borrar .git:

```powershell
npm ci
npm run check
npm test
npm run dev
```

Abrir http://localhost:5500. Usar localhost de manera consistente para las cookies.
Las pruebas automáticas del frontend usan respuestas HTTP controladas; ejecutar
además la lista de pruebas manuales contra los servicios reales.

## Docker completo

Detener primero los procesos locales de Node. Desde el backend:

```powershell
docker compose -f docker-compose.yml -f docker-compose.frontend.yml config --quiet
docker compose -f docker-compose.yml -f docker-compose.frontend.yml up -d --build
docker compose -f docker-compose.yml -f docker-compose.frontend.yml ps
```

No usar `down -v` si se desea conservar los datos.

## Commits sugeridos

Backend, después de verificar el parche:

```powershell
git add src/modules/guest/adapters/inbound/guest.routes.ts src/modules/knowledge/ src/modules/tickets/adapters/inbound/ticket.routes.ts src/modules/tickets/application/TicketLifecycleService.ts src/infrastructure/realtime/conversation-updates.ts src/infrastructure/realtime/socket-auth.ts
git commit -m "fix: complete frontend integration contracts"
git add docker-compose.frontend.yml
git commit -m "build: add frontend compose service"
```

Frontend, después de verificar los cambios y asegurarse de que no hay archivos ajenos:

```powershell
git add js css pages index.html
git commit -m "feat: complete frontend support workflows"
git add server.mjs Dockerfile .dockerignore package.json package-lock.json scripts tests
git commit -m "build: configure frontend deployment and validation"
git add README.md docs
git commit -m "docs: document frontend integration and acceptance tests"
```

PR title: `feat: complete Helpdesk AJ frontend integration`

Conservar los commits existentes de disponibilidad de agentes. No publicar secretos.
