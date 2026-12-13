-- =====================================================================
-- CARGA · Base de datos para Supabase (PostgreSQL)
-- 1. Esquema: tablas, restricciones e índices
-- =====================================================================
-- Convenciones
--   · Nombres en español y snake_case.
--   · Cada tabla del usuario lleva user_id (dueño), actualizado (para
--     sincronizar con el móvil) y borrado (borrado lógico: la fila no se
--     elimina, se marca, para que la sincronización sepa que ya no existe).
--   · Las métricas (series por músculo, tonelaje, 1RM) NO se guardan:
--     se calculan con las vistas del apartado 5.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 1.1 Catálogo común (igual para todos los usuarios, solo lectura)
-- ---------------------------------------------------------------------
create table public.musculos (
  id      smallint primary key,
  nombre  text not null unique,
  grupo   text not null,             -- Pecho, Espalda, Hombros, Brazos...
  orden   smallint not null
);

create table public.secciones (
  id          smallint primary key,
  musculo_id  smallint not null references public.musculos(id),
  nombre      text not null,
  orden       smallint not null,
  unique (musculo_id, nombre)
);

create table public.catalogo_ejercicios (
  id             smallint primary key,
  nombre         text not null unique,
  siglas         varchar(3) not null,
  grupo          text not null,
  tipo_carga     text not null check (tipo_carga in ('barra','mancuernas','maquina','polea','multipower','peso_corporal')),
  peso_corporal  boolean not null default false
);

create table public.catalogo_ejercicio_musculos (
  ejercicio_id  smallint not null references public.catalogo_ejercicios(id) on delete cascade,
  musculo_id    smallint not null references public.musculos(id),
  rol           text not null check (rol in ('principal','secundario')),
  factor        numeric(3,2) not null check (factor > 0 and factor <= 1),
  seccion_id    smallint references public.secciones(id),
  primary key (ejercicio_id, musculo_id)
);

-- ---------------------------------------------------------------------
-- 1.2 Datos de cada usuario
-- ---------------------------------------------------------------------
-- Ajustes generales (una fila por usuario)
create table public.perfiles (
  user_id              uuid primary key references auth.users(id) on delete cascade,
  descanso_seg         integer  not null default 180 check (descanso_seg between 15 and 600),
  rir_objetivo         smallint not null default 1   check (rir_objetivo between 0 and 5),
  sugerencias          boolean  not null default true,
  aviso_estancamiento  boolean  not null default true,
  pantalla_encendida   boolean  not null default true,
  objetivo_series      numeric(4,1) not null default 8 check (objetivo_series between 0 and 50),  -- objetivo general por músculo
  musculos_radar       smallint[] not null default '{1,5,3,10,13,20,21,22}',
  creado               timestamptz not null default now(),
  actualizado          timestamptz not null default now()
);

-- Objetivos personalizados: solo los músculos que no siguen el objetivo general del perfil
create table public.objetivos_musculo (
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  musculo_id   smallint not null references public.musculos(id),
  series       numeric(4,1) not null check (series between 0 and 50),
  actualizado  timestamptz not null default now(),
  borrado      timestamptz,                        -- marcado = vuelve a seguir el objetivo general
  primary key (user_id, musculo_id)
);

-- Biblioteca propia de ejercicios (copia editable del catálogo + los creados)
create table public.ejercicios (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null default auth.uid() references auth.users(id) on delete cascade,
  catalogo_id        smallint references public.catalogo_ejercicios(id),  -- null si lo creaste tú
  nombre             text not null,
  siglas             varchar(3) not null,
  grupo              text not null,
  tipo_carga         text not null check (tipo_carga in ('barra','mancuernas','maquina','polea','multipower','peso_corporal')),
  unilateral         boolean not null default false,   -- el tonelaje cuenta un lado
  peso_corporal      boolean not null default false,   -- carga = tu peso + lastre
  contar_indirectas  boolean not null default true,
  reps_min           smallint not null default 8,
  reps_max           smallint not null default 14,
  descanso_seg       integer check (descanso_seg between 15 and 600),  -- null = el general
  nota               text,
  creado             timestamptz not null default now(),
  actualizado        timestamptz not null default now(),
  borrado            timestamptz,
  check (reps_min >= 1 and reps_max > reps_min)
);
create unique index ejercicios_nombre_unico on public.ejercicios (user_id, lower(nombre)) where borrado is null;

-- Músculos que trabaja cada ejercicio (principal = 1, secundarios = 0,25 por defecto)
create table public.ejercicio_musculos (
  user_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  ejercicio_id  uuid not null references public.ejercicios(id) on delete cascade,
  musculo_id    smallint not null references public.musculos(id),
  rol           text not null check (rol in ('principal','secundario')),
  factor        numeric(3,2) not null default 0.25 check (factor > 0 and factor <= 1),
  seccion_id    smallint references public.secciones(id),
  actualizado   timestamptz not null default now(),
  borrado       timestamptz,
  primary key (ejercicio_id, musculo_id),
  check (rol = 'secundario' or factor = 1)
);

-- Rutinas (A1, B1...) y sus ejercicios en orden
create table public.rutinas (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  codigo       varchar(4) not null,
  nombre       text not null,
  orden        smallint not null default 0,
  creado       timestamptz not null default now(),
  actualizado  timestamptz not null default now(),
  borrado      timestamptz
);

create table public.rutina_ejercicios (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  rutina_id     uuid not null references public.rutinas(id) on delete cascade,
  ejercicio_id  uuid not null references public.ejercicios(id),
  orden         smallint not null,
  series        smallint check (series between 1 and 20),  -- null = las de la última vez
  actualizado   timestamptz not null default now(),
  borrado       timestamptz
);

-- Entrenos hechos (o marcados como parciales)
create table public.entrenos (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  rutina_id    uuid references public.rutinas(id) on delete set null,
  nombre       text not null,                         -- copia del nombre de la rutina ese día
  fecha        date not null,
  inicio       timestamptz,
  fin          timestamptz,
  tipo         text not null default 'completo' check (tipo in ('completo','parcial')),
  calidad      smallint check (calidad between 1 and 10),
  dificultad   smallint check (dificultad between 1 and 10),
  creado       timestamptz not null default now(),
  actualizado  timestamptz not null default now(),
  borrado      timestamptz,
  check (fin is null or inicio is null or fin >= inicio)
);
create index entrenos_usuario_fecha on public.entrenos (user_id, fecha);

create table public.entreno_ejercicios (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  entreno_id    uuid not null references public.entrenos(id) on delete cascade,
  ejercicio_id  uuid not null references public.ejercicios(id),
  orden         smallint not null,
  actualizado   timestamptz not null default now(),
  borrado       timestamptz
);
create index entreno_ejercicios_entreno on public.entreno_ejercicios (entreno_id);
create index entreno_ejercicios_ejercicio on public.entreno_ejercicios (ejercicio_id);

