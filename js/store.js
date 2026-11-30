// Estado único de la app + persistencia en localStorage + suscripciones.
import { CONFIG } from './config.js';

const uid = () => crypto.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2);
const empty = () => ({ punches: [], vacations: [], theme: '' });
const key = p => p.ts + '|' + p.type;
const norm = p => ({ ts: p.ts.length === 16 ? p.ts + ':00' : p.ts, type: p.type, note: p.note || '' });

function load() {
  try { return { ...empty(), ...JSON.parse(localStorage.getItem(CONFIG.storageKey)) }; }
  catch { return empty(); }
}

let state = load();
const subs = new Set();

function commit() {
  try { localStorage.setItem(CONFIG.storageKey, JSON.stringify(state)); } catch { /* sin espacio o modo privado */ }
  subs.forEach(f => f());
}

export const getState = () => state;
export const subscribe = f => (subs.add(f), () => subs.delete(f));

/** Fusiona (o reemplaza) fichajes y vacaciones. Ignora duplicados (misma fecha-hora y tipo). Devuelve nº de fichajes nuevos. */
export function importData({ punches = [], vacations = [] }, replace = false) {
  const base = replace ? empty() : state;
  const seen = new Set(base.punches.map(key));
  const add = [];
  for (const raw of punches) {
    const q = norm(raw);
    if (seen.has(key(q))) continue;
    seen.add(key(q)); add.push({ id: uid(), ...q });
  }
  state = { ...state, punches: [...base.punches, ...add], vacations: [...new Set([...base.vacations, ...vacations])].sort() };
  commit();
  return add.length;
}
export const addPunches = list => importData({ punches: list });

export function updatePunch(id, patch) {
  state = { ...state, punches: state.punches.map(p => (p.id === id ? { ...p, ...norm({ ...p, ...patch }) } : p)) };
  commit();
}
export function deletePunch(id) {
  state = { ...state, punches: state.punches.filter(p => p.id !== id) };
  commit();
}
export function toggleVacations(keys, on) {
  const s = new Set(state.vacations);
  keys.forEach(k => (on ? s.add(k) : s.delete(k)));
  state = { ...state, vacations: [...s].sort() };
  commit();
}
export function setTheme(theme) { state = { ...state, theme }; commit(); }
