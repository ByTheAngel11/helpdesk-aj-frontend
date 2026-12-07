import { getCurrentUser, logout } from '../api/auth.api.js';
import { destinationFor } from './roles.js';

export async function requireSession(allowedRoles) {
  try {
    const { user } = await getCurrentUser();
    if (!user?.isActive) { throw new Error('Cuenta inactiva'); }
    if (!allowedRoles.includes(user.role)) {
      window.location.replace(destinationFor(user.role));
      return null;
    }
    return user;
  } catch {
    window.location.replace('/pages/auth/login.html');
    return null;
  }
}
export async function redirectIfLoggedIn() {
  try {
    const { user } = await getCurrentUser();
    if (user?.isActive) { window.location.replace(destinationFor(user.role)); }
  } catch { /* Pantalla pública. */ }
}
export async function endSession() {
  try { await logout(); }
  finally { window.location.replace('/pages/auth/login.html'); }
}
