-- Músculos ocultos y opción de mostrar las rutinas predefinidas
alter table public.perfiles
  add column if not exists musculos_ocultos smallint[] not null default '{}',
  add column if not exists mostrar_predefinidas boolean not null default true;

notify pgrst, 'reload schema';