-- Cada serie. Un dropset es una serie con serie_padre_id y sin RIR.
create table public.series (
  id                    uuid primary key default gen_random_uuid(),
  user_id               uuid not null default auth.uid() references auth.users(id) on delete cascade,
  entreno_ejercicio_id  uuid not null references public.entreno_ejercicios(id) on delete cascade,
  orden                 smallint not null,
  kg                    numeric(6,2) not null,        -- carga, o lastre si es de peso corporal (negativo = asistido)
  reps                  smallint not null check (reps >= 0),
  rir                   smallint check (rir between 0 and 10),
  peso_corporal_kg      numeric(5,2),                 -- tu peso ese día (solo ejercicios de peso corporal)
  serie_padre_id        uuid references public.series(id) on delete cascade,
  actualizado           timestamptz not null default now(),
  borrado               timestamptz,
  check ((serie_padre_id is null and rir is not null) or (serie_padre_id is not null and rir is null))
);
create index series_entreno_ejercicio on public.series (entreno_ejercicio_id);

-- Peso corporal y, en el futuro, medidas (cintura, brazo...)
create table public.registros_corporales (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  fecha        date not null,
  tipo         text not null default 'peso',
  valor        numeric(6,2) not null check (valor > 0),
  unidad       text not null default 'kg',
  actualizado  timestamptz not null default now(),
  borrado      timestamptz,
  unique (user_id, fecha, tipo)
);

-- ---------------------------------------------------------------------
-- 1.3 "actualizado" se pone solo en cada cambio
-- ---------------------------------------------------------------------
create or replace function public.marcar_actualizado()
returns trigger language plpgsql as $$
begin
  new.actualizado := now();
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['perfiles','objetivos_musculo','ejercicios','ejercicio_musculos','rutinas',
                           'rutina_ejercicios','entrenos','entreno_ejercicios','series','registros_corporales']
  loop
    execute format('create trigger %I before update on public.%I for each row execute function public.marcar_actualizado()',
                   t || '_actualizado', t);
  end loop;
end $$;

-- =====================================================================
-- 2. Seguridad (Row Level Security): cada usuario solo ve y toca lo suyo
-- =====================================================================

-- Catálogo: cualquier usuario con sesión puede leerlo; nadie lo modifica desde la app
alter table public.musculos                    enable row level security;
alter table public.secciones                   enable row level security;
alter table public.catalogo_ejercicios         enable row level security;
alter table public.catalogo_ejercicio_musculos enable row level security;

create policy "leer catalogo" on public.musculos                    for select to authenticated using (true);
create policy "leer catalogo" on public.secciones                   for select to authenticated using (true);
create policy "leer catalogo" on public.catalogo_ejercicios         for select to authenticated using (true);
create policy "leer catalogo" on public.catalogo_ejercicio_musculos for select to authenticated using (true);

-- Datos del usuario: una política por tabla para leer, crear, cambiar y borrar lo propio
do $$
declare t text;
begin
  foreach t in array array['perfiles','objetivos_musculo','ejercicios','ejercicio_musculos','rutinas',
                           'rutina_ejercicios','entrenos','entreno_ejercicios','series','registros_corporales']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "solo lo mio" on public.%I for all to authenticated
                    using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
  end loop;
end $$;

-- =====================================================================
-- 3. Catálogo: 26 músculos, sus secciones y los 118 ejercicios de partida
-- =====================================================================

insert into public.musculos (id, nombre, grupo, orden) values
  (1, 'Pectoral', 'Pecho', 1),
  (2, 'Deltoides anterior', 'Hombros', 2),
  (3, 'Deltoides lateral', 'Hombros', 3),
  (4, 'Deltoides posterior', 'Hombros', 4),
  (5, 'Dorsal ancho', 'Espalda', 5),
  (6, 'Redondo mayor', 'Espalda', 6),
  (7, 'Trapecio', 'Espalda', 7),
  (8, 'Romboides', 'Espalda', 8),
  (9, 'Erectores espinales', 'Espalda', 9),
  (10, 'Bíceps', 'Brazos', 10),
  (11, 'Braquial', 'Brazos', 11),
  (12, 'Braquiorradial', 'Brazos', 12),
  (13, 'Tríceps', 'Brazos', 13),
  (14, 'Flexores de muñeca', 'Antebrazos', 14),
  (15, 'Extensores de muñeca', 'Antebrazos', 15),
  (16, 'Recto abdominal', 'Core', 16),
  (17, 'Oblicuos', 'Core', 17),
  (18, 'Serrato anterior', 'Core', 18),
  (19, 'Flexores de cadera', 'Core', 19),
  (20, 'Cuádriceps', 'Piernas', 20),
  (21, 'Isquios', 'Piernas', 21),
  (22, 'Glúteos', 'Piernas', 22),
  (23, 'Aductores', 'Piernas', 23),
  (24, 'Gemelos', 'Piernas', 24),
  (25, 'Tibial anterior', 'Piernas', 25),
  (26, 'Cuello', 'Cuello', 26);

insert into public.secciones (id, musculo_id, nombre, orden) values
  (1, 1, 'Superior', 1),
  (2, 1, 'Medio', 2),
  (3, 1, 'Inferior', 3),
  (4, 7, 'Superior', 1),
  (5, 7, 'Medio', 2),
  (6, 7, 'Inferior', 3),
  (7, 10, 'Cabeza larga', 1),
  (8, 10, 'Cabeza corta', 2),
  (9, 13, 'Cabeza larga', 1),
  (10, 13, 'Cabeza lateral', 2),
  (11, 13, 'Cabeza medial', 3),
  (12, 20, 'Recto femoral', 1),
  (13, 20, 'Vasto lateral', 2),
  (14, 20, 'Vasto medial', 3),
  (15, 20, 'Vasto intermedio', 4),
  (16, 21, 'Bíceps femoral', 1),
  (17, 21, 'Semitendinoso', 2),
  (18, 21, 'Semimembranoso', 3),
  (19, 22, 'Glúteo mayor', 1),
  (20, 22, 'Glúteo medio', 2),
  (21, 24, 'Gastrocnemio', 1),
  (22, 24, 'Sóleo', 2),
  (23, 16, 'Superior', 1),
  (24, 16, 'Inferior', 2);

