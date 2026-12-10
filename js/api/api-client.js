// La API se consulta exclusivamente desde este cliente.
export const API_BASE_URL = 'http://localhost:3000';

export class ApiError extends Error {
  constructor(message, status, retryAfter = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

export async function apiRequest(path, options = {}) {
  const { responseType, ...requestOptions } = options;
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...requestOptions,
      credentials: 'include',
      headers: {
        ...(requestOptions.body && !(requestOptions.body instanceof FormData)
          ? { 'Content-Type': 'application/json' }
          : {}),
        ...requestOptions.headers
      }
    });
  } catch {
    throw new ApiError('No se pudo conectar al servidor. Revisa que el backend esté encendido.', 0);
  }

  if (response.status === 204) return null;
  if (response.ok && responseType === 'blob') return response.blob();
  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : null;
  if (!response.ok) {
    throw new ApiError(
      data?.error || `La operación no pudo completarse (${response.status}).`,
      response.status,
      response.headers.get('retry-after')
    );
  }
  return data;
}

export function jsonRequest(path, method, input) {
  return apiRequest(path, {
    method,
    ...(input === undefined ? {} : { body: JSON.stringify(input) })
  });
}
