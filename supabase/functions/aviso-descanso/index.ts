// Función «aviso-descanso»: manda la notificación de fin de descanso a quien le toque.
// La despierta la base de datos cada vez que hay algún aviso vencido (ver 14_avisos.sql).
// No necesita que la llamen con sesión: solo manda lo que ya ha vencido.
// Secretos (Edge Functions › Secrets): VAPID_PUBLICO, VAPID_PRIVADO y VAPID_SUJETO (mailto:…).
import { createClient } from 'npm:@supabase/supabase-js@2';
import { enviar } from './webpush.ts';

Deno.serve(async () => {
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const claves = { publica: Deno.env.get('VAPID_PUBLICO') ?? '', privada: Deno.env.get('VAPID_PRIVADO') ?? '', sujeto: Deno.env.get('VAPID_SUJETO') ?? 'mailto:carga@example.com' };
  if (!claves.publica || !claves.privada) return new Response('faltan las claves VAPID', { status: 500 });

  // Se marcan como enviados a la vez que se leen, para no mandar dos veces el mismo
  const { data: avisos, error } = await sb.from('avisos_descanso').update({ enviado: true })
    .eq('enviado', false).lte('cuando', new Date().toISOString()).select('user_id, ejercicio');
  if (error) return new Response(error.message, { status: 500 });
  if (!avisos?.length) return new Response('nada');

  const { data: subs } = await sb.from('suscripciones_push').select('endpoint, p256dh, auth, user_id').in('user_id', avisos.map((a) => a.user_id));
  let enviados = 0;
  await Promise.all((subs ?? []).map(async (s) => {
    const aviso = avisos.find((a) => a.user_id === s.user_id);
    const datos = { titulo: 'Descanso terminado', texto: aviso?.ejercicio ? `A por la siguiente serie de ${aviso.ejercicio}.` : 'A por la siguiente serie.', etiqueta: 'descanso' };
    try {
      const estado = await enviar(s, datos, claves);
      if (estado === 404 || estado === 410) await sb.from('suscripciones_push').delete().eq('endpoint', s.endpoint);
      else if (estado < 300) enviados++;
    } catch { /* un móvil que falla no para a los demás */ }
  }));
  return new Response(`enviados ${enviados}`);
});
