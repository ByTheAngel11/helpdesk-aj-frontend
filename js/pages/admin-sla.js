import { getPolicies, updatePolicy, getBusinessHours, saveBusinessHours, getSettings, updateTimezone, getCycles } from '../api/sla.api.js';
import { getTickets } from '../api/tickets.api.js';
import { renderLayout } from '../components/layout.js';
import { requireSession } from '../utils/session.js';
import { el } from '../utils/dom.js';
import { priorities } from '../utils/roles.js';
import { actionButton, bindForm, empty, field, input, row, run, section, select, submitButton, success, text } from '../components/support-ui.js';
import { renderCycles } from '../components/sla-cycles.js';

const user = await requireSession(['ADMIN']);
if (user) {
  renderLayout(user, 'SLA');
  const content = document.querySelector('#module-content');
  const status = document.querySelector('#page-notice');
  const policyList = el('div', { className: 'support-grid' });
  const schedule = el('div', {});
  const settings = el('div', {});
  const cyclesList = el('div', {});
  const ticketSelect = select('ticketId', [{ label: 'Todos los tickets', value: '' }]);
  const days = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

  function renderPolicies(policies) {
    policyList.replaceChildren();
    if (!policies.length) policyList.append(empty());
    for (const policy of policies) {
      const form = el('form', { className: 'support-item' });
      const first = input('firstResponseMinutes', { type: 'number', min: 1, max: 100000, step: 1, required: '' }, policy.firstResponseMinutes);
      const resolution = input('resolutionMinutes', { type: 'number', min: 1, max: 100000, step: 1, required: '' }, policy.resolutionMinutes);
      form.append(el('h3', { text: priorities[policy.priority] || policy.priority }), field('Primera respuesta (minutos laborales)', first),
        field('Resolución (minutos laborales)', resolution), submitButton('Guardar política'));
      policyList.append(form);
      bindForm(form, status, async () => {
        const { policy: updated } = await updatePolicy(policy.priority, { firstResponseMinutes: Number(first.value), resolutionMinutes: Number(resolution.value) });
        first.value = updated.firstResponseMinutes;
        resolution.value = updated.resolutionMinutes;
        success(status, 'Política SLA actualizada.');
      });
    }
  }

  function renderSchedule(hours) {
    const form = el('form', {});
    const table = el('table', { className: 'support-table' });
    table.append(el('thead', {}, el('tr', {}, ...['Día', 'Inicio', 'Fin', 'Activo'].map(label => el('th', { text: label, attrs: { scope: 'col' } })))));
    const body = el('tbody', {});
    const controls = days.map((day, index) => {
      const weekday = index + 1;
      const hour = hours.find(item => item.weekday === weekday);
      const start = input(`start-${weekday}`, { type: 'time', required: '', 'aria-label': `Inicio ${day}` }, hour?.startTime || '09:00');
      const end = input(`end-${weekday}`, { type: 'time', required: '', 'aria-label': `Fin ${day}` }, hour?.endTime || '18:00');
      const active = input(`active-${weekday}`, { type: 'checkbox', 'aria-label': `Horario activo ${day}` });
      active.checked = Boolean(hour?.isActive);
      body.append(el('tr', {}, el('th', { text: day, attrs: { scope: 'row' } }), el('td', {}, start), el('td', {}, end), el('td', {}, active)));
      return { weekday, start, end, active };
    });
    table.append(body);
    form.append(el('div', { className: 'support-table-wrap' }, table), submitButton('Guardar horarios'));
    schedule.replaceChildren(form);
    bindForm(form, status, async () => {
      const hours = controls.map(({ weekday, start, end, active }) => ({ weekday, startTime: start.value, endTime: end.value, isActive: active.checked }));
      if (hours.some(hour => hour.startTime >= hour.endTime)) throw new Error('La hora final debe ser posterior a la inicial.');
      if (!hours.some(hour => hour.isActive)) throw new Error('Activa al menos un horario.');
      await saveBusinessHours(hours);
      success(status, 'Horario laboral actualizado.');
    });
  }

  function renderSettings(value) {
    const form = el('form', {});
    const timezone = input('timezone', { required: '', maxlength: 80, placeholder: 'America/Mexico_City' }, value.timezone);
    form.append(field('Zona horaria IANA', timezone), submitButton('Guardar zona horaria'));
    settings.replaceChildren(form);
    bindForm(form, status, async () => {
      const { settings: updated } = await updateTimezone(timezone.value.trim());
      timezone.value = updated.timezone;
      success(status, 'Zona horaria actualizada.');
    });
  }

  async function loadCycles() {
    const { cycles } = await getCycles(ticketSelect.value || undefined);
    renderCycles(cyclesList, cycles);
  }

  ticketSelect.addEventListener('change', () => { void run(status, null, loadCycles); });
  content.replaceChildren(section('Políticas por prioridad', text('Los objetivos se expresan en minutos laborales.'), policyList),
    section('Horario laboral', schedule), section('Configuración general', settings),
    section('Ciclos y alertas SLA', row(field('Ticket', ticketSelect), actionButton('Actualizar', status, loadCycles, true)), cyclesList));
  await run(status, null, async () => {
    const [policies, hours, settingsData, tickets] = await Promise.all([getPolicies(), getBusinessHours(), getSettings(), getTickets()]);
    renderPolicies(policies.policies);
    renderSchedule(hours.hours);
    renderSettings(settingsData.settings);
    for (const ticket of tickets.tickets) ticketSelect.append(el('option', { text: `${ticket.code} · ${ticket.title}`, attrs: { value: ticket.id } }));
    await loadCycles();
  });
}