insert into public.catalogo_ejercicios (id, nombre, siglas, grupo, tipo_carga, peso_corporal) values
  (1, 'Contractora de pecho', 'CP', 'Pecho', 'maquina', false),
  (2, 'Cruces (polea)', 'CP', 'Pecho', 'polea', false),
  (3, 'Cruces ascendentes (polea)', 'CAP', 'Pecho', 'polea', false),
  (4, 'Cruces descendentes (polea)', 'CDP', 'Pecho', 'polea', false),
  (5, 'Elevaciones frontales (mancuernas)', 'EFM', 'Hombros', 'mancuernas', false),
  (6, 'Elevaciones frontales (polea)', 'EFP', 'Hombros', 'polea', false),
  (7, 'Elevaciones frontales desde banco inclinado', 'EFB', 'Hombros', 'barra', false),
  (8, 'Fondos en paralelas', 'FP', 'Pecho', 'peso_corporal', true),
  (9, 'Press banca', 'PB', 'Pecho', 'barra', false),
  (10, 'Press banca (mancuernas)', 'PBM', 'Pecho', 'mancuernas', false),
  (11, 'Press banca (multipower)', 'PBM', 'Pecho', 'multipower', false),
  (12, 'Press convergente (máquina)', 'PCM', 'Pecho', 'maquina', false),
  (13, 'Press de pecho (máquina)', 'PPM', 'Pecho', 'maquina', false),
  (14, 'Press declinado', 'PD', 'Pecho', 'barra', false),
  (15, 'Press declinado (mancuernas)', 'PDM', 'Pecho', 'mancuernas', false),
  (16, 'Press declinado (multipower)', 'PDM', 'Pecho', 'multipower', false),
  (17, 'Press inclinado', 'PI', 'Pecho', 'barra', false),
  (18, 'Press inclinado (mancuernas)', 'PIM', 'Pecho', 'mancuernas', false),
  (19, 'Press inclinado (multipower)', 'PIM', 'Pecho', 'multipower', false),
  (20, 'Press inclinado (máquina)', 'PIM', 'Pecho', 'maquina', false),
  (21, 'Pullover (mancuerna)', 'PM', 'Pecho', 'mancuernas', false),
  (22, 'Dominadas', 'DOM', 'Espalda', 'peso_corporal', true),
  (23, 'Jalón al pecho (máquina)', 'JPM', 'Espalda', 'maquina', false),
  (24, 'Jalón al pecho agarre neutro', 'JPN', 'Espalda', 'polea', false),
  (25, 'Jalón al pecho agarre prono', 'JPP', 'Espalda', 'polea', false),
  (26, 'Jalón al pecho agarre supino', 'JPS', 'Espalda', 'polea', false),
  (27, 'Keenan flaps', 'KF', 'Espalda', 'polea', false),
  (28, 'Pullover (polea)', 'PP', 'Espalda', 'polea', false),
  (29, 'Remo cerrado (polea)', 'RCP', 'Espalda', 'polea', false),
  (30, 'Remo en T agarre neutro', 'RTN', 'Espalda', 'barra', false),
  (31, 'Remo gironda (polea)', 'RGP', 'Espalda', 'polea', false),
  (32, 'Encogimientos (mancuernas)', 'EM', 'Espalda', 'mancuernas', false),
  (33, 'Encogimientos con barra', 'EB', 'Espalda', 'barra', false),
  (34, 'Kelso shrugs (multipower)', 'KSM', 'Espalda', 'multipower', false),
  (35, 'Kelso shrugs (máquina)', 'KSM', 'Espalda', 'maquina', false),
  (36, 'Kelso shrugs (polea)', 'KSP', 'Espalda', 'polea', false),
  (37, 'Remo abierto (máquina)', 'RAM', 'Espalda', 'maquina', false),
  (38, 'Remo abierto (polea)', 'RAP', 'Espalda', 'polea', false),
  (39, 'Remo con barra', 'RB', 'Espalda', 'barra', false),
  (40, 'Remo en T agarre prono', 'RTP', 'Espalda', 'barra', false),
  (41, 'Hiperextensiones', 'HIP', 'Espalda', 'peso_corporal', true),
  (42, 'Aperturas posteriores (polea)', 'APP', 'Hombros', 'polea', false),
  (43, 'Aperturas posteriores en peck deck', 'APP', 'Hombros', 'maquina', false),
  (44, 'Face pull', 'FP', 'Hombros', 'polea', false),
  (45, 'Pájaros (mancuernas)', 'PM', 'Hombros', 'mancuernas', false),
  (46, 'Elevaciones laterales (mancuernas)', 'ELM', 'Hombros', 'mancuernas', false),
  (47, 'Elevaciones laterales (máquina)', 'ELM', 'Hombros', 'maquina', false),
  (48, 'Elevaciones laterales (polea)', 'ELP', 'Hombros', 'polea', false),
  (49, 'Elevaciones laterales crucifix', 'ELC', 'Hombros', 'polea', false),
  (50, 'Press militar (barra)', 'PMB', 'Hombros', 'barra', false),
  (51, 'Press militar (mancuernas)', 'PMM', 'Hombros', 'mancuernas', false),
  (52, 'Press militar (multipower)', 'PMM', 'Hombros', 'multipower', false),
  (53, 'Press militar (máquina)', 'PMM', 'Hombros', 'maquina', false),
  (54, 'Curl (mancuernas)', 'CM', 'Brazos', 'mancuernas', false),
  (55, 'Curl (polea)', 'CP', 'Brazos', 'polea', false),
  (56, 'Curl bayesiano', 'CB', 'Brazos', 'polea', false),
  (57, 'Curl con barra Z', 'CBZ', 'Brazos', 'barra', false),
  (58, 'Curl de bíceps (máquina)', 'CBM', 'Brazos', 'maquina', false),
  (59, 'Curl inclinado', 'CI', 'Brazos', 'mancuernas', false),
  (60, 'Curl martillo', 'CM', 'Brazos', 'mancuernas', false),
  (61, 'Curl predicador (mancuerna)', 'CPM', 'Brazos', 'mancuernas', false),
  (62, 'Curl predicador (máquina)', 'CPM', 'Brazos', 'maquina', false),
  (63, 'Curl predicador con barra', 'CPB', 'Brazos', 'barra', false),
  (64, 'Curl recostado', 'CR', 'Brazos', 'polea', false),
  (65, 'Supinaciones (mancuerna)', 'SM', 'Brazos', 'mancuernas', false),
  (66, 'Curl inverso', 'CI', 'Brazos', 'barra', false),
  (67, 'Extensiones de tríceps con barra', 'ETB', 'Brazos', 'barra', false),
  (68, 'Extensión de tríceps agarre supino', 'ETS', 'Brazos', 'polea', false),
  (69, 'Extensión de tríceps con cuerda', 'ETC', 'Brazos', 'polea', false),
  (70, 'Extensión de tríceps con muñequera', 'ETM', 'Brazos', 'polea', false),
  (71, 'Extensión de tríceps katana', 'ETK', 'Brazos', 'polea', false),
  (72, 'Extensión de tríceps sobre la cabeza (polea)', 'ETC', 'Brazos', 'polea', false),
  (73, 'JM press', 'JP', 'Brazos', 'barra', false),
  (74, 'Tríceps copa (mancuerna)', 'TCM', 'Brazos', 'mancuernas', false),
  (75, 'Flexión de muñeca (mancuerna)', 'FMM', 'Antebrazos', 'mancuernas', false),
  (76, 'Flexión de muñeca (polea)', 'FMP', 'Antebrazos', 'polea', false),
  (77, 'Extensión de muñeca (mancuerna)', 'EMM', 'Antebrazos', 'mancuernas', false),
  (78, 'Extensión de muñeca (polea)', 'EMP', 'Antebrazos', 'polea', false),
  (79, 'Extensión de cuádriceps', 'EC', 'Piernas', 'maquina', false),
  (80, 'Pendulum squat', 'PS', 'Piernas', 'maquina', false),
  (81, 'Prensa 45°', 'P4', 'Piernas', 'maquina', false),
  (82, 'Prensa horizontal', 'PH', 'Piernas', 'maquina', false),
  (83, 'Sentadilla', 'SEN', 'Piernas', 'barra', false),
  (84, 'Sentadilla (multipower)', 'SM', 'Piernas', 'multipower', false),
  (85, 'Sentadilla búlgara', 'SB', 'Piernas', 'barra', false),
  (86, 'Sentadilla frontal', 'SF', 'Piernas', 'barra', false),
  (87, 'Sentadilla hack', 'SH', 'Piernas', 'maquina', false),
  (88, 'Sentadilla sissy', 'SS', 'Piernas', 'peso_corporal', true),
  (89, 'Buenos días', 'BD', 'Piernas', 'barra', false),
  (90, 'Curl femoral de pie', 'CFP', 'Piernas', 'maquina', false),
  (91, 'Curl femoral sentado', 'CFS', 'Piernas', 'maquina', false),
  (92, 'Curl femoral tumbado', 'CFT', 'Piernas', 'maquina', false),
  (93, 'Peso muerto', 'PM', 'Piernas', 'barra', false),
  (94, 'Peso muerto piernas rígidas', 'PMP', 'Piernas', 'barra', false),
  (95, 'Peso muerto rumano', 'PMR', 'Piernas', 'barra', false),
  (96, 'Abducción (máquina)', 'AM', 'Piernas', 'maquina', false),
  (97, 'Abducción de cadera (polea)', 'ACP', 'Piernas', 'polea', false),
  (98, 'Hip thrust', 'HT', 'Piernas', 'barra', false),
  (99, 'Hip thrust (multipower)', 'HTM', 'Piernas', 'multipower', false),
  (100, 'Hip thrust (máquina)', 'HTM', 'Piernas', 'maquina', false),
  (101, 'Hiperextensiones de cadera', 'HC', 'Piernas', 'peso_corporal', true),
  (102, 'Patada de glúteo (polea)', 'PGP', 'Piernas', 'polea', false),
  (103, 'Aducción (máquina)', 'AM', 'Piernas', 'maquina', false),
  (104, 'Elevación de talones de pie', 'ETP', 'Piernas', 'maquina', false),
  (105, 'Elevación de talones sentado', 'ETS', 'Piernas', 'maquina', false),
  (106, 'Elevación de puntas', 'EP', 'Piernas', 'peso_corporal', true),
  (107, 'Crunch (máquina)', 'CM', 'Core', 'maquina', false),
  (108, 'Crunch (polea)', 'CP', 'Core', 'polea', false),
  (109, 'Crunch declinado (mancuerna)', 'CDM', 'Core', 'mancuernas', false),
  (110, 'Dragon flag', 'DF', 'Core', 'peso_corporal', true),
  (111, 'Crunch diagonal (máquina)', 'CDM', 'Core', 'maquina', false),
  (112, 'Pallof press', 'PP', 'Core', 'polea', false),
  (113, 'Rotación (polea)', 'RP', 'Core', 'polea', false),
  (114, 'Protracciones escapulares', 'PE', 'Core', 'peso_corporal', true),
  (115, 'Elevaciones de pierna', 'EP', 'Core', 'peso_corporal', true),
  (116, 'Cuello (máquina)', 'CM', 'Cuello', 'maquina', false),
  (117, 'Extensión de cuello con lastre', 'ECL', 'Cuello', 'barra', false),
  (118, 'Flexión de cuello con lastre', 'FCL', 'Cuello', 'barra', false);

