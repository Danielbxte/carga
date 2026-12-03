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
