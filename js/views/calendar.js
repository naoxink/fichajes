import { h } from '../ui.js';
import { getState } from '../store.js';
import { TYPES } from '../config.js';
import { summarize } from '../calc.js';
import { dateKey, monthRange, fmtDur, fmtDate, balanceClass } from '../utils.js';

// El mes y el día seleccionados se conservan al cambiar de pestaña.
let ym, sel;

const short = (min, sign = false) => {
  const a = Math.round(Math.abs(min));
  return (min < 0 && a ? '−' : sign && a ? '+' : '') + `${Math.floor(a / 60)}:${String(a % 60).padStart(2, '0')}`;
};

export default function calendar(root) {
  const now = new Date(), today = dateKey(now);
  if (!ym) ym = [now.getFullYear(), now.getMonth()];
  const [y, m] = ym;
  const redraw = () => { root.replaceChildren(); calendar(root); };
  const go = n => { const d = new Date(y, m + n, 1); ym = [d.getFullYear(), d.getMonth()]; sel = null; redraw(); };
  const goToday = () => { ym = [now.getFullYear(), now.getMonth()]; sel = today; redraw(); };

  const [from, to] = monthRange(y, m);
  const sum = summarize(getState(), from, to, now);
  const byKey = new Map(sum.rows.map(r => [r.key, r]));
  const vacDays = sum.rows.filter(r => r.vacation).length;
  const offset = (new Date(y, m, 1).getDay() + 6) % 7;     // semana desde el lunes
  const total = new Date(y, m + 1, 0).getDate();
  const title = new Date(y, m, 1).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });

  const cell = i => {
    const d = new Date(y, m, i), key = dateKey(d), r = byKey.get(key), wd = d.getDay();
    const cls = ['day', key === today && 'today', key === sel && 'sel', r?.vacation && 'vac', (wd === 0 || wd === 6) && 'wknd'].filter(Boolean).join(' ');
    return h('button', { class: cls, 'aria-label': fmtDate(key), onclick: () => { sel = sel === key ? null : key; redraw(); } },
      h('span', { class: 'n' }, i),
      r?.vacation ? h('span', { class: 'v' }, 'Vac.')
        : r ? [h('span', { class: 'w' }, short(r.worked)), h('span', { class: 'b ' + balanceClass(r.balance) }, short(r.balance, true))] : null);
  };

  const detail = () => {
    const r = byKey.get(sel);
    return h('div', { class: 'card' },
      h('div', { class: 'day-head' }, h('b', {}, fmtDate(sel, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })),
        r?.vacation ? h('span', { class: 'badge' }, 'Vacaciones')
          : r ? h('span', {}, 'Trabajado ' + fmtDur(r.worked) + ' · ', h('b', { class: balanceClass(r.balance) }, fmtDur(r.balance, true))) : null),
      r?.list.length
        ? h('ul', { class: 'list' }, r.list.map(p => h('li', { class: 'punch' },
          h('span', { class: 'time' }, p.ts.slice(11, 19)), h('span', { class: 'tag' }, TYPES[p.type].label), h('span', { class: 'note' }, p.note))))
        : h('p', { class: 'muted' }, r?.vacation ? 'Día de vacaciones.' : 'Sin fichajes este día.'));
  };

  root.append(
    h('div', { class: 'card' },
      h('div', { class: 'row between' },
        h('button', { class: 'btn sm', 'aria-label': 'Mes anterior', onclick: () => go(-1) }, '‹'),
        h('h2', { style: 'margin:0;text-transform:capitalize' }, title),
        h('button', { class: 'btn sm', 'aria-label': 'Mes siguiente', onclick: () => go(1) }, '›')),
      h('div', { class: 'row between', style: 'margin:10px 0' },
        h('div', {}, h('b', {}, 'Trabajado ' + fmtDur(sum.worked)), h('span', { class: 'muted' }, ' · Saldo '), h('b', { class: balanceClass(sum.balance) }, fmtDur(sum.balance, true)),
          vacDays ? h('span', { class: 'badge' }, ` · ${vacDays} día${vacDays > 1 ? 's' : ''} de vacaciones`) : null),
        h('button', { class: 'btn sm', onclick: goToday }, 'Hoy')),
      h('div', { class: 'cal' },
        ...['L', 'M', 'X', 'J', 'V', 'S', 'D'].map(d => h('div', { class: 'dow' }, d)),
        ...Array.from({ length: offset }, () => h('div')),
        ...Array.from({ length: total }, (_, i) => cell(i + 1)))),
    sel ? detail() : null);
}