insert into public.catalogo_ejercicio_musculos (ejercicio_id, musculo_id, rol, factor, seccion_id) values
  (1, 1, 'principal', 1, 2),
  (1, 2, 'secundario', 0.25, null),
  (2, 1, 'principal', 1, 2),
  (2, 2, 'secundario', 0.25, null),
  (3, 1, 'principal', 1, 1),
  (3, 2, 'secundario', 0.25, null),
  (4, 1, 'principal', 1, 3),
  (4, 2, 'secundario', 0.25, null),
  (5, 2, 'principal', 1, null),
  (5, 1, 'secundario', 0.25, 1),
  (5, 3, 'secundario', 0.25, null),
  (6, 2, 'principal', 1, null),
  (6, 1, 'secundario', 0.25, 1),
  (6, 3, 'secundario', 0.25, null),
  (7, 2, 'principal', 1, null),
  (7, 1, 'secundario', 0.25, 1),
  (7, 3, 'secundario', 0.25, null),
  (8, 1, 'principal', 1, 3),
  (8, 13, 'secundario', 0.25, null),
  (8, 2, 'secundario', 0.25, null),
  (9, 1, 'principal', 1, 2),
  (9, 13, 'secundario', 0.25, null),
  (9, 2, 'secundario', 0.25, null),
  (10, 1, 'principal', 1, 2),
  (10, 13, 'secundario', 0.25, null),
  (10, 2, 'secundario', 0.25, null),
  (11, 1, 'principal', 1, 2),
  (11, 13, 'secundario', 0.25, null),
  (11, 2, 'secundario', 0.25, null),
  (12, 1, 'principal', 1, 2),
  (12, 13, 'secundario', 0.25, null),
  (12, 2, 'secundario', 0.25, null),
  (13, 1, 'principal', 1, 2),
  (13, 13, 'secundario', 0.25, null),
  (13, 2, 'secundario', 0.25, null),
  (14, 1, 'principal', 1, 3),
  (14, 13, 'secundario', 0.25, null),
  (14, 2, 'secundario', 0.25, null),
  (15, 1, 'principal', 1, 3),
  (15, 13, 'secundario', 0.25, null),
  (15, 2, 'secundario', 0.25, null),
  (16, 1, 'principal', 1, 3),
  (16, 13, 'secundario', 0.25, null),
  (16, 2, 'secundario', 0.25, null),
  (17, 1, 'principal', 1, 1),
  (17, 2, 'secundario', 0.25, null),
  (17, 13, 'secundario', 0.25, null),
  (18, 1, 'principal', 1, 1),
  (18, 2, 'secundario', 0.25, null),
  (18, 13, 'secundario', 0.25, null),
  (19, 1, 'principal', 1, 1),
  (19, 2, 'secundario', 0.25, null),
  (19, 13, 'secundario', 0.25, null),
  (20, 1, 'principal', 1, 1),
  (20, 2, 'secundario', 0.25, null),
  (20, 13, 'secundario', 0.25, null),
  (21, 1, 'principal', 1, null),
  (21, 5, 'secundario', 0.25, null),
  (21, 18, 'secundario', 0.25, null),
  (22, 5, 'principal', 1, null),
  (22, 6, 'principal', 1, null),
  (22, 10, 'secundario', 0.25, null),
  (22, 11, 'secundario', 0.25, null),
  (23, 5, 'principal', 1, null),
  (23, 6, 'principal', 1, null),
  (23, 10, 'secundario', 0.25, null),
  (23, 11, 'secundario', 0.25, null),
  (24, 5, 'principal', 1, null),
  (24, 6, 'principal', 1, null),
  (24, 10, 'secundario', 0.25, null),
  (24, 11, 'secundario', 0.25, null),
  (24, 12, 'secundario', 0.25, null),
  (25, 5, 'principal', 1, null),
  (25, 6, 'principal', 1, null),
  (25, 10, 'secundario', 0.25, null),
  (25, 11, 'secundario', 0.25, null),
  (25, 12, 'secundario', 0.25, null),
  (26, 5, 'principal', 1, null),
  (26, 6, 'principal', 1, null),
  (26, 10, 'principal', 1, null),
  (26, 11, 'secundario', 0.25, null),
  (27, 5, 'principal', 1, null),
  (27, 6, 'principal', 1, null),
  (28, 5, 'principal', 1, null),
  (28, 6, 'principal', 1, null),
  (28, 13, 'secundario', 0.25, null),
  (29, 5, 'principal', 1, null),
  (29, 6, 'principal', 1, null),
  (29, 8, 'secundario', 0.25, null),
  (29, 7, 'secundario', 0.25, 5),
  (29, 4, 'secundario', 0.25, null),
  (29, 10, 'secundario', 0.25, null),
  (30, 5, 'principal', 1, null),
  (30, 6, 'principal', 1, null),
  (30, 8, 'secundario', 0.25, null),
  (30, 7, 'secundario', 0.25, 5),
  (30, 4, 'secundario', 0.25, null),
  (30, 10, 'secundario', 0.25, null),
  (31, 5, 'principal', 1, null),
  (31, 6, 'principal', 1, null),
  (31, 8, 'secundario', 0.25, null),
  (31, 7, 'secundario', 0.25, 5),
  (31, 4, 'secundario', 0.25, null),
  (31, 10, 'secundario', 0.25, null),
  (32, 7, 'principal', 1, 4),
  (32, 8, 'principal', 1, null),
  (33, 7, 'principal', 1, 4),
  (33, 8, 'principal', 1, null),
  (34, 7, 'principal', 1, 5),
  (34, 8, 'principal', 1, null),
  (35, 7, 'principal', 1, 5),
  (35, 8, 'principal', 1, null),
  (36, 7, 'principal', 1, 5),
  (36, 8, 'principal', 1, null),
  (37, 7, 'principal', 1, 5),
  (37, 8, 'principal', 1, null),
  (37, 4, 'secundario', 0.25, null),
  (37, 5, 'secundario', 0.25, null),
  (37, 10, 'secundario', 0.25, null),
  (38, 7, 'principal', 1, 5),
  (38, 8, 'principal', 1, null),
  (38, 4, 'secundario', 0.25, null),
  (38, 5, 'secundario', 0.25, null),
  (38, 10, 'secundario', 0.25, null),
  (39, 7, 'principal', 1, 5),
  (39, 8, 'principal', 1, null),
  (39, 5, 'secundario', 0.25, null),
  (39, 4, 'secundario', 0.25, null),
  (39, 10, 'secundario', 0.25, null),
  (39, 9, 'secundario', 0.25, null),
  (40, 7, 'principal', 1, 5),
  (40, 8, 'principal', 1, null),
  (40, 4, 'secundario', 0.25, null),
  (40, 5, 'secundario', 0.25, null),
  (40, 10, 'secundario', 0.25, null),
  (41, 9, 'principal', 1, null),
  (41, 22, 'secundario', 0.25, null),
  (41, 21, 'secundario', 0.25, null),
  (42, 4, 'principal', 1, null),
  (42, 8, 'secundario', 0.25, null),
  (42, 7, 'secundario', 0.25, null),
  (43, 4, 'principal', 1, null),
  (43, 8, 'secundario', 0.25, null),
  (43, 7, 'secundario', 0.25, null),
  (44, 4, 'principal', 1, null),
  (44, 8, 'secundario', 0.25, null),
  (44, 7, 'secundario', 0.25, null),
  (45, 4, 'principal', 1, null),
  (45, 8, 'secundario', 0.25, null),
  (45, 7, 'secundario', 0.25, null),
  (46, 3, 'principal', 1, null),
  (46, 7, 'secundario', 0.25, null),
  (47, 3, 'principal', 1, null),
  (47, 7, 'secundario', 0.25, null),
  (48, 3, 'principal', 1, null),
  (48, 7, 'secundario', 0.25, null),
  (49, 3, 'principal', 1, null),
  (49, 7, 'secundario', 0.25, null),
  (50, 2, 'principal', 1, null),
  (50, 3, 'secundario', 0.25, null),
  (50, 13, 'secundario', 0.25, null),
  (51, 2, 'principal', 1, null),
  (51, 3, 'secundario', 0.25, null),
  (51, 13, 'secundario', 0.25, null),
  (52, 2, 'principal', 1, null),
  (52, 3, 'secundario', 0.25, null),
  (52, 13, 'secundario', 0.25, null),
  (53, 2, 'principal', 1, null),
  (53, 3, 'secundario', 0.25, null),
  (53, 13, 'secundario', 0.25, null),
  (54, 10, 'principal', 1, null),
  (54, 11, 'secundario', 0.25, null),
  (54, 12, 'secundario', 0.25, null),
  (55, 10, 'principal', 1, null),
  (55, 11, 'secundario', 0.25, null),
  (55, 12, 'secundario', 0.25, null),
  (56, 10, 'principal', 1, 7),
  (56, 11, 'secundario', 0.25, null),
  (56, 12, 'secundario', 0.25, null),
  (57, 10, 'principal', 1, null),
  (57, 11, 'secundario', 0.25, null),
  (57, 12, 'secundario', 0.25, null),
  (58, 10, 'principal', 1, null),
  (58, 11, 'secundario', 0.25, null),
  (58, 12, 'secundario', 0.25, null),
  (59, 10, 'principal', 1, 7),
  (59, 11, 'secundario', 0.25, null),
  (59, 12, 'secundario', 0.25, null),
  (60, 10, 'principal', 1, null),
  (60, 11, 'principal', 1, null),
  (60, 12, 'principal', 1, null),
  (61, 10, 'principal', 1, 8),
  (61, 11, 'principal', 1, null),
  (61, 12, 'secundario', 0.25, null),
  (62, 10, 'principal', 1, 8),
  (62, 11, 'principal', 1, null),
  (62, 12, 'secundario', 0.25, null),
  (63, 10, 'principal', 1, 8),
  (63, 11, 'principal', 1, null),
  (63, 12, 'secundario', 0.25, null),
  (64, 10, 'principal', 1, null),
  (64, 11, 'secundario', 0.25, null),
  (64, 12, 'secundario', 0.25, null),
  (65, 10, 'principal', 1, null),
  (66, 11, 'principal', 1, null),
  (66, 12, 'principal', 1, null),
  (66, 10, 'secundario', 0.25, null),
  (66, 15, 'secundario', 0.25, null),
  (67, 13, 'principal', 1, null),
  (68, 13, 'principal', 1, 10),
  (69, 13, 'principal', 1, 10),
  (70, 13, 'principal', 1, 10),
  (71, 13, 'principal', 1, 9),
  (72, 13, 'principal', 1, 9),
  (73, 13, 'principal', 1, null),
  (73, 1, 'secundario', 0.25, 2),
  (73, 2, 'secundario', 0.25, null),
  (74, 13, 'principal', 1, 9),
  (75, 14, 'principal', 1, null),
  (76, 14, 'principal', 1, null),
  (77, 15, 'principal', 1, null),
  (78, 15, 'principal', 1, null),
  (79, 20, 'principal', 1, 12),
  (80, 20, 'principal', 1, null),
  (80, 22, 'secundario', 0.25, null),
  (80, 23, 'secundario', 0.25, null),
  (81, 20, 'principal', 1, null),
  (81, 22, 'secundario', 0.25, null),
  (81, 23, 'secundario', 0.25, null),
  (82, 20, 'principal', 1, null),
  (82, 22, 'secundario', 0.25, null),
  (82, 23, 'secundario', 0.25, null),
  (83, 20, 'principal', 1, null),
  (83, 22, 'secundario', 0.25, null),
  (83, 23, 'secundario', 0.25, null),
  (83, 9, 'secundario', 0.25, null),
  (84, 20, 'principal', 1, null),
  (84, 22, 'secundario', 0.25, null),
  (84, 23, 'secundario', 0.25, null),
  (85, 20, 'principal', 1, null),
  (85, 22, 'secundario', 0.25, null),
  (85, 23, 'secundario', 0.25, null),
  (86, 20, 'principal', 1, null),
  (86, 22, 'secundario', 0.25, null),
  (86, 9, 'secundario', 0.25, null),
  (87, 20, 'principal', 1, null),
  (87, 22, 'secundario', 0.25, null),
  (87, 23, 'secundario', 0.25, null),
  (88, 20, 'principal', 1, 12),
  (89, 21, 'principal', 1, null),
  (89, 22, 'secundario', 0.25, null),
  (89, 9, 'secundario', 0.25, null),
  (90, 21, 'principal', 1, null),
  (91, 21, 'principal', 1, null),
  (92, 21, 'principal', 1, null),
  (93, 21, 'principal', 1, null),
  (93, 22, 'secundario', 0.25, null),
  (93, 9, 'secundario', 0.25, null),
  (93, 20, 'secundario', 0.25, null),
  (93, 7, 'secundario', 0.25, null),
  (94, 21, 'principal', 1, null),
  (94, 22, 'secundario', 0.25, null),
  (94, 9, 'secundario', 0.25, null),
  (95, 21, 'principal', 1, null),
  (95, 22, 'secundario', 0.25, null),
  (95, 9, 'secundario', 0.25, null),
  (96, 22, 'principal', 1, 20),
  (97, 22, 'principal', 1, 20),
  (98, 22, 'principal', 1, 19),
  (98, 21, 'secundario', 0.25, null),
  (99, 22, 'principal', 1, 19),
  (99, 21, 'secundario', 0.25, null),
  (100, 22, 'principal', 1, 19),
  (100, 21, 'secundario', 0.25, null),
  (101, 22, 'principal', 1, null),
  (101, 21, 'principal', 1, null),
  (101, 9, 'secundario', 0.25, null),
  (102, 22, 'principal', 1, 19),
  (102, 21, 'secundario', 0.25, null),
  (103, 23, 'principal', 1, null),
  (104, 24, 'principal', 1, 21),
  (105, 24, 'principal', 1, 22),
  (106, 25, 'principal', 1, null),
  (107, 16, 'principal', 1, 23),
  (107, 17, 'secundario', 0.25, null),
  (108, 16, 'principal', 1, 23),
  (108, 17, 'secundario', 0.25, null),
  (109, 16, 'principal', 1, 23),
  (109, 17, 'secundario', 0.25, null),
  (110, 16, 'principal', 1, 24),
  (110, 17, 'secundario', 0.25, null),
  (110, 19, 'secundario', 0.25, null),
  (111, 17, 'principal', 1, null),
  (111, 16, 'secundario', 0.25, 23),
  (112, 17, 'principal', 1, null),
  (112, 16, 'secundario', 0.25, null),
  (113, 17, 'principal', 1, null),
  (113, 16, 'secundario', 0.25, null),
  (114, 18, 'principal', 1, null),
  (115, 19, 'principal', 1, null),
  (115, 16, 'secundario', 0.25, 24),
  (116, 26, 'principal', 1, null),
  (117, 26, 'principal', 1, null),
  (117, 7, 'secundario', 0.25, null),
  (118, 26, 'principal', 1, null);

