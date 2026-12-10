
import {
  getConversations,
  getConversation,
  getMessages
} from '../api/conversations.api.js';

import { getTicket } from '../api/tickets.api.js';
import { requireSession } from '../utils/session.js';
import { renderLayout } from '../components/layout.js';
import { el, formatDate, showMessage } from '../utils/dom.js';
import { ChatRealtime } from '../socket/chat-realtime.js';
import { socket } from '../socket/socket-client.js';
import { messageAttachments } from '../components/attachments.js';

const conversationStatuses = {
  BOT: 'Atención automatizada',
  WAITING_AGENT: 'Esperando agente',
  HUMAN: 'Atención humana',
  FINISHED: 'Finalizada'
};

const senderLabels = {
  BOT: 'Asistente de soporte',
  CUSTOMER: 'Cliente',
  AGENT: 'Agente de soporte',
  SYSTEM: 'Sistema'
};

class StaffChat {
  constructor(user) {
    this.user = user;
    this.conversation = null;
    this.ticket = null;
    this.busy = false;

    this.list = document.querySelector('#conversation-list');
    this.messages = document.querySelector('#chat-messages');
    this.title = document.querySelector('#chat-title');
    this.status = document.querySelector('#chat-status');
    this.ticketLabel = document.querySelector('#chat-ticket');
    this.notice = document.querySelector('#chat-notice');

    this.refreshButton = document.querySelector(
      '#refresh-conversations'
    );

    this.messageForm = document.querySelector('#message-form');
    this.messageInput = document.querySelector('#message-input');
    this.refreshPending = false;

    this.realtime = new ChatRealtime(
    (messages) => this.renderHistory(messages),
    (error) => showMessage(
        this.notice,
        error.message,
        true
    )
    );
  }

  async init() {
    this.bindEvents();

    await this.execute(async () => {
      await this.loadConversations();

      const id = new URLSearchParams(window.location.search)
        .get('id');

      if (id) {
        await this.selectConversation(id);
      }
    });
  }

  bindEvents() {
    socket.on('conversations:changed', () => {
    this.requestConversationRefresh();
  });

  socket.on('connect', () => {
    this.requestConversationRefresh();
  });
    this.refreshButton.addEventListener('click', () => {
      void this.execute(async () => {
        if (this.conversation) {
          await this.selectConversation(this.conversation.id);
        } else {
          await this.loadConversations();
        }
      });
    });

    this.messageForm.addEventListener('submit', (event) => {
      event.preventDefault();

      void this.execute(() => this.submitMessage());
    });
  }

  async execute(action) {
    if (this.busy) {
      return;
    }

    this.busy = true;
    this.notice.hidden = true;
    this.setControlsDisabled(true);

    try {
      await action();
    } catch (error) {
      showMessage(this.notice, error.message, true);
    } finally {
      this.busy = false;
      this.setControlsDisabled(false);

      if (this.refreshPending) {
        this.refreshPending = false;

        void this.execute(() =>
          this.refreshAssignedConversations()
        );
      }
    }
  }

  setControlsDisabled(disabled) {
    const controls = [
      this.refreshButton,
      ...this.list.querySelectorAll('button'),
      ...this.messageForm.querySelectorAll('input, button')
    ];

    for (const control of controls) {
      control.disabled = disabled;
    }
  }

  async loadConversations() {
    const { conversations } = await getConversations();

    this.list.replaceChildren();

    if (!conversations.length) {
      this.list.append(
        el('p', {
          className: 'empty-state',
          text: 'No hay conversaciones disponibles.'
        })
      );

      return;
    }

    for (const conversation of conversations) {
        const { ticket } = await getTicket(
            conversation.ticketId
            );
      const active =
        this.conversation?.id === conversation.id;

      const button = el(
        'button',
        {
          className: `conversation-item ${active ? 'is-active' : ''}`,
          attrs: { type: 'button' }
        },
        el('strong', {
            text: ticket.title
            }),
            el('span', {
            className: 'ticket-code',
            text: ticket.code
            }),
        el('span', {
          className: 'small-muted',
          text: conversationStatuses[
            conversation.attentionState
          ]
        }),
        el('small', {
          className: 'small-muted',
          text: formatDate(conversation.updatedAt)
        })
      );

      button.addEventListener('click', () => {
        this.execute(() => {
          return this.selectConversation(conversation.id);
        });
      });

      this.list.append(button);
    }
  }

