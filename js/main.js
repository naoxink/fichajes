// Punto de entrada: sesión, tema, router por hash y re-render al cambiar el estado.
// Para añadir una sección: crea js/views/<nombre>.js (export default function(root){...; return cleanup?}),
// regístrala en `routes` y añade su enlace en index.html.
import { sb } from './supabase.js';
import { getState, subscribe, setTheme, start, stop, sync } from './store.js';
import login from './views/login.js';
import today from './views/today.js';
import history from './views/history.js';
import vacations from './views/vacations.js';
import data from './views/data.js';
import calendar from './views/calendar.js';

const routes = { today, history, vacations, data, calendar };
const root = document.getElementById('app');
const nav = document.getElementById('nav');
const themeBtn = document.getElementById('theme');
const logoutBtn = document.getElementById('logout');
let cleanup, session = null, ready = false;

function applyTheme() {
  const t = getState().theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  document.documentElement.dataset.theme = t;
  themeBtn.textContent = t === 'dark' ? '☀️' : '🌙';
  themeBtn.title = t === 'dark' ? 'Tema claro' : 'Tema oscuro';
}

function render() {
  if (!ready) return;
  nav.hidden = logoutBtn.hidden = !session;
  cleanup?.();
  root.replaceChildren();
  if (!session) { cleanup = login(root) || null; return; }
  const name = location.hash.replace('#/', '');
  const route = name in routes ? name : 'today';
  document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('active', a.dataset.route === route));
  cleanup = routes[route](root) || null;
}

themeBtn.addEventListener('click', () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));
logoutBtn.addEventListener('click', () => sb.auth.signOut());
subscribe(() => { applyTheme(); if (session) render(); });
addEventListener('hashchange', render);
document.addEventListener('visibilitychange', () => { if (!document.hidden && session) sync(); });

// No se hacen llamadas a supabase dentro del callback (podría bloquearse): se difieren con setTimeout.
sb.auth.onAuthStateChange((_event, s) => {
  const prev = session?.user?.id, next = s?.user?.id;
  session = s;
  if (ready && prev === next) return;   // refresco de token u otros eventos del mismo usuario
  setTimeout(async () => {
    ready = true;
    if (next) await start(s.user); else stop();
    render();
  }, 0);
});

applyTheme();