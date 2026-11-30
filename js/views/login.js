import { h, field, toast } from '../ui.js';
import { sb } from '../supabase.js';

export default function login(root) {
  const email = h('input', { type: 'email', autocomplete: 'email' });
  const pass = h('input', {
    type: 'password', autocomplete: 'current-password',
    onkeydown: e => e.key === 'Enter' && signIn(),
  });

  const creds = () => {
    if (!email.value.trim() || pass.value.length < 6) { toast('Indica email y contraseña (mín. 6 caracteres)'); return null; }
    return { email: email.value.trim(), password: pass.value };
  };
  async function signIn() {
    const c = creds(); if (!c) return;
    const { error } = await sb.auth.signInWithPassword(c);
    if (error) toast(error.message.includes('Invalid login') ? 'Email o contraseña incorrectos' : error.message);
  }
  async function signUp() {
    const c = creds(); if (!c) return;
    const { data, error } = await sb.auth.signUp({ ...c, options: { emailRedirectTo: location.href.split('#')[0] } });
    if (error) return toast(error.message);
    if (!data.session) toast('Revisa tu correo para confirmar la cuenta');
  }

  root.append(h('div', { class: 'card' },
    h('h2', {}, 'Iniciar sesión'),
    field('Email', email), field('Contraseña', pass),
    h('div', { class: 'row' },
      h('button', { class: 'btn primary', onclick: signIn }, 'Entrar'),
      h('button', { class: 'btn', onclick: signUp }, 'Crear cuenta'))));
}