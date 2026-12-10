import { listFlows, getFlow, createFlow, createDraft, saveGraph, publishVersion, setFlowStatus } from '../api/bot-admin.api.js';
import { renderLayout } from '../components/layout.js';
import { requireSession } from '../utils/session.js';
import { el, formatDate } from '../utils/dom.js';
import { actionButton, bindForm, button, empty, field, input, row, run, section, select, submitButton, success, text, textarea } from '../components/support-ui.js';

const nodeTypes = [
  { value: 'MESSAGE', label: 'Mensaje' }, { value: 'CHOICE', label: 'Opciones' },
  { value: 'TEXT_INPUT', label: 'Entrada de texto' }, { value: 'END', label: 'Finalizar' }, { value: 'HANDOFF', label: 'Transferir a agente' }
];
const terminal = type => ['END', 'HANDOFF'].includes(type);

function toGraph(nodes) {
  return (nodes || []).map(node => ({ key: node.id, nodeType: node.nodeType, content: node.content, isStart: node.isStart,
    options: (node.options || []).map(option => ({ key: option.id, label: option.label, nextKey: option.nextNodeId, sortOrder: option.sortOrder })) }));
}

function newOption(nextKey = null) {
  return { key: crypto.randomUUID(), label: '', nextKey, sortOrder: 0 };
}

function newNode(isStart = false) {
  return { key: crypto.randomUUID(), nodeType: 'MESSAGE', content: '', isStart, options: [newOption()] };
}

