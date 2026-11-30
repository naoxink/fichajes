import { h, field, toast } from '../ui.js';
import { getState, toggleVacations } from '../store.js';
import { dateKey, parseDate, addDays, fmtDate } from '../utils.js';

export default function vacations(root) {
  const t = dateKey(new Date());
  const f = h('input', { type: 'date', value: t }), u = h('input', { type: 'date', value: t });
  const weekdays = h('input', { type: 'checkbox', checked: true });

  const keys = () => {
    const out = [];
    if (!f.value || !u.value || f.value > u.value) { toast('Rango no válido'); return out; }
    for (let d = parseDate(f.value), i = 0; dateKey(d) <= u.value && i < 400; d = addDays(d, 1), i++)
      if (!weekdays.checked || ![0, 6].includes(d.getDay())) out.push(dateKey(d));
    return out;
  };
  const days = getState().vacations;
  const fmt = k => fmtDate(k, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

  root.append(
    h('div', { class: 'card' }, h('h2', {}, 'Marcar días de vacaciones'),
      h('p', { class: 'muted' }, 'Los días marcados no cuentan como jornada laboral ni en el saldo.'),
      h('div', { class: 'row' }, field('Desde', f), field('Hasta', u)),
      h('label', { class: 'inline' }, weekdays, 'Solo días laborables (lunes a viernes)'),
      h('div', { class: 'row', style: 'margin-top:12px' },
        h('button', { class: 'btn primary', onclick: () => { const k = keys(); k.length && toggleVacations(k, true); } }, 'Marcar'),
        h('button', { class: 'btn', onclick: () => { const k = keys(); k.length && toggleVacations(k, false); } }, 'Quitar'))),
    h('div', { class: 'card' }, h('h2', {}, `Días marcados (${days.length})`),
      days.length ? h('div', { class: 'chips' }, days.map(k => h('button', { class: 'chip', title: 'Quitar', onclick: () => toggleVacations([k], false) }, fmt(k) + ' ×')))
        : h('p', { class: 'muted' }, 'No hay días marcados.')));
}
