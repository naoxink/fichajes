// Punto de entrada: tema, router por hash y re-render al cambiar el estado.
// Para añadir una sección: crea js/views/<nombre>.js (export default function(root){...; return cleanup?}),
// regístrala en `routes` y añade su enlace en index.html.
import { getState, subscribe, setTheme } from './store.js';
import today from './views/today.js';
import history from './views/history.js';
import vacations from './views/vacations.js';
import data from './views/data.js';

const routes = { today, history, vacations, data };
const root = document.getElementById('app');
const themeBtn = document.getElementById('theme');
let cleanup;

function applyTheme() {
  const t = getState().theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  document.documentElement.dataset.theme = t;
  themeBtn.textContent = t === 'dark' ? '☀️' : '🌙';
  themeBtn.title = t === 'dark' ? 'Tema claro' : 'Tema oscuro';
}

function render() {
  const name = location.hash.replace('#/', '');
  const route = name in routes ? name : 'today';
  document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('active', a.dataset.route === route));
  cleanup?.();
  root.replaceChildren();
  cleanup = routes[route](root) || null;
}

themeBtn.addEventListener('click', () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));
subscribe(() => { applyTheme(); render(); });
addEventListener('hashchange', render);
applyTheme();
render();
