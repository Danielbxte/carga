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
