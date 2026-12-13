import type { Table } from 'dexie';
import { db, type NombreTabla } from './db.ts';
import { usuarioActual } from './sesion.ts';
import { pedirSincronizacion } from './sincronizacion.ts';
import { EJERCICIOS, EJERCICIO_MUSCULOS, MUSCULOS, SECCIONES } from './catalogo.ts';
import type { Perfil } from './filas.ts';

export const ahora = () => new Date().toISOString();
export const nuevoId = () => crypto.randomUUID();

/** Marca una fila como tuya, cambiada ahora y pendiente de subir. */
export function sellar<T extends object>(fila: T): T & { user_id: string; actualizado: string; _pendiente: 1 } {
  return { ...fila, user_id: usuarioActual(), actualizado: ahora(), _pendiente: 1 };
}

/** Guarda (crea o sustituye) filas y programa la sincronización. */
export async function guardar<T extends object>(tabla: NombreTabla, filas: T[]): Promise<void> {
  if (filas.length === 0) return;
  await (db.table(tabla) as Table<object, unknown>).bulkPut(filas.map(sellar));
  pedirSincronizacion();
}

/** Borrado lógico: la fila queda marcada para que la sincronización lo sepa. */
export async function borrar(tabla: NombreTabla, claves: unknown[]): Promise<void> {
  const t = db.table(tabla) as Table<Record<string, unknown>, unknown>;
  await db.transaction('rw', t, async () => {
    for (const clave of claves) {
      const fila = await t.get(clave as never);
      if (fila) await t.put(sellar({ ...fila, borrado: ahora() }));
    }
  });
  pedirSincronizacion();
}

/** Cambia ajustes del perfil (descanso, objetivos, interruptores…). */
export async function cambiarPerfil(perfil: Perfil, cambios: Partial<Perfil>): Promise<void> {
  const { _pendiente, actualizado, user_id, ...resto } = { ...perfil, ...cambios };
  void _pendiente; void actualizado; void user_id;
  await guardar('perfiles', [resto]);
}

export const PERFIL_INICIAL: Omit<Perfil, 'user_id' | 'actualizado'> = {
  descanso_seg: 180,
  rir_objetivo: 1,
  sugerencias: true,
  aviso_estancamiento: true,
  pantalla_encendida: true,
  objetivo_series: 8,
  musculos_radar: [1, 5, 3, 10, 13, 20, 21, 22],
  objetivo_semanal: 4,
  sug_reps_min: 8,
  sug_reps_max: 14,
  sug_subir: 'primera',
  sug_bajar: 0,
  estanc_sesiones: 3,
  estanc_metrica: 'rm',
  estanc_minimo: 0,
  musculos_ocultos: [],
  mostrar_predefinidas: true,
  unidad: 'kg',
};

/**
 * Sin Supabase: rellena el móvil con el catálogo, tu perfil y tu copia de los 118 ejercicios
 * (lo mismo que hace el alta de usuario en la base de datos).
 */
export async function prepararSoloMovil(): Promise<void> {
  if ((await db.ejercicios.count()) > 0) return;
  const idPorCatalogo = new Map(EJERCICIOS.map(([id]) => [id, nuevoId()]));
  await db.transaction('rw', [db.musculos, db.secciones, db.perfiles, db.ejercicios, db.ejercicio_musculos], async () => {
    await db.musculos.bulkPut(MUSCULOS);
    await db.secciones.bulkPut(SECCIONES);
    await db.perfiles.put(sellar(PERFIL_INICIAL) as Perfil);
    await db.ejercicios.bulkPut(EJERCICIOS.map(([id, nombre, siglas, grupo, tipo_carga, peso_corporal]) => sellar({
      id: idPorCatalogo.get(id)!, catalogo_id: id, nombre, siglas, grupo, tipo_carga, peso_corporal,
      unilateral: false, contar_indirectas: true, reps_min: 8, reps_max: 14, descanso_seg: null, rir_objetivo: null, nota: null,
    })));
    await db.ejercicio_musculos.bulkPut(EJERCICIO_MUSCULOS.map(([ej, musculo_id, rol, factor, seccion_id]) => sellar({
      ejercicio_id: idPorCatalogo.get(ej)!, musculo_id, rol, factor, seccion_id,
    })));
  });
}
