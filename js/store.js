// Estado en memoria + caché local por usuario + sincronización con Supabase.
import { CONFIG } from './config.js';
import { sb } from './supabase.js';
import { toast } from './ui.js';

const THEME_KEY = 'fichajes:theme';
const uid = () => crypto.randomUUID();
const key = p => p.ts + '|' + p.type;
const norm = p => ({ ts: p.ts.length === 16 ? p.ts + ':00' : p.ts, type: p.type, note: p.note || '' });
const sig = s => [...s.punches.map(p => p.id + p.ts + p.type + p.note).sort(), '#', ...s.vacations].join();

const legacyTheme = () => { try { return JSON.parse(localStorage.getItem(CONFIG.storageKey)).theme; } catch { return ''; } };
let state = { punches: [], vacations: [], theme: localStorage.getItem(THEME_KEY) || legacyTheme() || '' };
if (state.theme) try { localStorage.setItem(THEME_KEY, state.theme); } catch { /* ignorar */ }

let userId = null;
const cacheKey = () => `${CONFIG.storageKey}:${userId}`;
const subs = new Set();

function commit() {
  if (userId) {
    try { localStorage.setItem(cacheKey(), JSON.stringify({ punches: state.punches, vacations: state.vacations })); } catch { /* sin espacio */ }
  }
  subs.forEach(f => f());
}

export const getState = () => state;
export const subscribe = f => (subs.add(f), () => subs.delete(f));

// --- Sincronización remota (cola en serie para respetar el orden de las operaciones)
let queue = Promise.resolve();
const ok = async q => { const { error } = await q; if (error) throw error; };
const remote = fn => {
  if (!userId) return;
  queue = queue.then(fn).catch(e => {
    toast('No se pudo guardar en el servidor: ' + (e.message || e));
    refresh().catch(() => {});
  });
};

async function fetchAll(table, cols, orderBy) {
  const out = [];
  for (let from = 0; ; from += 1000) {            // Supabase devuelve máx. 1000 filas por petición
    let q = sb.from(table).select(cols);
    for (const c of orderBy) q = q.order(c);
    const { data, error } = await q.range(from, from + 999);
    if (error) throw error;
    out.push(...data);
    if (data.length < 1000) return out;
  }
}

/** Sustituye el estado local por el del servidor (si ha cambiado). */
export async function refresh() {
  const [punches, vac] = await Promise.all([
    fetchAll('punches', 'id,ts,type,note', ['ts', 'id']),
    fetchAll('vacations', 'day', ['day']),
  ]);
  const next = { punches, vacations: vac.map(v => v.day) };
  if (sig(next) === sig(state)) return;
  state = { ...state, ...next };
  commit();
}
/** Espera a que terminen las escrituras pendientes y refresca. */
export const sync = () => queue.then(refresh).catch(() => {});

function offerLegacy() {
  if (state.punches.length || state.vacations.length) return;   // solo si la cuenta está vacía
  let d; try { d = JSON.parse(localStorage.getItem(CONFIG.storageKey)); } catch { return; }
  const n = d?.punches?.length || 0;
  if (!n && !d?.vacations?.length) return;
  if (!confirm(`Hay ${n} fichajes guardados en este navegador de antes de usar cuentas. ¿Subirlos a tu cuenta?`)) return;
  importData({ punches: d.punches || [], vacations: d.vacations || [] });
  localStorage.removeItem(CONFIG.storageKey);
}

export async function start(user) {
  userId = user.id;
  let c = {}; try { c = JSON.parse(localStorage.getItem(cacheKey())) || {}; } catch { /* sin caché */ }
  state = { ...state, punches: c.punches || [], vacations: c.vacations || [] };
  commit();
  try { await refresh(); } catch (e) { toast('No se pudieron cargar los datos: ' + e.message); return; }
  offerLegacy();
}
export function stop() {
  if (userId) localStorage.removeItem(cacheKey());
  userId = null; queue = Promise.resolve();
  state = { ...state, punches: [], vacations: [] };
  subs.forEach(f => f());
}

// --- Mutaciones: actualizan el estado local al instante y sincronizan en segundo plano
/** Fusiona (o reemplaza) fichajes y vacaciones. Ignora duplicados (misma fecha-hora y tipo). Devuelve nº de fichajes nuevos. */
export function importData({ punches = [], vacations = [] }, replace = false) {
  const base = replace ? { punches: [], vacations: [] } : state;
  const seen = new Set(base.punches.map(key));
  const add = [];
  for (const raw of punches) {
    const q = norm(raw);
    if (seen.has(key(q))) continue;
    seen.add(key(q)); add.push({ id: uid(), ...q });
  }
  state = { ...state, punches: [...base.punches, ...add], vacations: [...new Set([...base.vacations, ...vacations])].sort() };
  commit();
  remote(async () => {
    if (replace) {
      await ok(sb.from('punches').delete().eq('user_id', userId));
      await ok(sb.from('vacations').delete().eq('user_id', userId));
    }
    for (let i = 0; i < add.length; i += 500)
      await ok(sb.from('punches').upsert(add.slice(i, i + 500), { onConflict: 'user_id,ts,type', ignoreDuplicates: true }));
    if (vacations.length)
      await ok(sb.from('vacations').upsert(vacations.map(day => ({ day })), { onConflict: 'user_id,day', ignoreDuplicates: true }));
  });
  return add.length;
}
export const addPunches = list => importData({ punches: list });

export function updatePunch(id, patch) {
  const cur = state.punches.find(p => p.id === id);
  if (!cur) return;
  const next = norm({ ...cur, ...patch });
  state = { ...state, punches: state.punches.map(p => (p.id === id ? { ...p, ...next } : p)) };
  commit();
  remote(() => ok(sb.from('punches').update(next).eq('id', id)));
}
export function deletePunch(id) {
  state = { ...state, punches: state.punches.filter(p => p.id !== id) };
  commit();
  remote(() => ok(sb.from('punches').delete().eq('id', id)));
}
export function toggleVacations(keys, on) {
  const s = new Set(state.vacations);
  keys.forEach(k => (on ? s.add(k) : s.delete(k)));
  state = { ...state, vacations: [...s].sort() };
  commit();
  remote(async () => {
    for (let i = 0; i < keys.length; i += 100) {
      const part = keys.slice(i, i + 100);
      await ok(on
        ? sb.from('vacations').upsert(part.map(day => ({ day })), { onConflict: 'user_id,day', ignoreDuplicates: true })
        : sb.from('vacations').delete().in('day', part));
    }
  });
}
export function setTheme(theme) {
  state = { ...state, theme };
  try { localStorage.setItem(THEME_KEY, theme); } catch { /* ignorar */ }
  commit();
}