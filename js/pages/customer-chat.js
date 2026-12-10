
import {
  getBotFlows,
  startBot,
  getBotState,
  respondToBot
} from '../api/bot.api.js';

import {
  createConversation,
  getConversations,
  getConversation,
  getMessages,
  escalateConversation
} from '../api/conversations.api.js';

import { getCategories } from '../api/tickets.api.js';
import { getOrders } from '../api/orders.api.js';
import { requireSession } from '../utils/session.js';
import { renderLayout } from '../components/layout.js';
import { el, formatDate, showMessage } from '../utils/dom.js';
import { ChatRealtime } from '../socket/chat-realtime.js';
import { socket } from '../socket/socket-client.js';
import { messageAttachments } from '../components/attachments.js';
import {
  createBotWelcome,
  createBotGuidance
} from '../components/bot-guidance.js';

const conversationStatuses = {
  BOT: 'Atención automatizada',
  WAITING_AGENT: 'Esperando agente',
  HUMAN: 'Atención humana',
  FINISHED: 'Finalizada'
};

const senderLabels = {
  BOT: 'Asistente de soporte',
  CUSTOMER: 'Tú',
  AGENT: 'Agente de soporte',
  SYSTEM: 'Sistema'
};

class CustomerChat {
  constructor() {
    this.conversation = null;
    this.botState = null;
    this.categories = [];
    this.busy = false;

    this.list = document.querySelector('#conversation-list');
    this.messages = document.querySelector('#chat-messages');
    this.options = document.querySelector('#bot-options');
    this.status = document.querySelector('#chat-status');
    this.notice = document.querySelector('#chat-notice');
    this.title = document.querySelector('#chat-title');

    this.newButton = document.querySelector('#new-conversation');
    this.messageForm = document.querySelector('#message-form');
    this.messageInput = document.querySelector('#message-input');

    this.escalationForm = document.querySelector('#escalation-form');
    this.categorySelect = document.querySelector('#category');
    this.orderField = document.querySelector('#order-field');
    this.orderInput = document.querySelector('#order-id');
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

    const refresh = el('button', { className: 'button button--ghost button--small', text: 'Actualizar mensajes', attrs: { type: 'button' } });
    refresh.addEventListener('click', () => {
      if (this.conversation) void this.execute(() => this.loadMessages());
    });
    this.messages.before(refresh);

    socket.on('connect', () => {
      this.requestConversationRefresh();
    });
    this.newButton.addEventListener('click', () => {
      this.execute(() => this.createNewConversation());
    });

    this.messageForm.addEventListener('submit', (event) => {
      event.preventDefault();
      this.execute(() => this.submitMessage());
    });

    this.escalationForm.addEventListener('submit', (event) => {
      event.preventDefault();
      this.execute(() => this.escalate());
    });

    this.categorySelect.addEventListener('change', () => {
      this.updateOrderField();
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
          this.refreshAssignedConversation()
        );
      }
    }
  }

  setControlsDisabled(disabled) {
    const controls = [
      this.newButton,
      ...this.list.querySelectorAll('button'),
      ...this.options.querySelectorAll('button'),
      ...this.messageForm.querySelectorAll('input, button'),
      ...this.escalationForm.querySelectorAll(
        'input, select, textarea, button'
      )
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
          text: 'Todavía no tienes conversaciones.'
        })
      );

      return;
    }

    for (const conversation of conversations) {
      const active =
        this.conversation?.id === conversation.id;

      const button = el(
        'button',
        {
          className: `conversation-item ${active ? 'is-active' : ''}`,
          attrs: { type: 'button' }
        },
        el('strong', {
          text: conversation.ticketId
            ? 'Solicitud de soporte'
            : 'Conversación de soporte'
        }),
        el('span', {
          className: 'small-muted',
          text: conversationStatuses[
            conversation.attentionState
          ]
        }),
        el('small', {
          className: 'small-muted',
          text: formatDate(conversation.createdAt)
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

  async createNewConversation() {
  const { conversation } = await createConversation();

  this.conversation = conversation;
  this.botState = null;

  this.escalationForm.reset();
  this.messageForm.reset();

  const url = new URL(window.location.href);

  url.searchParams.set('id', conversation.id);
  window.history.replaceState(null, '', url);

  this.hideControls();
  await this.realtime.open(this.conversation.id);

  this.title.textContent = 'Asistente de soporte';
  this.status.textContent = 'Atención automatizada';

  await this.loadConversations();
  await this.loadMessages();
  await this.showAvailableFlows();
}

  async selectConversation(id) {
    const { conversation } = await getConversation(id);

    this.conversation = conversation;
    this.botState = null;

    this.escalationForm.reset();
    this.messageForm.reset();

    const url = new URL(window.location.href);

    url.searchParams.set('id', id);
    window.history.replaceState(null, '', url);

    this.hideControls();
    await this.realtime.open(this.conversation.id);

    await this.loadConversations();
    await this.loadMessages();
    await this.updateConversationState();
  }

  hideControls() {
    this.options.hidden = true;
    this.options.replaceChildren();
    this.messageForm.hidden = true;
    this.escalationForm.hidden = true;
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
    const senderType = message.senderType.toLowerCase();

    const bubble = el(
      'article',
      {
        className: `chat-message chat-message--${senderType}`
      },
      el('span', {
        className: 'chat-message__sender',
        text: senderLabels[message.senderType] || 'Soporte'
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

    bubble.append(messageAttachments(message, false, message.senderType === 'CUSTOMER' && this.conversation?.attentionState === 'HUMAN', attachment => {
      const updated = { ...message, attachments: [...(message.attachments || []), attachment] };
      this.realtime.addMessages([updated]);
    }));
    bubble.querySelector('.chat-message__body').style.whiteSpace = 'pre-wrap';
    this.messages.append(bubble);
  }

  async updateConversationState() {
    this.hideControls();

    const state = this.conversation.attentionState;

    this.status.textContent =
      conversationStatuses[state] || state;

    switch (state) {
      case 'BOT':
        this.title.textContent = 'Asistente de soporte';
        await this.loadBotState();
        break;

      case 'WAITING_AGENT':
        this.title.textContent = 'Solicitud registrada';
        this.status.textContent =
          'Tu solicitud está esperando un agente disponible.';
        break;

      case 'HUMAN':
        this.messageInput.placeholder = 'Escribe un mensaje...';
        this.title.textContent = 'Agente de soporte';
        this.messageInput.maxLength = 5000;
        this.messageForm.hidden = false;
        break;

      case 'FINISHED':
        this.title.textContent = 'Conversación finalizada';
        this.status.textContent =
          'Puedes consultar el historial de mensajes.';
        break;
    }
  }

  async loadBotState() {
    let response;

    try {
      response = await getBotState(
        this.conversation.id
      );
    } catch (error) {
      if (error.status !== 404) {
        throw error;
      }

      await this.showAvailableFlows();
      return;
    }

    this.botState = response.state;
    await this.renderBotState();
  }

  async showAvailableFlows() {
    const { flows } = await getBotFlows();

    this.options.replaceChildren();
    this.options.hidden = false;

    if (!flows.length) {
      this.options.append(
        el('p', {
          className: 'small-muted',
          text: 'No hay flujos de atención disponibles.'
        })
      );

      return;
    }

    this.options.append(createBotWelcome());
    this.messageInput.maxLength = 1000;
    this.messageInput.placeholder = 'Escribe el motivo de tu consulta...';
    this.messageForm.hidden = false;

    for (const flow of flows) {
      this.addOption(flow.name, async () => {
        const { state } = await startBot(
          this.conversation.id,
          flow.id
        );

        this.botState = state;

        await this.loadMessages();
        await this.renderBotState();
      });
    }
  }

  addOption(label, action) {
    const button = el('button', {
      className: 'button button--ghost bot-option',
      text: label,
      attrs: { type: 'button' }
    });

    button.addEventListener('click', () => {
      this.execute(action);
    });

    this.options.append(button);
  }

  async renderBotState() {
    this.hideControls();

    if (!this.botState) {
      return;
    }

    if (this.botState.action === 'ESCALATED' && this.botState.ticketId) {
      const message = this.botState.message;
      await this.refreshConversation();
      if (message) showMessage(this.notice, message);
      return;
    }

    if (this.botState.requiresEscalation) {
      await this.showEscalationForm();
      return;
    }

    if (this.botState.finished) {
      await this.refreshConversation();
      return;
    }

    const node = this.botState.node;

    if (!node) {
      return;
    }

    this.options.hidden = false;

    if (node.type !== 'TEXT_INPUT') {
      for (const option of node.options) {
        this.addOption(option.label, () => {
          return this.submitBotInput({
            optionId: option.id
          });
        });
      }
    }

    const hasAgentOption = node.options.some(
  (option) =>
    option.label.trim().toLowerCase() ===
    'hablar con un agente'
);

if (!hasAgentOption) {
  this.addOption('Hablar con un agente', () => {
    return this.submitBotInput({
      requestAgent: true
    });
  });
}

    this.options.append(
      this.botState.awaitingOrderSelection
        ? el('p', {
            className: 'small-muted',
            text: 'Escribe el código del pedido mostrado en el chat. También puedes volver al menú o solicitar un agente.'
          })
        : createBotGuidance(node, this.botState.offerAgent)
    );

    this.messageInput.maxLength = 1000;
    this.messageInput.placeholder = this.botState.awaitingOrderSelection
      ? 'Escribe el código completo del pedido...'
      : 'Escribe una pregunta o selecciona una opción...';

    this.messageForm.hidden = false;

    if (this.botState.offerAgent) {
      this.status.textContent =
        'Puedes solicitar atención humana.';
    }
  }

  async submitBotInput(input) {
    const { state } = await respondToBot(
      this.conversation.id,
      input
    );

    this.botState = state;

    await this.loadMessages();
    await this.renderBotState();
  }

  async submitMessage() {
  if (!this.conversation) {
    return;
  }

  const text = this.messageInput.value.trim();

  if (!text) {
    return;
  }

  if (this.conversation.attentionState === 'BOT') {
    if (!this.botState) {
      const { flows } = await getBotFlows();
      const flow = flows.find(item => item.name === 'Consulta de pedido') || flows[0];
      if (!flow) throw new Error('No hay flujos de atención disponibles.');
      const { state } = await startBot(this.conversation.id, flow.id);
      this.botState = state;
    }
    await this.submitBotInput({ text });
  } else if (
    this.conversation.attentionState === 'HUMAN'
  ) {
    await this.realtime.send(text);
  }

  this.messageForm.reset();
}

  async showEscalationForm() {
    const { categories } = await getCategories();

    this.categories = categories;

    this.categorySelect.replaceChildren(
      el('option', {
        text: 'Selecciona una categoría',
        attrs: { value: '' }
      })
    );

    for (const category of categories) {
      this.categorySelect.append(
        el('option', {
          text: category.name,
          attrs: { value: category.id }
        })
      );
    }

    const defaultCategory = categories.find(
      (category) => category.name === 'Contacto con agente'
    );

    if (defaultCategory) {
      this.categorySelect.value = defaultCategory.id;
    }

    const { orders } = await getOrders();
    this.orderInput.replaceChildren(el('option', { text: 'Selecciona un pedido', attrs: { value: '' } }));
    for (const order of orders) this.orderInput.append(el('option', { text: order.code, attrs: { value: order.id } }));
    this.updateOrderField();

    this.status.textContent =
      'Completa los datos de tu solicitud.';

    this.escalationForm.hidden = false;
  }

  updateOrderField() {
    const category = this.categories.find(
      (item) => item.id === this.categorySelect.value
    );

    const requiresOrder = Boolean(
      category?.requiresOrder
    );

    this.orderField.hidden = !requiresOrder;
    this.orderInput.required = requiresOrder;

    if (!requiresOrder) {
      this.orderInput.value = '';
    }
  }

  async escalate() {
    const form = this.escalationForm;

    const category = this.categories.find(
      (item) => item.id === this.categorySelect.value
    );

    if (!category) {
      throw new Error('Selecciona una categoría.');
    }

    const input = {
      categoryId: category.id,
      title: form.elements.title.value.trim(),
      description: form.elements.description.value.trim()
    };

    if (category.requiresOrder) {
      input.orderId = this.orderInput.value.trim();
    }

    const { ticket, duplicates } =
      await escalateConversation(
        this.conversation.id,
        input
      );

    form.reset();

    await this.refreshConversation();
    await this.loadMessages();

    let message = `Ticket ${ticket.code} registrado correctamente.`;

    if (duplicates?.hasDuplicates) {
      message += ` ${duplicates.warning}.`;
    }

    showMessage(this.notice, message);
  }

  async refreshConversation() {
    const { conversation } = await getConversation(
      this.conversation.id
    );

    this.conversation = conversation;
    this.botState = null;

    await this.loadConversations();
    await this.updateConversationState();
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
            text: 'Selecciona una opción para comenzar.'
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
      () => this.refreshAssignedConversation()
    );
  }

  async refreshAssignedConversation() {
    if (!this.conversation) {
      await this.loadConversations();
      return;
    }

    const conversationId = this.conversation.id;
    const previousState = this.conversation.attentionState;

    const { conversation } = await getConversation(
      conversationId
    );

    this.conversation = conversation;

    await this.loadConversations();

    if (previousState !== conversation.attentionState) {
      this.botState = null;
      await this.loadMessages();
      await this.updateConversationState();
    }
  }
}

const user = await requireSession(['CUSTOMER']);

if (user) {
  renderLayout(user, 'Chat de soporte');

  const chat = new CustomerChat();

  await chat.init();
}