const user = await requireSession(['ADMIN']);
if (user) {
  renderLayout(user, 'Flujos del bot');
  const content = document.querySelector('#module-content');
  const status = document.querySelector('#page-notice');
  const flowList = el('div', {});
  const detail = el('div', {});
  let flow = null;
  let version = null;
  let graph = [];
  let dirty = false;
  let saving = false;

  function canDiscard() { return !dirty || window.confirm('Hay cambios sin guardar. ¿Descartarlos?'); }
  function markDirty() { dirty = true; }

  async function loadFlows() {
    const { flows } = await listFlows();
    flowList.replaceChildren();
    if (!flows.length) flowList.append(empty());
    for (const item of flows) {
      flowList.append(el('article', { className: 'support-item' }, el('h3', { text: item.name }),
        text(`${item.isActive ? 'Activo' : 'Inactivo'} · ${item.versions.length} versiones`),
        actionButton('Abrir flujo', status, async () => { if (canDiscard()) await loadFlow(item.id); }, true)));
    }
  }

  async function loadFlow(id, versionId) {
    ({ flow } = await getFlow(id));
    version = flow.versions.find(item => item.id === versionId) || flow.versions[0] || null;
    graph = toGraph(version?.nodes);
    dirty = false;
    renderDetail();
  }

  function renderDetail() {
    detail.replaceChildren();
    if (!flow || !version) { detail.append(empty('Selecciona o crea un flujo.')); return; }
    const versions = select('version', flow.versions.map(item => ({ value: item.id, label: `Versión ${item.versionNumber} · ${item.publishedAt ? 'Publicada' : 'Borrador'}` })), version.id);
    versions.addEventListener('change', () => {
      if (!canDiscard()) { versions.value = version.id; return; }
      version = flow.versions.find(item => item.id === versions.value);
      graph = toGraph(version.nodes);
      dirty = false;
      renderDetail();
    });
    const activeButton = actionButton(flow.isActive ? 'Desactivar flujo' : 'Activar flujo', status, async () => {
      if (!canDiscard()) return;
      await setFlowStatus(flow.id, !flow.isActive);
      await loadFlows();
      await loadFlow(flow.id, version.id);
      success(status, 'Estado del flujo actualizado.');
    }, true);
    activeButton.disabled = !flow.publishedVersionId;
    const metadata = section(flow.name, field('Versión', versions),
      text(version.publishedAt ? `Publicada el ${formatDate(version.publishedAt)}. Las versiones publicadas no se editan.` : 'Borrador editable. Publica solo después de guardar y validar los nodos.'),
      row(activeButton, actionButton('Crear nueva versión', status, async () => {
        if (!canDiscard()) return;
        const { version: draft } = await createDraft(flow.id);
        await loadFlows();
        await loadFlow(flow.id, draft.id);
      }, true)));
    detail.append(metadata);
    const graphForm = el('form', {});
    const nodesContainer = el('div', {});
    const editable = !version.publishedAt;
    const localStatus = el('div', { className: 'notice', attrs: { role: 'status', hidden: '' } });

    function renderNodes() {
      nodesContainer.replaceChildren();
      if (!graph.length) nodesContainer.append(empty('Agrega los nodos del flujo.'));
      graph.forEach((node, index) => {
        const card = el('fieldset', { className: 'bot-node-editor' }, el('legend', { text: `Nodo ${index + 1}` }));
        const type = select(`type-${node.key}`, nodeTypes, node.nodeType);
        const body = textarea(`content-${node.key}`, { required: '', maxlength: 5000 }, node.content);
        const start = input('start', { type: 'radio', value: node.key }, node.key);
        start.checked = node.isStart;
        type.disabled = body.disabled = start.disabled = !editable;
        type.addEventListener('change', () => {
          node.nodeType = type.value;
          if (terminal(node.nodeType)) node.options = [];
          else if (node.nodeType === 'TEXT_INPUT') node.options = [node.options[0] || { ...newOption(), label: 'Respuesta' }];
          else if (!node.options.length) node.options = [newOption()];
          markDirty();
          renderNodes();
        });
        body.addEventListener('input', () => { node.content = body.value; markDirty(); });
        start.addEventListener('change', () => { graph.forEach(item => { item.isStart = item.key === node.key; }); markDirty(); });
        card.append(field('Tipo de nodo', type), field('Mensaje o pregunta', body), el('label', {}, start, ' Nodo inicial'));
        for (const [optionIndex, option] of node.options.entries()) {
          const label = input(`label-${option.key}`, { required: '', maxlength: 160 }, option.label);
          const destinations = [{ value: '', label: 'Selecciona destino' }, ...graph.map((target, targetIndex) => ({ value: target.key, label: `Nodo ${targetIndex + 1} · ${nodeTypes.find(item => item.value === target.nodeType)?.label || target.nodeType}` }))];
          const next = select(`destination-${option.key}`, destinations, option.nextKey || '');
          next.required = editable;
          label.disabled = next.disabled = !editable;
          label.addEventListener('input', () => { option.label = label.value; markDirty(); });
          next.addEventListener('change', () => { option.nextKey = next.value || null; markDirty(); });
          const optionCard = el('div', { className: 'bot-option-editor' }, el('h3', { text: `Opción ${optionIndex + 1}` }), field('Texto de respuesta', label), field('Destino', next));
          if (editable && node.nodeType !== 'TEXT_INPUT') optionCard.append(button('Quitar opción', () => {
            node.options = node.options.filter(item => item.key !== option.key);
            markDirty(); renderNodes();
          }, true));
          card.append(optionCard);
        }
        if (editable) {
          const controls = row();
          if (!terminal(node.nodeType) && node.nodeType !== 'TEXT_INPUT' && node.options.length < 100) controls.append(button('Agregar opción', () => { node.options.push(newOption()); markDirty(); renderNodes(); }, true));
          controls.append(button('Eliminar nodo', () => {
            if (!window.confirm('¿Eliminar este nodo y dejar sin destino sus referencias?')) return;
            graph = graph.filter(item => item.key !== node.key);
            for (const item of graph) for (const option of item.options) if (option.nextKey === node.key) option.nextKey = null;
            if (graph.length && !graph.some(item => item.isStart)) graph[0].isStart = true;
            markDirty(); renderNodes();
          }, true));
          card.append(controls);
        }
        nodesContainer.append(card);
      });
    }

    async function persistGraph() {
      if (saving) return;
      if (!graphForm.reportValidity()) throw new Error('Completa los mensajes y destinos del flujo.');
      saving = true;
      try {
        const payload = graph.map(node => ({ ...node, content: node.content.trim(), options: node.options.map((option, index) => ({ ...option, label: option.label.trim(), sortOrder: index })) }));
        await saveGraph(version.id, payload);
        dirty = false;
      } finally { saving = false; }
    }

    graphForm.append(nodesContainer);
    if (editable) {
      graphForm.append(row(button('Agregar nodo', () => {
        if (graph.length >= 100) return;
        graph.push(newNode(graph.length === 0)); markDirty(); renderNodes();
      }, true), submitButton('Guardar borrador'), actionButton('Publicar versión', localStatus, async () => {
        if (!window.confirm('¿Publicar esta versión para nuevas conversaciones?')) return;
        if (dirty) await persistGraph();
        await publishVersion(version.id);
        await loadFlows();
        await loadFlow(flow.id, version.id);
        success(status, 'Versión publicada.');
      })), localStatus);
      bindForm(graphForm, localStatus, async () => { await persistGraph(); success(localStatus, 'Borrador guardado.'); });
    }
    renderNodes();
    detail.append(section('Nodos y transiciones', graphForm));
  }

  const createForm = el('form', {});
  const name = input('name', { minlength: 3, maxlength: 120, required: '' });
  createForm.append(field('Nombre del flujo', name), submitButton('Crear flujo'));
  bindForm(createForm, status, async () => {
    if (!canDiscard()) return;
    const result = await createFlow(name.value.trim());
    createForm.reset();
    await loadFlows();
    await loadFlow(result.flow.id);
    success(status, 'Flujo creado.');
  });
  content.replaceChildren(section('Crear flujo', createForm), section('Flujos disponibles', flowList), detail);
  await run(status, null, loadFlows);
  window.addEventListener('beforeunload', event => { if (dirty) { event.preventDefault(); event.returnValue = ''; } });
}
