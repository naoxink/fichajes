import { h, field, toast } from '../ui.js';
import { getState, addPunches, updatePunch, deletePunch } from '../store.js';
import { TYPES } from '../config.js';
import { summarize } from '../calc.js';
import { toLine } from '../io.js';
import { dateKey, tsOf, parseDate, addDays, startOfWeek, monthRange, fmtDur, fmtDate, balanceClass } from '../utils.js';

// El rango seleccionado se conserva al cambiar de pestaña.
let from, to;

export default function history(root) {
  if (!from) { const n = new Date(); [from, to] = monthRange(n.getFullYear(), n.getMonth()); }
  const redraw = () => { root.replaceChildren(); history(root); };
  const set = (f, t) => { from = f; to = t; redraw(); };
  const shift = n => { const d = parseDate(from); set(...monthRange(d.getFullYear(), d.getMonth() + n)); };
  const sum = summarize(getState(), from, to);

  const dateInput = (value, onChange) => h('input', { type: 'date', value, onchange: e => e.target.value && onChange(e.target.value) });
  const now = new Date(), wk = startOfWeek(now);
  const act = (txt, title, fn) => h('button', { class: 'btn sm', title, 'aria-label': title, onclick: fn }, txt);

  const punchRow = p => h('li', { class: 'punch' },
    h('span', { class: 'time' }, p.ts.slice(11, 19)), h('span', { class: 'tag' }, TYPES[p.type].label), h('span', { class: 'note' }, p.note),
    h('span', { class: 'acts' },
      act('⧉', 'Copiar en formato compatible', () => navigator.clipboard.writeText(toLine(p)).then(() => toast('Copiado'))),
      act('✎', 'Editar', () => editor(p)),
      act('🗑', 'Eliminar', () => confirm('¿Eliminar este fichaje?') && deletePunch(p.id))));

  root.append(
    h('div', { class: 'card' },
      h('div', { class: 'row' },
        field('Desde', dateInput(from, v => set(v, to < v ? v : to))), field('Hasta', dateInput(to, v => set(from > v ? v : from, v)))),
      h('div', { class: 'row' },
        act('‹ Mes anterior', 'Mes anterior', () => shift(-1)),
        act('Este mes', 'Este mes', () => set(...monthRange(now.getFullYear(), now.getMonth()))),
        act('Mes siguiente ›', 'Mes siguiente', () => shift(1)),
        act('Esta semana', 'Esta semana', () => set(dateKey(wk), dateKey(addDays(wk, 6))))),
      h('div', { class: 'row between', style: 'margin-top:14px' },
        h('div', {}, h('b', {}, 'Trabajado ' + fmtDur(sum.worked)), h('span', { class: 'muted' }, ' · Saldo '), h('b', { class: balanceClass(sum.balance) }, fmtDur(sum.balance, true))),
        h('button', { class: 'btn primary', onclick: () => editor(null) }, '+ Añadir fichaje'))),
    ...(sum.rows.length ? [...sum.rows].reverse().map(r => h('div', { class: 'card' },
      h('div', { class: 'day-head' }, h('b', {}, fmtDate(r.key, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })),
        r.vacation ? h('span', { class: 'badge' }, 'Vacaciones')
          : h('span', {}, 'Trabajado ' + fmtDur(r.worked) + ' · ', h('b', { class: balanceClass(r.balance) }, fmtDur(r.balance, true)))),
      r.list.length ? h('ul', { class: 'list' }, r.list.map(punchRow)) : null))
      : [h('p', { class: 'muted' }, 'No hay fichajes en este rango.')]));

  function editor(p) {
    const today = dateKey(new Date());
    const def = today >= from && today <= to ? tsOf(new Date()) : from + 'T08:00:00';
    const ts = h('input', { type: 'datetime-local', step: 1, value: p?.ts || def, required: true });
    const type = h('select', {}, ...Object.entries(TYPES).map(([k, v]) => h('option', { value: k, selected: (p?.type || 'in') === k }, v.label)));
    const note = h('input', { type: 'text', value: p?.note || '', placeholder: 'Opcional' });
    const dlg = h('dialog', { class: 'dlg' });
    const close = () => { dlg.close(); dlg.remove(); };
    const save = () => {
      if (!ts.value) return toast('Indica fecha y hora');
      const v = { ts: ts.value, type: type.value, note: note.value.trim() };
      close(); p ? updatePunch(p.id, v) : addPunches([v]);
    };
    dlg.append(h('h3', {}, p ? 'Editar fichaje' : 'Nuevo fichaje'), field('Fecha y hora', ts), field('Tipo', type), field('Nota', note),
      h('div', { class: 'row end' }, h('button', { class: 'btn', onclick: close }, 'Cancelar'), h('button', { class: 'btn primary', onclick: save }, 'Guardar')));
    document.body.append(dlg); dlg.showModal();
  }
}
