export const destinations = {
  CUSTOMER: '/pages/cliente/index.html',
  AGENT: '/pages/agente/index.html',
  ADMIN: '/pages/administrador/index.html'
};
export const roleLabels = { CUSTOMER: 'Cliente', AGENT: 'Agente', ADMIN: 'Administrador' };
export const statuses = { OPEN: 'Abierto', IN_PROGRESS: 'En progreso', RESOLVED: 'Resuelto' };
export const priorities = { LOW: 'Baja', MEDIUM: 'Media', HIGH: 'Alta', CRITICAL: 'Crítica' };
export function destinationFor(role) { return destinations[role] || '/pages/auth/login.html'; }
