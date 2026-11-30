// Fechas siempre en hora local, como texto: fecha "AAAA-MM-DD", fichaje "AAAA-MM-DDTHH:mm:ss".
const p = n => String(n).padStart(2, '0');
export const dateKey = d => `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
export const tsOf = d => `${dateKey(d)}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
export const parseDate = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
export const parseTs = ts => {
  const [d, t] = ts.split('T'); const [y, m, da] = d.split('-').map(Number); const [h, mi, s] = t.split(':').map(Number);
  return new Date(y, m - 1, da, h, mi, s || 0);
};
export const addDays = (d, n) => { const r = new Date(d); r.setDate(r.getDate() + n); return r; };
export const startOfWeek = d => addDays(new Date(d.getFullYear(), d.getMonth(), d.getDate()), -((d.getDay() + 6) % 7));
export const monthRange = (y, m) => [dateKey(new Date(y, m, 1)), dateKey(new Date(y, m + 1, 0))];
export const fmtDur = (min, sign = false) => {
  const a = Math.round(Math.abs(min));
  return (min < 0 && a ? '−' : sign && a ? '+' : '') + `${Math.floor(a / 60)}h ${p(a % 60)}min`;
};
export const fmtDate = (k, o = { weekday: 'long', day: 'numeric', month: 'long' }) => parseDate(k).toLocaleDateString('es-ES', o);
export const balanceClass = m => (Math.round(m) > 0 ? 'pos' : Math.round(m) < 0 ? 'neg' : '');
