-- 13 · Carga v1.1: kilos o libras y rutinas compartidas

-- Kilos o libras (solo cambia cómo se enseña; los datos se guardan siempre en kilos)
alter table public.perfiles add column if not exists unidad text not null default 'kg';
alter table public.perfiles drop constraint if exists perfiles_unidad_valida;
alter table public.perfiles add constraint perfiles_unidad_valida check (unidad in ('kg', 'lb'));

-- Rutinas compartidas: una copia de solo lectura de la rutina (ejercicios, series y fichas), sin nada personal.
-- Se abre con un código corto; quien la comparte puede dejar de compartirla y ve cuántas copias se han hecho.
create table if not exists public.rutinas_compartidas (
  codigo text primary key check (codigo ~ '^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$'),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  rutina_id uuid not null,
  nombre text not null check (char_length(nombre) between 1 and 80),
  contenido jsonb not null check (jsonb_typeof(contenido) = 'object' and pg_column_size(contenido) < 65536),
  copias integer not null default 0 check (copias >= 0),
  activa boolean not null default true,
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now()
);
create index if not exists rutinas_compartidas_dueno on public.rutinas_compartidas (user_id, rutina_id);

alter table public.rutinas_compartidas enable row level security;
drop policy if exists "solo lo mio" on public.rutinas_compartidas;
create policy "solo lo mio" on public.rutinas_compartidas
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Las copias solo se cuentan desde la función de abajo, nunca escribiendo directamente
create or replace function public.proteger_copias() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then new.copias := 0;
  elsif new.copias <> old.copias and current_setting('carga.contando', true) is distinct from 'si' then new.copias := old.copias;
  end if;
  new.actualizado := now();
  return new;
end $$;
drop trigger if exists proteger_copias on public.rutinas_compartidas;
create trigger proteger_copias before insert or update on public.rutinas_compartidas
  for each row execute function public.proteger_copias();

-- Ver una rutina compartida por su código (también sin cuenta: es lo que abre el enlace)
create or replace function public.ver_rutina_compartida(p_codigo text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('codigo', r.codigo, 'nombre', r.nombre, 'contenido', r.contenido)
  from public.rutinas_compartidas r
  where r.codigo = upper(replace(p_codigo, '-', '')) and r.activa
$$;
revoke execute on function public.ver_rutina_compartida(text) from public;
grant execute on function public.ver_rutina_compartida(text) to anon, authenticated;

-- Sumar una copia al guardarla en tus rutinas (no cuenta si eres quien la compartió)
create or replace function public.contar_copia(p_codigo text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform set_config('carga.contando', 'si', true);
  update public.rutinas_compartidas set copias = copias + 1
  where codigo = upper(replace(p_codigo, '-', '')) and activa and user_id <> (select auth.uid());
end $$;
revoke execute on function public.contar_copia(text) from public, anon;
grant execute on function public.contar_copia(text) to authenticated;

-- Cardio: un solo ejercicio «Cardio» (sin músculos: no suma series ni tonelaje).
-- Cada vez que lo haces eliges el tipo (cinta, elíptica…) y apuntas tramos: duración y 2–3 datos.
insert into public.catalogo_ejercicios (id, nombre, siglas, grupo, tipo_carga, peso_corporal) values
  (153, 'Cardio', 'CAR', 'Cardio', 'maquina', false)
on conflict (id) do nothing;

insert into public.ejercicios (user_id, catalogo_id, nombre, siglas, grupo, tipo_carga, peso_corporal)
select u.id, 153, 'Cardio', 'CAR', 'Cardio', 'maquina', false
from auth.users u
where not exists (select 1 from public.ejercicios e where e.user_id = u.id and e.catalogo_id = 153);

alter table public.entreno_ejercicios
  add column if not exists cardio_tipo text check (cardio_tipo is null or char_length(cardio_tipo) between 1 and 40),
  add column if not exists esfuerzo smallint check (esfuerzo between 1 and 10);

-- Tipos de cardio propios (nombre y qué datos apuntas)
alter table public.perfiles add column if not exists cardio_tipos jsonb check (cardio_tipos is null or (jsonb_typeof(cardio_tipos) = 'array' and pg_column_size(cardio_tipos) < 16384));

create table if not exists public.tramos_cardio (
  id                    uuid primary key default gen_random_uuid(),
  user_id               uuid not null default auth.uid() references auth.users(id) on delete cascade,
  entreno_ejercicio_id  uuid not null references public.entreno_ejercicios(id) on delete cascade,
  orden                 smallint not null,
  duracion_seg          integer not null check (duracion_seg between 60 and 18000),
  velocidad             numeric(4,1) check (velocidad between 0 and 30),
  inclinacion           numeric(3,1) check (inclinacion between -5 and 25),
  nivel                 smallint check (nivel between 1 and 30),
  ritmo                 smallint check (ritmo between 0 and 250),
  distancia_km          numeric(6,2) check (distancia_km between 0 and 100),
  plantas               smallint check (plantas between 0 and 2000),
  actualizado           timestamptz not null default now(),
  borrado               timestamptz
);
create index if not exists tramos_cardio_ejercicio on public.tramos_cardio (entreno_ejercicio_id);
alter table public.tramos_cardio enable row level security;
drop policy if exists "solo lo mio" on public.tramos_cardio;
create policy "solo lo mio" on public.tramos_cardio for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop trigger if exists tramos_cardio_actualizado on public.tramos_cardio;
create trigger tramos_cardio_actualizado before update on public.tramos_cardio for each row execute function public.marcar_actualizado();

notify pgrst, 'reload schema';
