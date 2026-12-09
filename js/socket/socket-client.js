import { io } from '/node_modules/socket.io-client/dist/socket.io.esm.min.js';
import { API_BASE_URL } from '../api/api-client.js';

export const socket = io(API_BASE_URL, {
  withCredentials: true,
  autoConnect: false,
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 1000,
  reconnectionDelayMax: 5000,
  timeout: 10000
});

export function connectSocket() {
  if (!socket.connected) {
    socket.connect();
  }
}

export function disconnectSocket() {
  socket.disconnect();
}

export async function socketRequest(event, payload) {
  if (!socket.connected) {
    throw new Error('No hay conexión en tiempo real.');
  }

  let response;

  try {
    response = await socket
      .timeout(10000)
      .emitWithAck(event, payload);
  } catch {
    throw new Error(
      'No se recibió confirmación del servidor.'
    );
  }

  if (!response?.ok) {
    const error = new Error(
      response?.error || 'No se pudo completar la operación.'
    );

    error.status = response?.status;

    throw error;
  }

  return response;
}

export function joinConversation(conversationId) {
  return socketRequest('conversation:join', {
    conversationId
  });
}

export function leaveConversation(conversationId) {
  return socketRequest('conversation:leave', {
    conversationId
  });
}

export function syncConversation(conversationId, afterId) {
  return socketRequest('conversation:sync', {
    conversationId,
    limit: 100,
    ...(afterId ? { afterId } : {})
  });
}

export function sendSocketMessage(
  conversationId,
  body,
  clientMessageId
) {
  return socketRequest('message:send', {
    conversationId,
    body,
    clientMessageId
  });
}