-- =====================================================================
-- 4. Alta de usuario: al registrarte se crean tus ajustes (objetivo general
--    de 8 series por músculo) y tu copia editable de los 118 ejercicios
-- =====================================================================

create or replace function public.preparar_usuario(p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.perfiles (user_id) values (p_user)
  on conflict (user_id) do nothing;

  -- Copia de la biblioteca (solo los ejercicios que aún no tenga)
  with nuevos as (
    insert into public.ejercicios (user_id, catalogo_id, nombre, siglas, grupo, tipo_carga, peso_corporal)
    select p_user, c.id, c.nombre, c.siglas, c.grupo, c.tipo_carga, c.peso_corporal
    from public.catalogo_ejercicios c
    where not exists (select 1 from public.ejercicios e where e.user_id = p_user and e.catalogo_id = c.id)
    returning id, catalogo_id
  )
  insert into public.ejercicio_musculos (user_id, ejercicio_id, musculo_id, rol, factor, seccion_id)
  select p_user, n.id, cm.musculo_id, cm.rol, cm.factor, cm.seccion_id
  from nuevos n
  join public.catalogo_ejercicio_musculos cm on cm.ejercicio_id = n.catalogo_id;
end $$;

create or replace function public.al_crear_usuario()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.preparar_usuario(new.id);
  return new;
end $$;

create trigger crear_datos_iniciales
after insert on auth.users
for each row execute function public.al_crear_usuario();

-- Si ya te habías registrado antes de ejecutar este script, prepara tus datos:
select public.preparar_usuario(id) from auth.users;

-- =====================================================================
-- 5. Vistas de métricas (se calculan al consultarlas; no ocupan espacio)
--    security_invoker = true: cada vista respeta la seguridad del apartado 2
-- =====================================================================
-- Reglas
--   · Solo cuentan los entrenos completos y no borrados.
--   · Carga de una serie: kg; si el ejercicio es de peso corporal,
--     tu peso de ese día + kg (lastre; negativo si es asistido).
--   · Contribución a un músculo: 1 si es principal; su factor (0,25 por
--     defecto) si es secundario; 0 si el ejercicio tiene las indirectas apagadas.
--   · Series: cuentan las series normales; el dropset no suma serie,
--     pero sí reps y tonelaje.
--   · 1RM estimado (Epley con RIR): carga × (1 + (reps + RIR) / 30).
--   · Unilateral: la serie se apunta de un lado, así que el tonelaje ya
--     cuenta un solo lado.

-- 5.1 Cada serie con su carga y su 1RM estimado
create or replace view public.v_series_detalle
with (security_invoker = true) as
select
  s.id                         as serie_id,
  s.user_id,
  e.id                         as entreno_id,
  e.fecha,
  date_trunc('week', e.fecha)::date as semana,     -- lunes de esa semana
  ee.ejercicio_id,
  s.orden,
  (s.serie_padre_id is not null) as es_dropset,
  case when ej.peso_corporal then coalesce(s.peso_corporal_kg, 0) + s.kg else s.kg end as carga,
  s.reps,
  s.rir,
  case when s.rir is not null and s.reps > 0
       then round((case when ej.peso_corporal then coalesce(s.peso_corporal_kg, 0) + s.kg else s.kg end)
                  * (1 + (s.reps + s.rir) / 30.0), 1)
  end                          as rm_estimado
from public.series s
join public.entreno_ejercicios ee on ee.id = s.entreno_ejercicio_id and ee.borrado is null
join public.entrenos e           on e.id = ee.entreno_id and e.borrado is null and e.tipo = 'completo'
join public.ejercicios ej        on ej.id = ee.ejercicio_id
where s.borrado is null;

-- 5.2 Contribución de cada ejercicio a cada músculo
create or replace view public.v_contribucion
with (security_invoker = true) as
select
  em.user_id,
  em.ejercicio_id,
  em.musculo_id,
  em.seccion_id,
  em.rol,
  case when em.rol = 'principal' then 1
       when ej.contar_indirectas then em.factor
       else 0 end::numeric       as factor
from public.ejercicio_musculos em
join public.ejercicios ej on ej.id = em.ejercicio_id
where em.borrado is null;

-- 5.3 Volumen semanal por músculo: series, reps y tonelaje
create or replace view public.v_volumen_musculo_semana
with (security_invoker = true) as
select
  d.user_id,
  d.semana,
  c.musculo_id,
  sum(case when d.es_dropset then 0 else c.factor end)          as series,
  sum(d.reps * c.factor)                                         as reps,
  round(sum(d.carga * d.reps * c.factor), 1)                     as tonelaje
from public.v_series_detalle d
join public.v_contribucion c on c.ejercicio_id = d.ejercicio_id
where c.factor > 0
group by d.user_id, d.semana, c.musculo_id;

-- 5.4 Lo mismo por sección del músculo (pectoral superior, cabeza larga...)
create or replace view public.v_volumen_seccion_semana
with (security_invoker = true) as
select
  d.user_id,
  d.semana,
  c.musculo_id,
  c.seccion_id,
  sum(case when d.es_dropset then 0 else c.factor end)          as series
from public.v_series_detalle d
join public.v_contribucion c on c.ejercicio_id = d.ejercicio_id
where c.factor > 0 and c.seccion_id is not null
group by d.user_id, d.semana, c.musculo_id, c.seccion_id;

-- 5.5 Resumen de cada ejercicio en cada entreno (historial y sugerencias)
create or replace view public.v_ejercicio_sesion
with (security_invoker = true) as
select
  d.user_id,
  d.ejercicio_id,
  d.entreno_id,
  d.fecha,
  count(*) filter (where not d.es_dropset)                       as series,
  sum(d.reps)                                                    as reps,
  round(sum(d.carga * d.reps), 1)                                as tonelaje,
  max(d.carga) filter (where not d.es_dropset)                   as carga_maxima,
  max(d.rm_estimado)                                             as mejor_rm
from public.v_series_detalle d
group by d.user_id, d.ejercicio_id, d.entreno_id, d.fecha;

-- 5.6 1RM medio semanal por músculo: el mejor 1RM de cada ejercicio que lo
--     trabaja esa semana, promediado con su contribución como peso
create or replace view public.v_rm_medio_musculo_semana
with (security_invoker = true) as
with mejor as (
  select user_id, semana, ejercicio_id, max(rm_estimado) as rm
  from public.v_series_detalle
  where rm_estimado is not null
  group by user_id, semana, ejercicio_id
)
select
  m.user_id,
  m.semana,
  c.musculo_id,
  round(sum(m.rm * c.factor) / sum(c.factor), 1)                 as rm_medio
from mejor m
join public.v_contribucion c on c.ejercicio_id = m.ejercicio_id
where c.factor > 0
group by m.user_id, m.semana, c.musculo_id;

-- 5.7 Resumen de cada entreno (calendario y resumen final)
create or replace view public.v_resumen_entreno
with (security_invoker = true) as
select
  e.id as entreno_id,
  e.user_id,
  e.fecha,
  e.nombre,
  e.tipo,
  e.calidad,
  e.dificultad,
  e.fin - e.inicio                                               as duracion,
  count(distinct d.ejercicio_id)                                 as ejercicios,
  count(d.serie_id) filter (where not d.es_dropset)              as series,
  coalesce(sum(d.reps), 0)                                       as reps,
  coalesce(round(sum(d.carga * d.reps), 1), 0)                   as tonelaje
from public.entrenos e
left join public.v_series_detalle d on d.entreno_id = e.id
where e.borrado is null
group by e.id;

-- 5.8 Objetivo de cada músculo: el personalizado o, si no hay, el general
create or replace view public.v_objetivo_musculo
with (security_invoker = true) as
select
  p.user_id,
  m.id                                         as musculo_id,
  coalesce(o.series, p.objetivo_series)        as series,
  (o.series is not null)                       as personalizado
from public.perfiles p
cross join public.musculos m
left join public.objetivos_musculo o on o.user_id = p.user_id and o.musculo_id = m.id and o.borrado is null;


-- ===================== 06_mejoras.sql =====================
-- Mejoras de diciembre de 2026: ajustes nuevos del perfil, siglas de 4 letras y
-- protección de los ejercicios de la biblioteca base.

alter table public.ejercicios alter column siglas type varchar(4);

alter table public.perfiles
  add column if not exists objetivo_semanal smallint not null default 4 check (objetivo_semanal between 1 and 7),
  add column if not exists sug_reps_min smallint not null default 8 check (sug_reps_min between 1 and 49),
  add column if not exists sug_reps_max smallint not null default 14 check (sug_reps_max between 2 and 50),
  add column if not exists sug_subir text not null default 'primera' check (sug_subir in ('primera','todas')),
  add column if not exists sug_bajar smallint not null default 0 check (sug_bajar between 0 and 2),
  add column if not exists estanc_sesiones smallint not null default 3 check (estanc_sesiones between 2 and 6),
  add column if not exists estanc_metrica text not null default 'rm' check (estanc_metrica in ('rm','carga','tonelaje')),
  add column if not exists estanc_minimo numeric(4,1) not null default 0 check (estanc_minimo between 0 and 10);

-- Los ejercicios que vienen de la biblioteca base no se pueden marcar como borrados
create or replace function public.proteger_catalogo() returns trigger
language plpgsql as $$
begin
  if new.borrado is not null and old.borrado is null and old.catalogo_id is not null then
    raise exception 'Los ejercicios de la biblioteca base no se pueden borrar';
  end if;
  return new;
end $$;

drop trigger if exists proteger_catalogo on public.ejercicios;
create trigger proteger_catalogo before update on public.ejercicios
  for each row execute function public.proteger_catalogo();

notify pgrst, 'reload schema';


-- ===================== 07_ocultos_predefinidas.sql =====================
-- Músculos ocultos y opción de mostrar las rutinas predefinidas
alter table public.perfiles
  add column if not exists musculos_ocultos smallint[] not null default '{}',
  add column if not exists mostrar_predefinidas boolean not null default true;

notify pgrst, 'reload schema';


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

-- 09 · RIR objetivo propio de cada ejercicio (null = el general del perfil)
alter table public.ejercicios
  add column if not exists rir_objetivo smallint check (rir_objetivo between 0 and 5);

notify pgrst, 'reload schema';

-- 10 · Jalón abierto y jalón cerrado en el catálogo, y copia a las cuentas que ya existen
insert into public.catalogo_ejercicios (id, nombre, siglas, grupo, tipo_carga, peso_corporal) values
  (151, 'Jalón abierto (polea)', 'JAP', 'Espalda', 'polea', false),
  (152, 'Jalón cerrado (polea)', 'JCP', 'Espalda', 'polea', false)
on conflict (id) do nothing;

insert into public.catalogo_ejercicio_musculos (ejercicio_id, musculo_id, rol, factor, seccion_id) values
  (151, 5, 'principal', 1, null), (151, 6, 'principal', 1, null),
  (151, 10, 'secundario', 0.25, null), (151, 11, 'secundario', 0.25, null), (151, 12, 'secundario', 0.25, null),
  (152, 5, 'principal', 1, null), (152, 6, 'principal', 1, null),
  (152, 10, 'secundario', 0.25, null), (152, 11, 'secundario', 0.25, null), (152, 12, 'secundario', 0.25, null)
on conflict (ejercicio_id, musculo_id) do nothing;

with nuevos as (
  insert into public.ejercicios (user_id, catalogo_id, nombre, siglas, grupo, tipo_carga, peso_corporal)
  select u.id, c.id, c.nombre, c.siglas, c.grupo, c.tipo_carga, c.peso_corporal
  from auth.users u
  cross join public.catalogo_ejercicios c
  where c.id in (151, 152)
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

-- 11 · Topes para que no se puedan guardar valores imposibles (25.000 kg, 500 repeticiones…).
-- «not valid»: se aplican a todo lo que se guarde desde ahora sin revisar lo que ya hay.
alter table public.series
  add constraint series_kg_rango check (kg between -300 and 1000) not valid,
  add constraint series_reps_rango check (reps between 0 and 100) not valid,
  add constraint series_peso_corporal_rango check (peso_corporal_kg is null or peso_corporal_kg between 20 and 400) not valid;

alter table public.registros_corporales
  add constraint registros_valor_rango check (
    (tipo = 'peso' and valor between 20 and 400)
    or (tipo <> 'peso' and unidad = 'cm' and valor between 1 and 300)
    or (tipo <> 'peso' and unidad = '%' and valor between 1 and 70)
  ) not valid;

notify pgrst, 'reload schema';

-- 12 · Avisos del asesor de seguridad de Supabase
-- preparar_usuario y al_crear_usuario solo se usan desde el disparador de alta de usuarios:
-- nadie debe poder llamarlas desde fuera (con preparar_usuario podría tocarse la cuenta de otro).
revoke execute on function public.preparar_usuario(uuid) from public, anon, authenticated;
revoke execute on function public.al_crear_usuario() from public, anon, authenticated;
-- Funciones de disparadores con la ruta de búsqueda fija
alter function public.marcar_actualizado() set search_path = '';
alter function public.proteger_catalogo() set search_path = '';


-- ===================== 13_v11.sql =====================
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


-- ===================== 14_avisos.sql =====================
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
