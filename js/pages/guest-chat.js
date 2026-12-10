import * as guestApi from '../api/guest.api.js';
import { getCurrentUser } from '../api/auth.api.js';
import { getOrders } from '../api/orders.api.js';
import { renderOrders } from '../components/order-list.js';
import { messageAttachments, renderAttachments } from '../components/attachments.js';
import { mountSearch } from '../components/search-panel.js';
import { renderTicketHistory } from '../components/ticket-history.js';
import { actionButton, bindForm, button, empty, field, input, row, section, select, submitButton, text, textarea } from '../components/support-ui.js';
import { el, formatDate, showMessage, setBusy } from '../utils/dom.js';
import { destinationFor, priorities, statuses } from '../utils/roles.js';
import { ChatRealtime } from '../socket/chat-realtime.js';
import { socket, connectSocket, disconnectSocket } from '../socket/socket-client.js';
import { createBotWelcome, createBotGuidance } from '../components/bot-guidance.js';

const states = { BOT: 'Atención automatizada', WAITING_AGENT: 'Esperando agente', HUMAN: 'Atención humana', FINISHED: 'Finalizada' };
const senders = { CUSTOMER: 'Tú', AGENT: 'Agente de soporte', BOT: 'Asistente de soporte', SYSTEM: 'Sistema' };
const REOPEN_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

class GuestChat {
  constructor() {
    this.session = null;
    this.conversation = null;
    this.botState = null;
    this.busy = false;
    this.refreshing = false;
    this.pendingSend = null;
    this.messageSignature = null;
    this.transcript = [];
    this.notice = document.querySelector('#page-notice');
    this.sessionState = document.querySelector('#guest-session-state');
    this.sessionActions = document.querySelector('#guest-session-actions');
    this.newButton = document.querySelector('#new-guest-conversation');
    this.conversations = document.querySelector('#guest-conversations');
    this.chatState = document.querySelector('#guest-chat-state');
    this.chatTitle = document.querySelector('#guest-chat-title');
    this.messages = document.querySelector('#guest-messages');
    this.controls = document.querySelector('#guest-controls');
    this.ticket = document.querySelector('#guest-ticket');
    this.privatePanel = document.querySelector('#guest-private');
    this.orders = document.querySelector('#guest-orders');
    this.tickets = document.querySelector('#guest-tickets');
    this.search = document.querySelector('#guest-search');
    this.realtime = new ChatRealtime(
      messages => this.renderMessages(messages),
      error => {
        if (this.verified && error.status !== 403) showMessage(this.notice, error.message, true);
      }
    );
  }

  get verified() { return Boolean(this.session?.verifiedAt); }

  async init() {
    try {
      let registered;
      try { ({ user: registered } = await getCurrentUser()); }
      catch (error) { if (error.status !== 401) throw error; }
      if (registered) {
        this.sessionState.textContent = 'Ya tienes una sesión de usuario. Para probar como invitado, cierra esa sesión o utiliza otro perfil del navegador.';
        this.sessionActions.append(el('a', { className: 'button button--small', text: 'Ir a mi cuenta', attrs: { href: destinationFor(registered.role) } }));
        return;
      }
      this.newButton.addEventListener('click', () => { void this.execute(() => this.createConversation(), this.newButton); });
      socket.on('conversations:changed', () => { void this.refresh(); });
      socket.on('connect', () => { if (this.verified) void this.refresh(); });
      // Permite detectar resolución, asignación o adjuntos aun si no se recibe un evento.
      setInterval(() => { if (!document.hidden && this.verified && this.conversation) void this.refresh(); }, 5000);
      try { ({ session: this.session } = await guestApi.getGuestSession()); }
      catch (error) { if (error.status !== 401) throw error; }
      this.renderSession();
      if (this.verified) await this.activateVerified();
      else this.conversations.replaceChildren(empty('Verifica tu correo para recuperar conversaciones anteriores.'));
    } catch (error) { showMessage(this.notice, error.message, true); }
  }

