// Backend local aprobado: consultar API exclusivamente desde este cliente.
export const API_BASE_URL = 'http://localhost:3000';

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export async function apiRequest(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      credentials: 'include',
      headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers }
    });
  } catch {
    throw new ApiError('No se pudo conectar al servidor. Revisa que el backend esté encendido.', 0);
  }

  if (response.status === 204) { return null; }
  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : null;
  if (!response.ok) {
    throw new ApiError(data?.error || `La operación no pudo completarse (${response.status}).`, response.status);
  }
  return data;
}
