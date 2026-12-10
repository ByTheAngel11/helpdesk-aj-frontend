import { getArticles, createArticle, updateArticle, setArticleStatus } from '../api/knowledge.api.js';
import { renderLayout } from '../components/layout.js';
import { requireSession } from '../utils/session.js';
import { el, formatDate } from '../utils/dom.js';
import { actionButton, bindForm, empty, field, input, row, run, section, submitButton, success, text, textarea } from '../components/support-ui.js';

const role = document.body.dataset.role;
const user = await requireSession([role]);
if (user) {
  renderLayout(user, 'Base de conocimientos');
  const status = document.querySelector('#page-notice');
  const content = document.querySelector('#module-content');
  const list = el('div', {});
  const editor = el('div', {});
  const filter = input('filter', { type: 'search', placeholder: 'Filtrar artículos' });
  let articles = [];
  let selectedId = null;

  function renderList() {
    const query = filter.value.trim().toLocaleLowerCase('es-MX');
    const matching = articles.filter(article => `${article.title} ${article.content}`.toLocaleLowerCase('es-MX').includes(query));
    list.replaceChildren();
    if (!matching.length) list.append(empty('No se encontraron artículos.'));
    for (const article of matching) {
      const card = el('article', { className: 'support-item' }, el('h3', { text: article.title }),
        text(article.content), text(`Actualizado: ${formatDate(article.updatedAt)}`));
      if (role === 'ADMIN') {
        card.append(text(article.isActive ? 'Activo' : 'Inactivo'), row(
          actionButton('Editar', status, () => renderEditor(article), true),
          actionButton(article.isActive ? 'Desactivar' : 'Activar', status, async () => {
            if (!window.confirm(`¿Cambiar el estado de «${article.title}»?`)) return;
            await setArticleStatus(article.id, !article.isActive);
            await load();
            success(status, 'Estado actualizado.');
          }, true)
        ));
      }
      list.append(card);
    }
  }

  function renderEditor(article = null) {
    selectedId = article?.id || null;
    const form = el('form', {});
    const title = input('title', { required: '', minlength: 3, maxlength: 200 }, article?.title);
    const body = textarea('content', { required: '', minlength: 20, maxlength: 20000, rows: 7 }, article?.content);
    form.append(field('Título', title), field('Contenido', body), row(submitButton('Guardar artículo'),
      actionButton('Nuevo / cancelar edición', status, () => renderEditor(), true)));
    editor.replaceChildren(section(article ? 'Editar artículo' : 'Nuevo artículo', form));
    bindForm(form, status, async () => {
      const payload = { title: title.value.trim(), content: body.value.trim() };
      if (selectedId) await updateArticle(selectedId, payload);
      else await createArticle(payload);
      renderEditor();
      await load();
      success(status, 'Artículo guardado.');
    });
  }

  async function load() {
    ({ articles } = await getArticles());
    renderList();
  }

  filter.addEventListener('input', renderList);
  content.replaceChildren(...(role === 'ADMIN' ? [editor] : []), section('Artículos', field('Filtrar', filter), list));
  if (role === 'ADMIN') renderEditor();
  await run(status, null, load);
}
