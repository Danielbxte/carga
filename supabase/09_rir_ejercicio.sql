-- 09 · RIR objetivo propio de cada ejercicio (null = el general del perfil)
alter table public.ejercicios
  add column if not exists rir_objetivo smallint check (rir_objetivo between 0 and 5);

notify pgrst, 'reload schema';