  async selectConversation(id) {
    this.messageForm.hidden = true;
    this.conversation = null;
    this.ticket = null;
    this.messages.replaceChildren();
    this.title.textContent = 'Atención al cliente';
    this.status.textContent = 'Cargando conversación…';
    this.ticketLabel.textContent = '';

    const { conversation } = await getConversation(id);

    const response = conversation.ticketId
      ? await getTicket(conversation.ticketId)
      : null;

    this.conversation = conversation;
    this.ticket = response?.ticket ?? null;
    await this.realtime.open(conversation.id);

    this.messageForm.reset();

    const url = new URL(window.location.href);

    url.searchParams.set('id', id);
    window.history.replaceState(null, '', url);

    await this.loadConversations();
    await this.loadMessages();

    this.updateConversationState();
  }

  async loadMessages() {
    const messages = [];
    let afterId;

    do {
        const response = await getMessages(
        this.conversation.id,
        100,
        afterId
        );

        messages.push(...response.messages);
        afterId = response.nextAfterId;
    } while (afterId);

    if (
        this.realtime.conversationId === this.conversation.id
    ) {
        this.realtime.addMessages(messages);
    } else {
        this.renderHistory(messages);
    }
    }

  renderMessage(message) {
    const isOwnMessage =
      message.senderUserId === this.user.id;

    const messageClass = isOwnMessage
      ? 'customer'
      : message.senderType === 'SYSTEM'
        ? 'system'
        : 'incoming';

    const bubble = el(
      'article',
      {
        className: `chat-message chat-message--${messageClass}`
      },
      el('span', {
        className: 'chat-message__sender',
        text: isOwnMessage
          ? 'Tú'
          : senderLabels[message.senderType] || 'Soporte'
      }),
      el('p', {
        className: 'chat-message__body',
        text: message.body
      }),
      el('small', {
        className: 'chat-message__time',
        text: formatDate(message.createdAt)
      })
    );

    bubble.append(messageAttachments(message, false, isOwnMessage && this.canSendMessage(), attachment => {
      const updated = { ...message, attachments: [...(message.attachments || []), attachment] };
      this.realtime.addMessages([updated]);
    }));
    this.messages.append(bubble);
  }

  canSendMessage() {
    return Boolean(
      this.conversation?.attentionState === 'HUMAN' &&
      this.ticket &&
      this.ticket.status !== 'RESOLVED' &&
      this.ticket.assignedAgentId === this.user.id
    );
  }

  updateConversationState() {
    const state = this.conversation.attentionState;

    this.title.textContent =
      this.ticket?.title || 'Atención al cliente';

    this.status.textContent =
      conversationStatuses[state] || state;

    this.ticketLabel.textContent = this.ticket
      ? `Ticket: ${this.ticket.code}`
      : 'Sin ticket asociado';

    this.messageForm.hidden = !this.canSendMessage();

    if (state === 'FINISHED') {
      this.status.textContent =
        'Conversación finalizada. Historial disponible.';
    } else if (state === 'WAITING_AGENT') {
      this.status.textContent =
        'Esperando asignación de un agente.';
    } else if (
      state === 'HUMAN' &&
      !this.canSendMessage()
    ) {
      this.status.textContent =
        'Conversación en supervisión. Solo lectura.';
    }
  }
  
  async submitMessage() {
    if (!this.canSendMessage()) {
        throw new Error(
        'No tienes permiso para responder esta conversación.'
        );
    }

    const body = this.messageInput.value.trim();

    if (!body) {
        return;
    }

    if (body.length > 5000) {
        throw new Error(
        'El mensaje no debe superar los 5000 caracteres.'
        );
    }

    await this.realtime.send(body);

    this.messageForm.reset();

    await this.loadConversations();
    }

  renderHistory(messages) {
    this.messages.replaceChildren();

    for (const message of messages) {
        this.renderMessage(message);
    }

    if (!messages.length) {
        this.messages.append(
        el('p', {
            className: 'empty-state',
            text: 'Todavía no hay mensajes.'
        })
        );
    }

    this.messages.scrollTop =
        this.messages.scrollHeight;
    }

  requestConversationRefresh() {
    this.refreshPending = true;

    if (this.busy) {
      return;
    }

    this.refreshPending = false;

    return this.execute(
      () => this.refreshAssignedConversations()
    );
  }

  async refreshAssignedConversations() {
    await this.loadConversations();

    if (!this.conversation) {
      return;
    }

    const conversationId = this.conversation.id;

    const { conversation } = await getConversation(
      conversationId
    );

    const ticketResponse = conversation.ticketId
      ? await getTicket(conversation.ticketId)
      : null;

    this.conversation = conversation;
    this.ticket = ticketResponse?.ticket ?? null;

    await this.loadMessages();
    this.updateConversationState();
  }
}

const role = document.body.dataset.role;

const user = await requireSession([role]);

if (user) {
  renderLayout(user, 'Conversaciones');

  const chat = new StaffChat(user);

  await chat.init();
}
