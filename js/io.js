// Importación / exportación: copia JSON completa y formato de texto compatible.
import { TYPES } from './config.js';

const TS_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/;
const BY_TXT = Object.fromEntries(Object.entries(TYPES).map(([k, v]) => [v.txt, k]));
const LINE_RE = /^\s*(?:[ÚUu]ltimo fichaje:\s*)?(\d{2})-(\d{2})-(\d{4})\s+(\d{2}:\d{2}:\d{2})\s+(ENTRADA|SALIDA|INICIO DESCANSO|FIN DESCANSO)\s*(?:-\s*(.*))?$/i;

// --- Formato texto: "Último fichaje: 24-11-2026 07:03:00 ENTRADA - nota"
export function toLine(p) {
  const [d, t] = p.ts.split('T'), [y, m, da] = d.split('-');
  return `Último fichaje: ${da}-${m}-${y} ${t} ${TYPES[p.type].txt} -${p.note ? ' ' + p.note : ''}`;
}
export function parseLines(text) {
  const punches = [], errors = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const m = LINE_RE.exec(line);
    if (!m) { errors.push(line); continue; }
    punches.push({ ts: `${m[3]}-${m[2]}-${m[1]}T${m[4]}`, type: BY_TXT[m[5].toUpperCase()], note: (m[6] || '').trim() });
  }
  return { punches, errors };
}

// --- Copia completa JSON
export const toBackup = s => JSON.stringify({
  app: 'fichajes', version: 1,
  punches: s.punches.map(({ ts, type, note }) => ({ ts, type, note })),
  vacations: s.vacations,
}, null, 2);

export function parseBackup(text) {
  const d = JSON.parse(text);
  if (!Array.isArray(d.punches)) throw new Error('Formato no válido');
  return {
    punches: d.punches.filter(p => TYPES[p.type] && TS_RE.test(p.ts)),
    vacations: (d.vacations || []).filter(k => /^\d{4}-\d{2}-\d{2}$/.test(k)),
  };
}

export function download(name, text, type = 'text/plain') {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([text], { type })), download: name });
  a.click(); URL.revokeObjectURL(a.href);
}