  async execute(action, control) {
    if (this.busy) return;
    this.busy = true;
    if (control) setBusy(control, true);
    this.notice.hidden = true;
    try {
      if (this.refreshTask) await this.refreshTask;
      await action();
    }
    catch (error) {
      if (error.status === 401) this.clearSession();
      const message = error.status === 429 ? 'Se alcanzó el límite de solicitudes. Espera antes de solicitar o confirmar otro código.' : error.message;
      showMessage(this.notice, message, true);
    } finally {
      this.busy = false;
      if (control?.isConnected) setBusy(control, false);
      this.newButton.disabled = !this.session;
    }
  }

  makeAction(label, action, secondary = false) {
    const control = button(label, () => { void this.execute(action, control); }, secondary);
    return control;
  }

  bind(form, action) {
    form.addEventListener('submit', event => {
      event.preventDefault();
      void this.execute(action, event.submitter || form.querySelector('[type=submit]'));
    });
  }

  clearSession() {
    disconnectSocket();
    this.session = this.conversation = this.botState = this.pendingSend = null;
    this.realtime.conversationId = null;
    this.realtime.messages.clear();
    this.transcript = [];
    this.messageSignature = null;
    this.privatePanel.hidden = true;
    for (const target of [this.conversations, this.controls, this.ticket, this.orders, this.tickets, this.search, this.messages]) target.replaceChildren();
    this.chatTitle.textContent = 'Asistente de soporte';
    this.chatState.textContent = 'Inicia una sesión para continuar.';
    history.replaceState(null, '', window.location.pathname);
    this.renderSession();
  }

  renderSession() {
    this.sessionActions.replaceChildren();
    this.newButton.disabled = !this.session;
    if (!this.session) {
      this.sessionState.textContent = 'Puedes iniciar una conversación sin crear una cuenta.';
      this.sessionActions.append(this.makeAction('Iniciar como invitado', async () => {
        ({ session: this.session } = await guestApi.createGuestSession());
        this.renderSession();
        await this.createConversation();
      }));
      return;
    }
    if (this.verified) {
      this.sessionState.textContent = `Correo verificado: ${this.session.email}`;
    } else {
      this.sessionState.textContent = 'Sesión anónima activa. Verifica tu correo para acceder a pedidos e historial.';
      const identity = el('form', {});
      const name = input('name', { required: '', minlength: 2, maxlength: 160, autocomplete: 'name' }, this.session.name);
      const email = input('email', { type: 'email', required: '', maxlength: 254, autocomplete: 'email' }, this.session.email);
      identity.append(field('Nombre', name), field('Correo electrónico', email), submitButton('Guardar identificación'));
      this.bind(identity, async () => {
        ({ session: this.session } = await guestApi.updateGuestIdentity({ name: name.value.trim(), email: email.value.trim() }));
        this.renderSession();
        showMessage(this.notice, 'Identificación registrada. Solicita un código de verificación.');
      });
      this.sessionActions.append(identity);
      if (this.session.email) {
        const send = this.makeAction('Enviar / reenviar código', async () => {
          await guestApi.requestGuestCode();
          showMessage(this.notice, 'Código solicitado. Consulta tu correo. Tiene una vigencia de 10 minutos.');
        }, true);
        const verification = el('form', {});
        const code = input('code', { inputmode: 'numeric', autocomplete: 'one-time-code', pattern: '[0-9]{6}', minlength: 6, maxlength: 6, required: '' });
        verification.append(field('Código de 6 dígitos', code), submitButton('Verificar correo'));
        this.bind(verification, async () => {
          await guestApi.confirmGuestCode(code.value);
          ({ session: this.session } = await guestApi.getGuestSession());
          this.renderSession();
          await this.activateVerified();
          showMessage(this.notice, 'Correo verificado correctamente.');
        });
        this.sessionActions.append(row(send), verification);
      }
    }
    this.sessionActions.append(row(this.makeAction('Finalizar sesión de invitado', async () => {
      if (!window.confirm('¿Finalizar esta sesión? Las conversaciones quedan almacenadas, pero esta sesión dejará de ser válida.')) return;
      await guestApi.endGuestSession();
      this.clearSession();
    }, true)));
  }

  async activateVerified() {
    if (!this.verified) return;
    this.privatePanel.hidden = false;
    connectSocket();
    mountSearch(this.search, this.notice, 'GUEST', id => this.execute(() => this.selectConversation(id)));
    await this.loadPrivate();
    const id = this.conversation?.id || new URLSearchParams(window.location.search).get('id');
    if (id) await this.selectConversation(id);
  }

