import { supabase } from './supabase.ts';

/**
 * Aviso al acabar el descanso con el móvil bloqueado (notificación push).
 * El móvil se suscribe una vez (al activarlo en Ajustes) y, en cada descanso,
 * apunta en Supabase cuándo acaba; el servidor manda la notificación a esa hora.
 */
const CLAVE_PUBLICA = 'BC0MOzGvYlnZDTan4raDlNvMQv8D_j48UBreXtJjNgTDpMLvJu-7siVM7pkvC2q2lmg0n3p2oVzyah6yrIH5kNk';
const CLAVE = 'carga.avisos';

export type EstadoAvisos = 'activos' | 'apagados' | 'denegados' | 'instalar' | 'no-soportado';

const instalada = () => (navigator as Navigator & { standalone?: boolean }).standalone === true || matchMedia('(display-mode: standalone)').matches;
const soportado = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const esIOS = () => /iP(hone|ad|od)/.test(navigator.userAgent);

export function estadoAvisos(): EstadoAvisos {
  if (!soportado()) return esIOS() && !instalada() ? 'instalar' : 'no-soportado';
  if (Notification.permission === 'denied') return 'denegados';
  let marcado = false;
  try { marcado = localStorage.getItem(CLAVE) === 'si'; } catch { /* sin almacenamiento */ }
  return marcado && Notification.permission === 'granted' ? 'activos' : 'apagados';
}

function aBytes(b64: string): Uint8Array {
  const s = atob(b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

/** Pide permiso (tiene que ser al tocar un botón) y guarda la suscripción de este móvil. */
export async function activarAvisos(): Promise<EstadoAvisos> {
  if (!soportado()) return estadoAvisos();
  const permiso = await Notification.requestPermission();
  if (permiso !== 'granted') return permiso === 'denied' ? 'denegados' : 'apagados';
  const reg = await navigator.serviceWorker.ready;
  const sus = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: aBytes(CLAVE_PUBLICA) as BufferSource }));
  const j = sus.toJSON();
  if (!supabase || !j.endpoint || !j.keys?.p256dh || !j.keys.auth) throw new Error('No se pudo preparar el aviso en este móvil.');
  const { error } = await supabase.from('suscripciones_push').upsert({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth }, { onConflict: 'endpoint' });
  if (error) throw new Error('No se pudo guardar el aviso. Revisa la conexión.');
  try { localStorage.setItem(CLAVE, 'si'); } catch { /* sin almacenamiento */ }
  return 'activos';
}

export async function desactivarAvisos(): Promise<void> {
  try { localStorage.removeItem(CLAVE); } catch { /* sin almacenamiento */ }
  try {
    const reg = await navigator.serviceWorker.ready;
    const sus = await reg.pushManager.getSubscription();
    if (sus) {
      if (supabase) await supabase.from('suscripciones_push').delete().eq('endpoint', sus.endpoint);
      await sus.unsubscribe();
    }
  } catch { /* si falla, al menos deja de programarse */ }
  await cancelarAviso();
}

/** Apunta cuándo acaba el descanso (sustituye al anterior). */
export async function programarAviso(cuando: number, ejercicio: string | null): Promise<void> {
  if (!supabase || estadoAvisos() !== 'activos' || cuando <= Date.now() + 3000) return;
  const { data } = await supabase.auth.getSession();
  const user_id = data.session?.user.id;
  if (!user_id) return;
  await supabase.from('avisos_descanso').upsert({ user_id, cuando: new Date(cuando).toISOString(), ejercicio: ejercicio?.slice(0, 80) ?? null, enviado: false }, { onConflict: 'user_id' });
}

export async function cancelarAviso(): Promise<void> {
  if (!supabase) return;
  const { data } = await supabase.auth.getSession();
  const user_id = data.session?.user.id;
  if (!user_id) return;
  await supabase.from('avisos_descanso').delete().eq('user_id', user_id);
}

/** Quita de la pantalla del iPhone las notificaciones de Carga que queden (al volver a la app). */
export async function limpiarNotificaciones(): Promise<void> {
  try {
    if (!('serviceWorker' in navigator)) return;
    const reg = await navigator.serviceWorker.getRegistration();
    (await reg?.getNotifications())?.forEach((n) => n.close());
  } catch { /* sin permiso o sin service worker: nada que quitar */ }
}
