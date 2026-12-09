
import {
  socket,
  syncConversation,
  leaveConversation,
  sendSocketMessage
} from './socket-client.js';

export class ChatRealtime {
  constructor(onMessages, onError) {
    this.conversationId = null;
    this.messages = new Map();
    this.pendingMessage = null;
    this.onMessages = onMessages;
    this.onError = onError;

    socket.on('message:new', ({ message }) => {
      if (message.conversationId === this.conversationId) {
        this.addMessages([message]);
      }
    });

    socket.on('connect', () => {
      if (this.conversationId) {
        this.synchronize().catch(this.onError);
      }
    });
  }

  async open(conversationId) {
    const previousId = this.conversationId;

    this.conversationId = conversationId;
    this.messages.clear();

    if (
      socket.connected &&
      previousId &&
      previousId !== conversationId
    ) {
      await leaveConversation(previousId);
    }

    if (socket.connected) {
      await this.synchronize();
    }
  }

  async synchronize() {
    const conversationId = this.conversationId;

    if (!conversationId || !socket.connected) {
      return;
    }

    let afterId;

    do {
      const response = await syncConversation(
        conversationId,
        afterId
      );

      if (this.conversationId !== conversationId) {
        return;
      }

      this.addMessages(response.messages);
      afterId = response.nextAfterId;
    } while (afterId);
  }

  addMessages(messages) {
    for (const message of messages) {
      if (message.conversationId === this.conversationId) {
        this.messages.set(message.id, message);
      }
    }

    const ordered = [...this.messages.values()].sort(
      (first, second) =>
        new Date(first.createdAt) -
        new Date(second.createdAt) ||
        first.id.localeCompare(second.id)
    );

    this.onMessages(ordered);
  }

  async send(body) {
    if (!this.conversationId) {
      throw new Error('Selecciona una conversación.');
    }

    if (!this.pendingMessage) {
      this.pendingMessage = {
        conversationId: this.conversationId,
        body,
        clientMessageId: crypto.randomUUID()
      };
    }

    const pending = this.pendingMessage;

    if (
      pending.body !== body ||
      pending.conversationId !== this.conversationId
    ) {
      throw new Error(
        'Reintenta primero el envío del mensaje pendiente.'
      );
    }

    try {
      const response = await sendSocketMessage(
        pending.conversationId,
        pending.body,
        pending.clientMessageId
      );

      this.addMessages([response.message]);
      this.pendingMessage = null;

      return response.message;
    } catch (error) {
      if ([400, 401, 403, 404].includes(error.status)) {
        this.pendingMessage = null;
      }

      throw error;
    }
  }
}