  async loadPrivate() {
    if (!this.verified) return;
    const [conversations, orders, tickets] = await Promise.all([
      guestApi.getGuestConversations(), getOrders(true), guestApi.getGuestTickets()
    ]);
    this.renderConversationList(conversations.conversations);
    renderOrders(this.orders, orders.orders);
    this.renderTicketList(tickets.tickets);
  }

  renderConversationList(conversations) {
    this.conversations.replaceChildren();
    if (!conversations.length) this.conversations.append(empty('Todavía no tienes conversaciones.'));
    for (const conversation of conversations) {
      const control = this.makeAction(`${states[conversation.attentionState]} · ${formatDate(conversation.createdAt)}`, () => this.selectConversation(conversation.id), true);
      control.className = `conversation-item${this.conversation?.id === conversation.id ? ' is-active' : ''}`;
      this.conversations.append(control);
    }
  }

  renderTicketList(tickets) {
    this.tickets.replaceChildren();
    if (!tickets.length) this.tickets.append(empty('Todavía no tienes tickets.'));
    for (const ticket of tickets) {
      const card = el('article', { className: 'support-item' }, el('h3', { text: `${ticket.code} · ${ticket.title}` }), text(`${statuses[ticket.status]} · Prioridad ${priorities[ticket.priority]}`));
      if (ticket.conversation?.id) card.append(this.makeAction('Abrir conversación', () => this.selectConversation(ticket.conversation.id), true));
      this.tickets.append(card);
    }
  }

  async createConversation() {
    if (!this.session) return;
    const { conversation } = await guestApi.createGuestConversation();
    this.conversation = conversation;
    this.botState = this.pendingSend = null;
    this.transcript = [];
    this.messageSignature = null;
    this.messages.replaceChildren(empty('Selecciona un flujo para comenzar.'));
    this.ticket.replaceChildren();
    if (this.verified) {
      await this.openRealtime(conversation.id);
      await this.loadPrivate();
      this.setUrl(conversation.id);
    }
    this.chatTitle.textContent = 'Asistente de soporte';
    this.chatState.textContent = states.BOT;
    await this.showFlows();
  }

  setUrl(id) {
    const url = new URL(window.location.href);
    url.searchParams.set('id', id);
    history.replaceState(null, '', url);
  }

  async openRealtime(id) {
    if (!this.verified) return;
    try { await this.realtime.open(id); }
    catch (error) {
      if (error.status && error.status !== 409) showMessage(this.notice, error.message, true);
    }
  }

  async selectConversation(id) {
    if (!this.verified) throw new Error('Verifica tu correo antes de consultar el historial.');
    const { conversation } = await guestApi.getGuestConversation(id);
    this.conversation = conversation;
    this.botState = this.pendingSend = null;
    this.messageSignature = null;
    this.controls.replaceChildren();
    this.ticket.replaceChildren();
    this.messages.replaceChildren();
    this.setUrl(id);
    await this.openRealtime(id);
    await this.loadMessages();
    await this.renderConversation();
    this.renderConversationList((await guestApi.getGuestConversations()).conversations);
  }

  async loadMessages() {
    if (!this.verified || !this.conversation) return;
    const id = this.conversation.id;
    const messages = [];
    let cursor;
    do {
      const response = await guestApi.getGuestMessages(id, cursor);
      messages.push(...response.messages);
      cursor = response.nextAfterId;
    } while (cursor);
    if (this.conversation?.id === id) {
      if (this.realtime.conversationId === id) this.realtime.addMessages(messages);
      else this.renderMessages(messages);
    }
  }

