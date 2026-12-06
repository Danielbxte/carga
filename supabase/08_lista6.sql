-- 08 · Lista 6: valoraciones de sueño y alimentación, planes del calendario, medidas y 32 ejercicios nuevos

-- Valoraciones nuevas al terminar un entreno
alter table public.entrenos
  add column if not exists sueno smallint check (sueno between 1 and 10),
  add column if not exists alimentacion smallint check (alimentacion between 1 and 10);

-- Configuración de las medidas del cuerpo (qué medidas usas, las tuyas y si mides los dos lados)
alter table public.perfiles add column if not exists medidas jsonb;

-- Planes del calendario: qué rutina quieres hacer un día que aún no ha llegado
create table if not exists public.planes (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  fecha        date not null,
  rutina_id    uuid references public.rutinas(id) on delete set null,
  predefinida  text,
  actualizado  timestamptz not null default now(),
  borrado      timestamptz
);
create index if not exists planes_usuario_fecha on public.planes (user_id, fecha);
alter table public.planes enable row level security;
drop policy if exists "solo lo mio" on public.planes;
create policy "solo lo mio" on public.planes for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop trigger if exists planes_actualizado on public.planes;
create trigger planes_actualizado before update on public.planes for each row execute function public.marcar_actualizado();

-- Medidas del cuerpo: van en registros_corporales con su tipo (cintura, brazo…) y unidad (cm o %)
-- (la tabla ya admite cualquier tipo; no hace falta cambiarla)

-- 32 ejercicios nuevos en el catálogo
insert into public.catalogo_ejercicios (id, nombre, siglas, grupo, tipo_carga, peso_corporal) values
  (119, 'Remo con mancuerna a una mano', 'RMU', 'Espalda', 'mancuernas', false),
  (120, 'Dominadas supinas', 'DS', 'Espalda', 'peso_corporal', true),
  (121, 'Dominadas asistidas (máquina)', 'DAM', 'Espalda', 'maquina', true),
  (122, 'Remo con pecho apoyado', 'RPA', 'Espalda', 'maquina', false),
  (123, 'Jalón a una mano (polea)', 'JUP', 'Espalda', 'polea', false),
  (124, 'Pullover en máquina', 'PVM', 'Espalda', 'maquina', false),
  (125, 'Rack pull', 'RP', 'Espalda', 'barra', false),
  (126, 'Flexiones', 'FLX', 'Pecho', 'peso_corporal', true),
  (127, 'Aperturas con mancuernas', 'AM', 'Pecho', 'mancuernas', false),
  (128, 'Aperturas inclinadas con mancuernas', 'AIM', 'Pecho', 'mancuernas', false),
  (129, 'Press Arnold', 'PA', 'Hombros', 'mancuernas', false),
  (130, 'Press francés con barra Z', 'PFZ', 'Brazos', 'barra', false),
  (131, 'Patada de tríceps (mancuerna)', 'PTM', 'Brazos', 'mancuernas', false),
  (132, 'Patada de tríceps (polea)', 'PTP', 'Brazos', 'polea', false),
  (133, 'Fondos en banco', 'FB', 'Brazos', 'peso_corporal', true),
  (134, 'Press banca agarre cerrado', 'PBC', 'Brazos', 'barra', false),
  (135, 'Extensión de tríceps en máquina', 'ETQ', 'Brazos', 'maquina', false),
  (136, 'Fondos en máquina', 'FM', 'Brazos', 'maquina', false),
  (137, 'Curl martillo con cuerda (polea)', 'CMC', 'Brazos', 'polea', false),
  (138, 'Curl araña', 'CA', 'Brazos', 'barra', false),
  (139, 'Zancadas con mancuernas', 'ZM', 'Piernas', 'mancuernas', false),
  (140, 'Zancadas caminando', 'ZC', 'Piernas', 'mancuernas', false),
  (141, 'Sentadilla goblet', 'SG', 'Piernas', 'mancuernas', false),
  (142, 'Peso muerto sumo', 'PMS', 'Piernas', 'barra', false),
  (143, 'Curl nórdico', 'CN', 'Piernas', 'peso_corporal', true),
  (144, 'Step-up con mancuernas', 'SU', 'Piernas', 'mancuernas', false),
  (145, 'Peso muerto con barra hexagonal', 'PMH', 'Piernas', 'barra', false),
  (146, 'Belt squat', 'BS', 'Piernas', 'maquina', false),
  (147, 'Puente de glúteo', 'PG', 'Piernas', 'barra', false),
  (148, 'Elevación de talones en prensa', 'ETR', 'Piernas', 'maquina', false),
  (149, 'Rueda abdominal', 'RA', 'Core', 'peso_corporal', true),
  (150, 'Crunch en suelo', 'CS', 'Core', 'peso_corporal', true)
on conflict (id) do nothing;

