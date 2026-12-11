// Lógica de cálculo pura (sin DOM): agrupación, estado del día, tiempo trabajado y saldo.
import { CONFIG } from './config.js';
import { dateKey, parseTs } from './utils.js';

const ORDER = { in: 0, break_start: 1, break_end: 2, out: 3 };
export const sortPunches = l => [...l].sort((a, b) => a.ts.localeCompare(b.ts) || ORDER[a.type] - ORDER[b.type]);

export function groupByDay(punches) {
  const m = new Map();
  for (const p of sortPunches(punches)) {
    const k = p.ts.slice(0, 10);
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(p);
  }
  return m;
}

/** Estado según el último fichaje del día: idle | working | break. */
export function dayStatus(list) {
  const last = list.at(-1);
  const status = !last || last.type === 'out' ? 'idle' : last.type === 'break_start' ? 'break' : 'working';
  return { status, breakUsed: list.some(p => p.type === 'break_start') };
}

/** Minutos trabajados (el descanso no cuenta). Si el día es hoy y sigue abierto, cuenta hasta ahora.
 *  Si no hay fichaje de descanso, se descuenta el descanso estándar (CONFIG.breakMinutes). */
export function workedMinutes(list, now = new Date()) {
  let work = 0, start = null;
  for (const p of list) {
    const t = parseTs(p.ts);
    if (p.type === 'in' || p.type === 'break_end') { if (start == null) start = t; }
    else if (start != null) { work += (t - start) / 6e4; start = null; }
  }
  if (start != null && dateKey(now) === list[0].ts.slice(0, 10) && now > start) work += (now - start) / 6e4;
  if (!list.some(p => p.type === 'break_start' && list.at(-1)?.type === 'out')) work = Math.max(0, work - CONFIG.breakMinutes);
  return work;
}

/** Descuento aplicado al saldo por descansos superiores al estándar. */
export function breakOverage(list = [], now = new Date()) {
  let total = 0, start = null;
  for (const p of list) {
    if (p.type === 'break_start') start = parseTs(p.ts);
    else if (p.type === 'break_end' && start != null) {
      total += (parseTs(p.ts) - start) / 6e4;
      start = null;
    }
  }
  if (start != null && now > start) total += (now - start) / 6e4;
  return Math.max(0, total - CONFIG.breakMinutes);
}

/** Hora estimada de salida desde la entrada, ajustada por el saldo mensual anterior a hoy. */
export function estimatedExit(list = [], monthlyBalance, now = new Date()) {
  if (list.length && dayStatus(list).status === 'idle') return null;
  const entry = list.find(p => p.type === 'in');
  const start = entry ? parseTs(entry.ts) : now;
  const appliedBalance = monthlyBalance - breakOverage(list, now);
  const breakMinutes = list.some(p => p.type === 'break_start') ? CONFIG.breakMinutes : 0;
  return new Date(start.getTime() + (CONFIG.workMinutes + breakMinutes - appliedBalance) * 6e4);
}

/** Resumen de un rango [from, to] (claves AAAA-MM-DD). Los días con fichajes esperan CONFIG.workMinutes; las vacaciones no cuentan. */
export function summarize(state, from, to, now = new Date()) {
  const days = groupByDay(state.punches), vac = new Set(state.vacations);
  const keys = [...new Set([...days.keys(), ...vac])].filter(k => k >= from && k <= to).sort();
  let worked = 0, expected = 0;
  const rows = keys.map(key => {
    const list = days.get(key) || [];
    if (vac.has(key)) return { key, list, vacation: true, worked: 0, expected: 0, balance: 0 };
    const w = workedMinutes(list, now), e = CONFIG.workMinutes;
    worked += w; expected += e;
    return { key, list, vacation: false, worked: w, expected: e, balance: w - e };
  });
  return { rows, worked, expected, balance: worked - expected };
}