  renderMessages(messages, force = false) {
    const signature = JSON.stringify(messages);
    if (!force && signature === this.messageSignature) return;
    this.messageSignature = signature;
    this.messages.replaceChildren();
    for (const message of messages) {
      const article = el('article', { className: `chat-message chat-message--${message.senderType.toLowerCase()}` },
        el('span', { className: 'chat-message__sender', text: senders[message.senderType] || 'Soporte' }),
        el('p', { className: 'chat-message__body', text: message.body }),
        message.createdAt ? el('small', { className: 'chat-message__time', text: formatDate(message.createdAt) }) : null);
      if (this.verified && message.id) {
        article.append(messageAttachments(message, true,
          message.senderType === 'CUSTOMER' && this.conversation?.attentionState === 'HUMAN',
          attachment => {
            const updated = { ...message, attachments: [...(message.attachments || []), attachment] };
            this.realtime.addMessages([updated]);
          }));
      }
      article.querySelector('.chat-message__body').style.whiteSpace = 'pre-wrap';
      this.messages.append(article);
    }
    if (!messages.length) this.messages.append(empty('Todavía no hay mensajes.'));
    this.messages.scrollTop = this.messages.scrollHeight;
  }

  async showFlows() {
    this.controls.replaceChildren(
      createBotWelcome(),
      text('Selecciona el motivo de tu consulta.')
    );
    const { flows } = await guestApi.getGuestFlows();
    if (!flows.length) this.controls.append(empty('No hay flujos disponibles.'));
    const actions = row();
    for (const flow of flows) {
      actions.append(this.makeAction(flow.name, async () => {
        const { state } = await guestApi.startGuestBot(this.conversation.id, flow.id);
        this.botState = state;
        if (!this.verified && state.node?.content) {
          this.transcript.push({ senderType: 'BOT', body: state.node.content });
          this.renderMessages(this.transcript);
        } else await this.loadMessages();
        await this.renderBotState();
      }, true));
    }
    this.controls.append(actions);
    if (flows.length) {
      const form = el('form', { className: 'support-actions' });
      const response = input('response', {
        required: '',
        maxlength: 1000,
        placeholder: 'Escribe el motivo de tu consulta...'
      });
      form.append(field('Consulta', response), submitButton('Enviar'));
      this.bind(form, async () => {
        const message = response.value.trim();
        if (!message) return;
        const flow = flows.find(item => item.name === 'Consulta de pedido') || flows[0];
        if (!this.botState) {
          const { state } = await guestApi.startGuestBot(this.conversation.id, flow.id);
          this.botState = state;
          if (!this.verified && state.node?.content) {
            this.transcript.push({ senderType: 'BOT', body: state.node.content });
            this.renderMessages(this.transcript);
          }
        }
        await this.respond({ text: message }, message);
      });
      this.controls.append(form);
    }
  }

  async respond(input, label) {
    const { state } = await guestApi.respondGuestBot(this.conversation.id, input);
    this.botState = state;
    if (this.verified) await this.loadMessages();
    else {
      this.transcript.push({ senderType: 'CUSTOMER', body: label });
      const message = state.message || state.node?.content;
      if (message) this.transcript.push({ senderType: 'BOT', body: message });
      this.renderMessages(this.transcript);
    }
    await this.renderBotState();
  }

  async renderBotState() {
    this.controls.replaceChildren();
    if (this.botState?.action === 'ESCALATED' && this.botState.ticketId) {
      const state = this.botState;
      this.conversation.ticketId = state.ticketId;
      this.conversation.attentionState = state.attentionState || 'WAITING_AGENT';
      this.botState = null;
      if (this.verified) {
        await this.selectConversation(this.conversation.id);
        await this.loadPrivate();
      } else {
        await this.renderConversation();
      }
      if (state.message) showMessage(this.notice, state.message);
      return;
    }
    if (this.botState?.requiresEscalation) { await this.showEscalation(); return; }
    if (this.botState?.finished) {
      this.conversation.attentionState = 'FINISHED';
      this.chatState.textContent = 'Atención finalizada. Puedes iniciar una nueva conversación.';
      if (this.verified) await this.loadPrivate();
      this.controls.append(
        this.makeAction(
          'Iniciar otra consulta',
          () => this.createConversation()
        )
      );
      
      return;
    }
    const node = this.botState?.node;
    if (!node) { await this.showFlows(); return; }
    this.chatState.textContent = this.botState.offerAgent ? 'Puedes solicitar atención humana.' : states.BOT;
    const actions = row();
    if (node.type !== 'TEXT_INPUT') {
      for (const option of node.options || []) actions.append(this.makeAction(option.label, () => this.respond({ optionId: option.id }, option.label), true));
    }
    if (!(node.options || []).some(option => option.label.trim().toLowerCase() === 'hablar con un agente')) {
      actions.append(this.makeAction('Hablar con un agente', () => this.respond({ requestAgent: true }, 'Solicitar atención humana'), true));
    }
    const form = el('form', { className: 'support-actions' });
    const response = input('response', {
      required: '',
      maxlength: 1000,
      placeholder: this.botState.awaitingOrderSelection
        ? 'Escribe el código completo del pedido...'
        : 'Escribe una pregunta o respuesta...'
    });
    form.append(field('Respuesta', response), submitButton('Enviar'));
    this.bind(form, () => this.respond({ text: response.value.trim() }, response.value.trim()));
    this.controls.append(
      actions,
      this.botState.awaitingOrderSelection
        ? text('Escribe el código del pedido mostrado en el chat. También puedes volver al menú o solicitar un agente.')
        : createBotGuidance(node, this.botState.offerAgent),
      form
    );
    if (!this.verified) this.controls.append(text('Para consultar información privada, verifica tu correo en Identificación.'));
  }

