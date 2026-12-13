-- 14 · Aviso al acabar el descanso (notificación aunque el móvil esté bloqueado)
-- El móvil apunta cuándo acaba el descanso; cada 5 segundos se mira si hay alguno vencido
-- y, solo entonces, se llama a la función «aviso-descanso», que manda la notificación.

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Dónde mandar las notificaciones de cada móvil (lo da el navegador al aceptar los avisos)
create table if not exists public.suscripciones_push (
  endpoint   text primary key check (endpoint ~ '^https://' and char_length(endpoint) < 1000),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  p256dh     text not null check (char_length(p256dh) < 200),
  auth       text not null check (char_length(auth) < 100),
  creado     timestamptz not null default now()
);
create index if not exists suscripciones_push_usuario on public.suscripciones_push (user_id);
alter table public.suscripciones_push enable row level security;
drop policy if exists "solo lo mio" on public.suscripciones_push;
create policy "solo lo mio" on public.suscripciones_push for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Un aviso pendiente por persona: cuándo acaba el descanso y de qué ejercicio
create table if not exists public.avisos_descanso (
  user_id    uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  cuando     timestamptz not null,
  ejercicio  text check (ejercicio is null or char_length(ejercicio) <= 80),
  enviado    boolean not null default false
);
create index if not exists avisos_descanso_pendientes on public.avisos_descanso (cuando) where not enviado;
alter table public.avisos_descanso enable row level security;
drop policy if exists "solo lo mio" on public.avisos_descanso;
create policy "solo lo mio" on public.avisos_descanso for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Cada 5 segundos: si hay algún aviso vencido, se despierta la función que los manda
create or replace function public.despertar_avisos() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.avisos_descanso where not enviado and cuando <= now()) then
    perform net.http_post(
      url := 'https://tiqbtobdmxbohhvjyutp.supabase.co/functions/v1/aviso-descanso',
      headers := '{"Content-Type": "application/json"}'::jsonb,
      body := '{}'::jsonb,
      timeout_milliseconds := 8000
    );
  end if;
  -- Los avisos viejos que ya no hacen falta se borran solos
  delete from public.avisos_descanso where cuando < now() - interval '1 day';
end $$;
revoke execute on function public.despertar_avisos() from public, anon, authenticated;

select cron.unschedule('avisos-descanso') where exists (select 1 from cron.job where jobname = 'avisos-descanso');
select cron.schedule('avisos-descanso', '5 seconds', 'select public.despertar_avisos()');

notify pgrst, 'reload schema';
