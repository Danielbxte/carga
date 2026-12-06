import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { db } from './db.ts';
import { supabase, supabaseConfigurado } from './supabase.ts';

/** Usuario local cuando Supabase aún no está configurado (todo se queda en el móvil). */
export const USUARIO_LOCAL = '00000000-0000-0000-0000-000000000000';

let idActual: string = supabaseConfigurado ? '' : USUARIO_LOCAL;

/** Id del usuario con sesión: se usa al guardar filas nuevas. */
export function usuarioActual(): string {
  return idActual;
}

/** Sesión actual: undefined mientras carga, null si no hay. */
export function useSesion(): Session | null | undefined {
  const [sesion, setSesion] = useState<Session | null | undefined>(supabaseConfigurado ? undefined : null);
  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      idActual = data.session?.user.id ?? '';
      setSesion(data.session);
      limpiarUrl();
    });
    const { data } = supabase.auth.onAuthStateChange((_evento, s) => {
      idActual = s?.user.id ?? '';
      setSesion(s);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  return sesion;
}

export async function entrar(correo: string, clave: string): Promise<string | null> {
  if (!supabase) return 'Supabase no está configurado';
  const { error } = await supabase.auth.signInWithPassword({ email: correo, password: clave });
  return error ? traducirError(error.message) : null;
}

export async function crearCuenta(correo: string, clave: string): Promise<string | null> {
  if (!supabase) return 'Supabase no está configurado';
  const { error } = await supabase.auth.signUp({ email: correo, password: clave, options: { emailRedirectTo: location.origin + location.pathname } });
  return error ? traducirError(error.message) : null;
}

/** Entrar con Google: sale a Google y vuelve a la app con un código que Supabase canjea solo. */
export async function entrarConGoogle(): Promise<string | null> {
  if (!supabase) return 'Supabase no está configurado';
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: 'select_account' } },
  });
  return error ? traducirError(error.message) : null;
}

/** Error que Google o Supabase dejan en la URL al volver (por ejemplo, si cancelas). */
export const errorAlVolver: string | null = (() => {
  const q = new URLSearchParams(location.search);
  const h = new URLSearchParams(location.hash.replace(/^#\/?/, ''));
  const e = q.get('error_description') ?? h.get('error_description');
  if (!e) return null;
  return e.toLowerCase().includes('denied') || e.toLowerCase().includes('cancel') ? 'HAS CANCELADO EL ACCESO CON GOOGLE' : e.toUpperCase();
})();

/** Quita ?code=… o #error=… de la dirección para que el router vea la portada limpia. */
function limpiarUrl() {
  const sucio = location.search.includes('code=') || location.search.includes('error') || /[#&](access_token|error)=/.test(location.hash);
  if (sucio) history.replaceState(null, '', location.pathname + '#/');
}

export async function recuperarClave(correo: string): Promise<string | null> {
  if (!supabase) return 'Supabase no está configurado';
  const { error } = await supabase.auth.resetPasswordForEmail(correo, { redirectTo: location.origin + location.pathname });
  return error ? traducirError(error.message) : null;
}

/** Cierra sesión y borra la copia del móvil (tus datos siguen en Supabase). */
export async function salir(): Promise<void> {
  await supabase?.auth.signOut();
  await db.delete();
  location.reload();
}

function traducirError(mensaje: string): string {
  const m = mensaje.toLowerCase();
  if (m.includes('invalid login')) return 'CORREO O CONTRASEÑA INCORRECTOS';
  if (m.includes('email not confirmed')) return 'CONFIRMA TU CORREO ANTES DE ENTRAR';
  if (m.includes('already registered')) return 'YA HAY UNA CUENTA CON ESE CORREO';
  if (m.includes('signups not allowed')) return 'EL REGISTRO DE CUENTAS NUEVAS ESTÁ DESACTIVADO';
  if (m.includes('fetch')) return 'SIN CONEXIÓN: INTÉNTALO CUANDO TENGAS INTERNET';
  return mensaje.toUpperCase();
}