  async showEscalation() {
    this.chatState.textContent = 'Completa los datos para solicitar atención humana.';
    const { categories } = await guestApi.getGuestCategories();
    const form = el('form', {});
    const category = select('categoryId', [{ value: '', label: 'Selecciona una categoría' }, ...categories.map(item => ({ value: item.id, label: item.name }))]);
    category.required = true;
    const defaultCategory = categories.find(item => item.name === 'Contacto con agente');
    if (defaultCategory) category.value = defaultCategory.id;
    const title = input('title', { required: '', minlength: 5, maxlength: 200 });
    const description = textarea('description', { required: '', minlength: 10, maxlength: 5000 });
    const order = select('orderId', [{ value: '', label: 'Selecciona un pedido' }]);
    if (this.verified) {
      const { orders } = await getOrders(true);
      for (const item of orders) order.append(el('option', { text: item.code, attrs: { value: item.id } }));
    }
    const orderField = field('Pedido asociado', order);
    const verifyNote = text('Verifica tu correo para consultar y seleccionar un pedido.');
    const submit = submitButton('Solicitar agente');
    function updateOrder(verified) {
      const needsOrder = Boolean(categories.find(item => item.id === category.value)?.requiresOrder);
      orderField.hidden = !needsOrder || !verified;
      order.required = needsOrder && verified;
      verifyNote.hidden = !needsOrder || verified;
      submit.disabled = needsOrder && !verified;
    }
    category.addEventListener('change', () => updateOrder(this.verified));
    updateOrder(this.verified);
    form.append(field('Categoría', category), verifyNote, orderField, field('Título', title), field('Descripción', description), submit);
    this.bind(form, async () => {
      const selected = categories.find(item => item.id === category.value);
      if (!selected) throw new Error('Selecciona una categoría.');
      if (selected.requiresOrder && (!this.verified || !order.value)) throw new Error('Verifica tu correo y selecciona un pedido.');
      const payload = { categoryId: selected.id, title: title.value.trim(), description: description.value.trim(), ...(selected.requiresOrder ? { orderId: order.value } : {}) };
      const result = await guestApi.escalateGuest(this.conversation.id, payload);
      this.conversation.ticketId = result.ticket.id;
      this.conversation.attentionState = result.ticket.conversation?.attentionState || 'WAITING_AGENT';
      this.botState = null;
      showMessage(this.notice, `Ticket ${result.ticket.code} registrado.${result.duplicates?.hasDuplicates ? ` ${result.duplicates.warning}` : ''}`);
      if (this.verified) {
        await this.selectConversation(this.conversation.id);
        await this.loadPrivate();
      } else await this.renderConversation();
    });
    this.controls.replaceChildren(form);
  }

