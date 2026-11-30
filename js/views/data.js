import { h, field, toast } from '../ui.js';
import { getState, importData } from '../store.js';
import { sortPunches } from '../calc.js';
import { toLine, parseLines, toBackup, parseBackup, download } from '../io.js';
import { dateKey } from '../utils.js';

const readFile = (file, cb) => { const r = new FileReader(); r.onload = () => cb(String(r.result)); r.readAsText(file); };
const fileInput = (accept, cb) => h('input', { type: 'file', accept, onchange: e => { const f = e.target.files[0]; if (f) readFile(f, cb); e.target.value = ''; } });

export default function data(root) {
  const from = h('input', { type: 'date' }), to = h('input', { type: 'date' });
  const paste = h('textarea', { rows: 6, placeholder: 'Último fichaje: 24-11-2026 07:03:00 ENTRADA -\nÚltimo fichaje: 24-11-2026 11:20:00 SALIDA - café' });
  const replace = h('input', { type: 'checkbox' });
  const selected = () => sortPunches(getState().punches).filter(p => (!from.value || p.ts.slice(0, 10) >= from.value) && (!to.value || p.ts.slice(0, 10) <= to.value));
  const lines = () => selected().map(toLine).join('\n');

  const importLines = text => {
    const { punches, errors } = parseLines(text);
    const n = importData({ punches });
    toast(`${n} fichajes importados` + (errors.length ? `, ${errors.length} líneas ignoradas` : ''));
  };
  const importBackup = text => {
    try {
      if (replace.checked && !confirm('Se reemplazarán todos los datos actuales. ¿Continuar?')) return;
      toast(`${importData(parseBackup(text), replace.checked)} fichajes importados`);
    } catch (e) { toast('Archivo no válido: ' + e.message); }
  };

  root.append(
    h('div', { class: 'card' }, h('h2', {}, 'Copia de seguridad (JSON)'),
      h('p', { class: 'muted' }, 'Incluye fichajes y vacaciones. Importar fusiona con lo existente sin duplicar.'),
      h('div', { class: 'row' },
        h('button', { class: 'btn primary', onclick: () => download(`fichajes-${dateKey(new Date())}.json`, toBackup(getState()), 'application/json') }, 'Exportar'),
        field('Importar archivo', fileInput('.json,application/json', importBackup))),
      h('label', { class: 'inline' }, replace, 'Reemplazar todos los datos al importar')),
    h('div', { class: 'card' }, h('h2', {}, 'Formato compatible (texto)'),
      h('p', { class: 'muted' }, 'Una línea por fichaje. Deja las fechas vacías para exportar todo.'),
      h('div', { class: 'row' }, field('Desde', from), field('Hasta', to),
        h('button', { class: 'btn primary', onclick: () => { const t = lines(); t ? download(`fichajes-${dateKey(new Date())}.txt`, t + '\n') : toast('No hay fichajes'); } }, 'Exportar .txt'),
        h('button', { class: 'btn', onclick: () => { const t = lines(); t ? navigator.clipboard.writeText(t).then(() => toast('Copiado')) : toast('No hay fichajes'); } }, 'Copiar')),
      h('div', { class: 'row', style: 'margin-top:10px' }, field('Importar archivo .txt', fileInput('.txt,text/plain', importLines))),
      field('O pega aquí uno o varios fichajes', paste),
      h('button', { class: 'btn primary', onclick: () => paste.value.trim() ? (importLines(paste.value), paste.value = '') : toast('Pega alguna línea') }, 'Importar texto')));
}
