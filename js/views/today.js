import { h, toast } from '../ui.js';
import { parseLines } from '../io.js';
import { getState, addPunches } from '../store.js';
import { CONFIG, TYPES } from '../config.js';
import { breakOverage, dayStatus, estimatedExit, summarize } from '../calc.js';
import { dateKey, tsOf, addDays, startOfWeek, monthRange, fmtDur, fmtDate, balanceClass } from '../utils.js';

const STATUS = { idle: 'Sin fichar', working: 'Trabajando', break: 'En descanso' };

export default function today(root) {
  const s = getState(), key = dateKey(new Date());
  const list = summarize(s, key, key).rows[0]?.list || [];
  const { status, breakUsed } = dayStatus(list);
  const note = h('input', { type: 'text', placeholder: 'Nota (opcional), p. ej. café' });

  const punch = kind => {
    const now = new Date(), n = note.value.trim();
    if (kind === 'rest_out') {
      const end = new Date(now.getTime() + CONFIG.breakMinutes * 6e4);
      addPunches([{ ts: tsOf(now), type: 'break_start' }, { ts: tsOf(end), type: 'break_end' }, { ts: tsOf(end), type: 'out', note: n }]);
    } else addPunches([{ ts: tsOf(now), type: kind, note: n }]);
  };
  const btn = (label, kind, ok, primary) => h('button', { class: 'btn big' + (primary ? ' primary' : ''), disabled: !ok, onclick: () => punch(kind) }, label);
  const working = status === 'working';

  const doImport = () => {
    const text = quick.value.trim();
    if (!text) return;
    const { punches, errors } = parseLines(text);
    if (!punches.length) return toast('Formato no reconocido');
    const n = addPunches(punches);
    quick.value = '';
    toast(n ? `${n} fichaje${n > 1 ? 's' : ''} importado${n > 1 ? 's' : ''}` + (errors.length ? `, ${errors.length} línea(s) ignorada(s)` : '') : 'Ya estaba registrado');
  };
  const quick = h('textarea', { rows: 2, placeholder: 'Último fichaje: 30-11-2026 06:57:59 ENTRADA', 'aria-label': 'Importar fichaje', onpaste: () => setTimeout(doImport, 0) });

  const live = h('div');
  const draw = () => {
    const now = new Date(), st = getState();
    const sum = (f, t) => summarize(st, f, t, now);
    const wk = startOfWeek(now), [m1, m2] = monthRange(now.getFullYear(), now.getMonth());
    const stat = (label, r) => h('div', { class: 'stat' }, h('small', {}, label), h('b', { class: balanceClass(r.balance) }, fmtDur(r.balance, true)), h('span', {}, 'Trabajado ' + fmtDur(r.worked)));
    const day = sum(key, key), dayRow = day.rows[0];
    const month = sum(m1, m2);
    const priorBalance = month.balance - (day.balance || 0);
    const appliedBalance = priorBalance - breakOverage(dayRow?.list || [], now);
    const exit = dayRow?.vacation ? null : estimatedExit(dayRow?.list || [], priorBalance, now);
    exitClock.textContent = dayRow?.vacation ? 'No aplica' : exit ? exit.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }) : 'Jornada finalizada';
    exitDetail.textContent = dayRow?.vacation ? '' : `Saldo aplicado: ${fmtDur(appliedBalance, true)}`;
    live.replaceChildren(
      h('div', { class: 'card' }, h('h2', {}, 'Saldo'), h('div', { class: 'grid' },
        stat('Hoy', day), stat('Esta semana', sum(dateKey(wk), dateKey(addDays(wk, 6)))), stat('Este mes', month))),
      h('div', { class: 'card' }, h('h2', {}, 'Fichajes de hoy'),
        list.length ? h('ul', { class: 'list' }, list.map(p => h('li', { class: 'punch' },
          h('span', { class: 'time' }, p.ts.slice(11, 19)), h('span', { class: 'tag' }, TYPES[p.type].label), h('span', { class: 'note' }, p.note))))
          : h('p', { class: 'muted' }, 'Todavía no has fichado hoy.')),
    );
    clock.textContent = now.toLocaleTimeString('es-ES');
  };

  const clock = h('div', { class: 'clock' });
  const exitClock = h('div', { class: 'exit-clock' });
  const exitDetail = h('div', { class: 'exit-detail' });
  root.append(
    h('div', { class: 'card' },
      h('div', { class: 'muted' }, fmtDate(key)), clock,
      h('div', { class: 'exit-row' }, h('span', {}, 'Salida estimada'), exitClock),
      exitDetail,
      h('span', { class: 'status' }, STATUS[status]),
      s.vacations.includes(key) ? h('p', { class: 'badge' }, 'Hoy está marcado como vacaciones: no cuenta como jornada.') : null,
      h('div', { class: 'grid', style: 'margin-top:14px' },
        btn('Entrada', 'in', status === 'idle', status === 'idle'),
        btn('Salida', 'out', working),
        btn('Inicio descanso', 'break_start', working && !breakUsed),
        btn('Fin descanso', 'break_end', status === 'break', status === 'break'),
        btn(`Descanso + salida`, 'rest_out', working && !breakUsed)),
      h('div', { class: 'field', style: 'margin:14px 0 0' }, note)),
    h('div', { class: 'card' }, h('h2', {}, 'Importar fichaje'),
      quick, h('div', { class: 'row end' }, h('button', { class: 'btn primary', onclick: doImport }, 'Importar'))),
    live);
  draw();
  const timer = setInterval(draw, 1000);
  return () => clearInterval(timer);
}