  async renderConversation() {
    this.controls.replaceChildren();
    if (!this.conversation) return;
    const state = this.conversation.attentionState;
    this.chatState.textContent = states[state] || state;
    this.chatTitle.textContent = state === 'BOT' ? 'Asistente de soporte' : 'Atención al cliente';
    if (state === 'BOT') {
      try { ({ state: this.botState } = await guestApi.getGuestBotState(this.conversation.id)); await this.renderBotState(); }
      catch (error) { if (error.status === 404) await this.showFlows(); else throw error; }
      return;
    }
    if (!this.verified) {
      this.controls.append(text('La solicitud fue registrada. Verifica tu correo para consultar su estado, recuperar el historial y continuar la atención.'));
      return;
    }
    if (state === 'HUMAN') {
      const form = el('form', { className: 'support-actions' });
      const message = input('body', { required: '', maxlength: 5000, placeholder: 'Escribe un mensaje…' });
      form.append(field('Mensaje', message), submitButton('Enviar'));
      this.bind(form, async () => {
        const body = message.value.trim();
        if (!body) return;
        if (this.pendingSend && this.pendingSend.body !== body) throw new Error('Reintenta el mensaje pendiente antes de enviar otro.');
        this.pendingSend ||= { body, clientMessageId: crypto.randomUUID() };
        try {
          const result = await guestApi.sendGuestMessage(this.conversation.id, body, this.pendingSend.clientMessageId);
          this.pendingSend = null;
          this.realtime.addMessages([result.message]);
          form.reset();
        } catch (error) {
          if (error.status >= 400 && error.status < 500) this.pendingSend = null;
          throw error;
        }
      });
      this.controls.append(form);
    } else if (state === 'WAITING_AGENT') this.controls.append(text('Un agente disponible atenderá tu solicitud. No es necesario abrir otro ticket.'));
    else if (state === 'FINISHED') this.controls.append(text('La conversación ha finalizado. Puedes consultar el historial.'));
    this.controls.append(this.makeAction('Actualizar mensajes y estado', async () => {
      await this.updateCurrent();
      await this.loadPrivate();
    }, true));
    if (this.conversation.ticketId) await this.renderTicket();
  }

  async renderTicket() {
    const { ticket } = await guestApi.getGuestTicket(this.conversation.ticketId);
    const historyList = el('ol', { className: 'history-list' });
    const historyDetails = el('details', {}, el('summary', { text: 'Historial del ticket' }), historyList);
    const card = el('div', {}, el('h3', { text: `${ticket.code} · ${ticket.title}` }),
      text(`${statuses[ticket.status]} · Prioridad ${priorities[ticket.priority]}`), text(ticket.description),
      ticket.resolutionText ? text(`Solución: ${ticket.resolutionText}`) : null,
      renderAttachments(ticket.attachments, true), historyDetails);
    this.ticket.replaceChildren(card);
    const { history } = await guestApi.getGuestTicketHistory(ticket.id);
    renderTicketHistory(historyList, history || []);
    const canReopen = ticket.status === 'RESOLVED' && ticket.resolvedAt && Date.now() - new Date(ticket.resolvedAt).getTime() <= REOPEN_WINDOW_MS;
    if (canReopen) {
      const form = el('form', {});
      const reason = textarea('reason', { minlength: 5, maxlength: 1000, required: '' });
      form.append(field('Motivo de reapertura', reason), submitButton('Reabrir ticket'));
      this.bind(form, async () => {
        await guestApi.reopenGuestTicket(ticket.id, reason.value.trim());
        await this.selectConversation(this.conversation.id);
        await this.loadPrivate();
        showMessage(this.notice, 'Ticket reabierto.');
      });
      card.append(form);
    }
  }

  async updateCurrent() {
    if (!this.verified || !this.conversation) return;
    const previous = this.conversation.attentionState;
    const { conversation } = await guestApi.getGuestConversation(this.conversation.id);
    this.conversation = conversation;
    await this.loadMessages();
    if (previous !== conversation.attentionState) {
      this.messageSignature = null;
      this.renderMessages([...this.realtime.messages.values()], true);
      await this.renderConversation();
      await this.loadPrivate();
    }
  }

  async refresh() {
    if (this.busy || this.refreshing || !this.verified || !this.conversation) return;
    if (this.messages.querySelector('input[type=file]') && [...this.messages.querySelectorAll('input[type=file]')].some(control => control.files?.length)) return;
    this.refreshing = true;
    this.refreshTask = this.updateCurrent();
    try { await this.refreshTask; }
    catch (error) {
      if (error.status === 401) this.clearSession();
      else if (error.status !== 0) showMessage(this.notice, error.message, true);
    } finally { this.refreshing = false; this.refreshTask = null; }
  }
}

const chat = new GuestChat();
await chat.init();
