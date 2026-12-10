import { mountSearch } from '../components/search-panel.js';
import { renderLayout } from '../components/layout.js';
import { requireSession } from '../utils/session.js';

const role = document.body.dataset.role;
const user = await requireSession([role]);
if (user) {
  renderLayout(user, 'Buscar soluciones');
  mountSearch(document.querySelector('#module-content'), document.querySelector('#page-notice'), role);
}
