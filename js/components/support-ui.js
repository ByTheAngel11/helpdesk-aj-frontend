import { el, showMessage, setBusy } from '../utils/dom.js';

export const button = (text, action, secondary = false) => {
  const node = el('button', { className: `button button--small${secondary ? ' button--ghost' : ''}`, text, attrs: { type: 'button' } });
  if (action) node.addEventListener('click', action);
  return node;
};
export const submitButton = text => el('button', { className: 'button button--small', text, attrs: { type: 'submit' } });
export const input = (name, attrs = {}, value = '') => {
  const node = el('input', { attrs: { name, ...attrs } });
  node.value = value ?? '';
  return node;
};
export const textarea = (name, attrs = {}, value = '') => {
  const node = el('textarea', { attrs: { name, rows: 4, ...attrs } });
  node.value = value ?? '';
  return node;
};
export function select(name, options, value = '') {
  const node = el('select', { attrs: { name } });
  for (const option of options) node.append(el('option', { text: option.label, attrs: { value: option.value } }));
  node.value = value;
  return node;
}
export const field = (label, node) => el('label', { className: 'field support-field' }, el('span', { text: label }), node);
export const section = (title, ...children) => el('section', { className: 'card support-section' }, el('h2', { text: title }), ...children);
export const row = (...children) => el('div', { className: 'support-actions' }, ...children);
export const text = value => el('p', { className: 'support-text', text: value });
export const empty = (message = 'No hay registros disponibles.') => el('p', { className: 'empty-state', text: message });
export const notice = () => el('div', { className: 'notice', attrs: { role: 'status', hidden: '' } });

export async function run(status, control, action) {
  if (control?.disabled) return;
  if (control) setBusy(control, true);
  status.hidden = true;
  try { return await action(); }
  catch (error) { showMessage(status, error.message || 'No se pudo completar la operación.', true); }
  finally { if (control) setBusy(control, false); }
}

export function bindForm(form, status, action) {
  form.addEventListener('submit', event => {
    event.preventDefault();
    const control = event.submitter || form.querySelector('[type=submit]');
    void run(status, control, () => action(form));
  });
}

export function actionButton(label, status, action, secondary = false) {
  const control = button(label, () => { void run(status, control, action); }, secondary);
  return control;
}

export function success(status, message) { showMessage(status, message); }

export function money(value) {
  const amount = Number(value);
  return Number.isFinite(amount)
    ? new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(amount)
    : '—';
}
