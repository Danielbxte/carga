-- 12 · Avisos del asesor de seguridad de Supabase
-- preparar_usuario y al_crear_usuario solo se usan desde el disparador de alta de usuarios:
-- nadie debe poder llamarlas desde fuera (con preparar_usuario podría tocarse la cuenta de otro).
revoke execute on function public.preparar_usuario(uuid) from public, anon, authenticated;
revoke execute on function public.al_crear_usuario() from public, anon, authenticated;
-- Funciones de disparadores con la ruta de búsqueda fija
alter function public.marcar_actualizado() set search_path = '';
alter function public.proteger_catalogo() set search_path = '';
