import { login, register } from '../api/auth.api.js';
import { destinationFor } from '../utils/roles.js';
import { redirectIfLoggedIn } from '../utils/session.js';
import { showMessage, setBusy } from '../utils/dom.js';

const form = document.querySelector('#auth-form');
const mode = form?.dataset.mode;
redirectIfLoggedIn();

form?.addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = form.querySelector('button[type=submit]');
  const message = document.querySelector('#form-message');
  const data = new FormData(form);
  const email = String(data.get('email') || '').trim();
  const password = String(data.get('password') || '');
  const name = String(data.get('name') || '').trim();
  if (mode === 'register' && password.length < 12) {
    showMessage(message, 'La contraseña debe tener al menos 12 caracteres.', true);
    return;
  }
  setBusy(button, true);
  showMessage(message, '');
  try {
    if (mode === 'register') {
      await register(name, email, password);
      window.location.assign('/pages/auth/login.html?registered=1');
      return;
    }
    const { user } = await login(email, password);
    window.location.replace(destinationFor(user.role));
  } catch (error) {
    showMessage(message, error.message || 'No fue posible completar la operación.', true);
  } finally { setBusy(button, false); }
});

if (new URLSearchParams(window.location.search).has('registered')) {
  showMessage(document.querySelector('#form-message'), 'Cuenta creada correctamente. Ya puedes iniciar sesión.');
}
const toggle = document.querySelector('#toggle-password');
toggle?.addEventListener('change', () => {
  const password = document.querySelector('#password');
  password.type = toggle.checked ? 'text' : 'password';
});
