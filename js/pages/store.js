import { getProducts, getOrders, getOrder } from '../api/orders.api.js';
import { getCurrentUser } from '../api/auth.api.js';
import { getGuestSession } from '../api/guest.api.js';
import { el } from '../utils/dom.js';
import { bindForm, empty, field, input, money, run, submitButton, text } from '../components/support-ui.js';
import { renderOrders, renderOrder } from '../components/order-list.js';

const status = document.querySelector('#page-notice');
const products = document.querySelector('#products');
const orders = document.querySelector('#orders');
const access = document.querySelector('#order-access');

await run(status, null, async () => {
  const response = await getProducts();
  products.replaceChildren(...(response.products.length ? response.products.map(product => el('article', { className: 'support-item' },
    el('h3', { text: product.name }), text(product.description || 'Producto de demostración'), el('strong', { text: money(product.displayPrice) }))) : [empty()]));
});

await run(status, null, async () => {
  let user;
  try { ({ user } = await getCurrentUser()); }
  catch (error) { if (error.status !== 401) throw error; }
  let guest = false;
  if (!user) {
    try { guest = Boolean((await getGuestSession()).session.verifiedAt); }
    catch (error) { if (error.status !== 401) throw error; }
  }
  if (user?.role !== 'CUSTOMER' && !guest) {
    access.append(text('Inicia sesión como cliente o verifica tu correo como invitado para consultar tus pedidos.'),
      el('a', { className: 'button button--small', text: 'Verificar correo', attrs: { href: '/pages/invitado/chat.html' } }));
    return;
  }
  const form = el('form', { className: 'support-actions' });
  const code = input('code', { required: '', minlength: 3, maxlength: 24, placeholder: 'Código del pedido' });
  form.append(field('Buscar por código', code), submitButton('Consultar'));
  access.append(form);
  bindForm(form, status, async () => {
    const { order } = await getOrder(code.value.trim(), guest);
    orders.replaceChildren(renderOrder(order));
  });
  renderOrders(orders, (await getOrders(guest)).orders);
});
