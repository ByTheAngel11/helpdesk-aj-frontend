export function el(tag, { className, text, attrs = {} } = {}, ...children) {
  const node = document.createElement(tag);
  if (className) { node.className = className; }
  if (text !== undefined) { node.textContent = String(text); }
  Object.entries(attrs).forEach(([name, value]) => node.setAttribute(name, String(value)));
  for (const child of children) { if (child) { node.append(child); } }
  return node;
}
export function showMessage(target, message, error = false) {
  target.textContent = message;
  target.className = `notice ${error ? 'notice--error' : 'notice--success'}`;
  target.hidden = !message;
}
export function setBusy(button, busy, label = 'Procesando…') {
  if (busy) { button.dataset.label = button.textContent; button.textContent = label; }
  else { button.textContent = button.dataset.label || button.textContent; }
  button.disabled = busy;
}
export function formatDate(value) {
  if (!value) { return '—'; }
  return new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
}