insert into public.catalogo_ejercicio_musculos (ejercicio_id, musculo_id, rol, factor, seccion_id) values
  (119, 5, 'principal', 1, null),
  (119, 8, 'principal', 1, null),
  (119, 6, 'secundario', 0.25, null),
  (119, 10, 'secundario', 0.25, null),
  (119, 4, 'secundario', 0.25, null),
  (120, 5, 'principal', 1, null),
  (120, 6, 'principal', 1, null),
  (120, 10, 'principal', 1, null),
  (120, 11, 'secundario', 0.25, null),
  (121, 5, 'principal', 1, null),
  (121, 6, 'principal', 1, null),
  (121, 10, 'secundario', 0.25, null),
  (121, 11, 'secundario', 0.25, null),
  (122, 5, 'principal', 1, null),
  (122, 8, 'principal', 1, null),
  (122, 7, 'secundario', 0.25, 5),
  (122, 4, 'secundario', 0.25, null),
  (122, 10, 'secundario', 0.25, null),
  (123, 5, 'principal', 1, null),
  (123, 6, 'principal', 1, null),
  (123, 10, 'secundario', 0.25, null),
  (124, 5, 'principal', 1, null),
  (124, 6, 'principal', 1, null),
  (124, 13, 'secundario', 0.25, null),
  (125, 9, 'principal', 1, null),
  (125, 7, 'principal', 1, null),
  (125, 22, 'secundario', 0.25, null),
  (125, 21, 'secundario', 0.25, null),
  (126, 1, 'principal', 1, 2),
  (126, 13, 'secundario', 0.25, null),
  (126, 2, 'secundario', 0.25, null),
  (127, 1, 'principal', 1, 2),
  (127, 2, 'secundario', 0.25, null),
  (128, 1, 'principal', 1, 1),
  (128, 2, 'secundario', 0.25, null),
  (129, 2, 'principal', 1, null),
  (129, 3, 'secundario', 0.25, null),
  (129, 13, 'secundario', 0.25, null),
  (130, 13, 'principal', 1, 9),
  (131, 13, 'principal', 1, 10),
  (132, 13, 'principal', 1, 10),
  (133, 13, 'principal', 1, null),
  (133, 1, 'secundario', 0.25, 3),
  (133, 2, 'secundario', 0.25, null),
  (134, 13, 'principal', 1, null),
  (134, 1, 'principal', 1, 2),
  (134, 2, 'secundario', 0.25, null),
  (135, 13, 'principal', 1, null),
  (136, 13, 'principal', 1, null),
  (136, 1, 'secundario', 0.25, 3),
  (136, 2, 'secundario', 0.25, null),
  (137, 10, 'principal', 1, null),
  (137, 11, 'principal', 1, null),
  (137, 12, 'principal', 1, null),
  (138, 10, 'principal', 1, 8),
  (138, 11, 'secundario', 0.25, null),
  (138, 12, 'secundario', 0.25, null),
  (139, 20, 'principal', 1, null),
  (139, 22, 'principal', 1, 19),
  (139, 23, 'secundario', 0.25, null),
  (140, 20, 'principal', 1, null),
  (140, 22, 'principal', 1, 19),
  (140, 23, 'secundario', 0.25, null),
  (141, 20, 'principal', 1, null),
  (141, 22, 'secundario', 0.25, null),
  (141, 23, 'secundario', 0.25, null),
  (142, 22, 'principal', 1, 19),
  (142, 23, 'principal', 1, null),
  (142, 21, 'secundario', 0.25, null),
  (142, 20, 'secundario', 0.25, null),
  (142, 9, 'secundario', 0.25, null),
  (143, 21, 'principal', 1, null),
  (144, 20, 'principal', 1, null),
  (144, 22, 'principal', 1, 19),
  (145, 20, 'principal', 1, null),
  (145, 22, 'principal', 1, null),
  (145, 21, 'secundario', 0.25, null),
  (145, 9, 'secundario', 0.25, null),
  (145, 7, 'secundario', 0.25, null),
  (146, 20, 'principal', 1, null),
  (146, 22, 'secundario', 0.25, null),
  (146, 23, 'secundario', 0.25, null),
  (147, 22, 'principal', 1, 19),
  (147, 21, 'secundario', 0.25, null),
  (148, 24, 'principal', 1, 21),
  (149, 16, 'principal', 1, null),
  (149, 17, 'secundario', 0.25, null),
  (149, 18, 'secundario', 0.25, null),
  (150, 16, 'principal', 1, 23),
  (150, 17, 'secundario', 0.25, null)
on conflict (ejercicio_id, musculo_id) do nothing;

-- Copia los nuevos a cada cuenta que ya existe: solo los que le falten y sin chocar con un ejercicio
-- tuyo que ya se llame igual. No toca nada más.
with nuevos as (
  insert into public.ejercicios (user_id, catalogo_id, nombre, siglas, grupo, tipo_carga, peso_corporal)
  select u.id, c.id, c.nombre, c.siglas, c.grupo, c.tipo_carga, c.peso_corporal
  from auth.users u
  cross join public.catalogo_ejercicios c
  where c.id >= 119
    and not exists (
      select 1 from public.ejercicios e
      where e.user_id = u.id and (e.catalogo_id = c.id or (e.borrado is null and lower(e.nombre) = lower(c.nombre)))
    )
  returning id, user_id, catalogo_id
)
insert into public.ejercicio_musculos (user_id, ejercicio_id, musculo_id, rol, factor, seccion_id)
select n.user_id, n.id, cm.musculo_id, cm.rol, cm.factor, cm.seccion_id
from nuevos n
join public.catalogo_ejercicio_musculos cm on cm.ejercicio_id = n.catalogo_id;

notify pgrst, 'reload schema';
