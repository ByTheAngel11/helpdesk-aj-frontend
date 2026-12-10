import { el, formatDate } from '../utils/dom.js';
import { money, empty, text } from './support-ui.js';

export function renderOrder(order) {
  const items = el('ul', { className: 'support-list' });
  for (const item of order.items || []) {
    items.append(el('li', { text: `${item.quantity} × ${item.product.name} · ${money(item.unitPrice)}` }));
  }
  const total = (order.items || []).reduce((sum, item) => sum + Number(item.unitPrice) * item.quantity, 0);
  return el('article', { className: 'support-item' }, el('h3', { text: order.code }),
    text(`Estado: ${order.simulatedStatus} · ${formatDate(order.createdAt)}`), items,
    el('strong', { text: `Total simulado: ${money(total)}` }));
}

export function renderOrders(container, orders) {
  container.replaceChildren(...(orders.length ? orders.map(renderOrder) : [empty('No tienes pedidos asociados.')]));
}
