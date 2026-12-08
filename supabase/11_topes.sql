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
