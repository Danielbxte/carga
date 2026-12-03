import { borrar, db, guardar, nuevoId, type Rutina, type RutinaEjercicio } from '../../datos/index.ts';

/** Acciones de las rutinas: crear, renombrar, ordenar, borrar y editar sus ejercicios. */

const vivo = <T extends { borrado?: string | null }>(f: T) => !f.borrado;

/** Siguiente código libre: A1, B1… Z1, y después A2, B2… */
function siguienteCodigo(usados: Set<string>): string {
  for (let n = 1; n < 10; n++) {
    for (const letra of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') if (!usados.has(`${letra}${n}`)) return `${letra}${n}`;
  }
  return 'X';
}

export async function crearRutina(): Promise<string> {
  const rutinas = (await db.rutinas.toArray()).filter(vivo);
  const id = nuevoId();
  await guardar('rutinas', [{ id, codigo: siguienteCodigo(new Set(rutinas.map((r) => r.codigo))), nombre: 'Nueva rutina', orden: rutinas.length }]);
  return id;
}

export async function cambiarRutina(rutina: Rutina, cambios: Partial<Pick<Rutina, 'nombre' | 'codigo'>>): Promise<void> {
  const nombre = (cambios.nombre ?? rutina.nombre).trim() || rutina.nombre;
  const codigo = (cambios.codigo ?? rutina.codigo).trim().toUpperCase().slice(0, 4) || rutina.codigo;
  if (nombre === rutina.nombre && codigo === rutina.codigo) return;
  await guardar('rutinas', [{ ...rutina, nombre, codigo }]);
}

export async function ordenarRutinas(rutinas: Rutina[]): Promise<void> {
  await guardar('rutinas', rutinas.map((r, orden) => ({ ...r, orden })));
}

export async function borrarRutina(id: string): Promise<void> {
  const lineas = await db.rutina_ejercicios.where('rutina_id').equals(id).toArray();
  await borrar('rutina_ejercicios', lineas.map((l) => l.id));
  await borrar('rutinas', [id]);
}

/** Añade los ejercicios al final de la rutina, en el orden en que se eligieron. */
export async function añadirALaRutina(rutinaId: string, ejercicioIds: string[], lineas: RutinaEjercicio[]): Promise<void> {
  await guardar('rutina_ejercicios', ejercicioIds.map((ejercicio_id, i) => ({ id: nuevoId(), rutina_id: rutinaId, ejercicio_id, orden: lineas.length + i, series: null })));
}

/** Series planificadas para un ejercicio de la rutina (null = las de la última vez). */
export async function cambiarSeries(linea: RutinaEjercicio, series: number | null): Promise<void> {
  const { _pendiente, actualizado, user_id, ...resto } = linea;
  void _pendiente; void actualizado; void user_id;
  await guardar('rutina_ejercicios', [{ ...resto, series }]);
}

export async function quitarDeLaRutina(linea: RutinaEjercicio): Promise<void> {
  await borrar('rutina_ejercicios', [linea.id]);
}

export async function ordenarLineas(lineas: RutinaEjercicio[]): Promise<void> {
  await guardar('rutina_ejercicios', lineas.map((l, orden) => ({ ...l, orden })));
}

/**
 * Guarda un entreno libre como rutina tuya: mismos ejercicios, en el mismo orden y con las series que hiciste
 * (sin contar los dropsets). El entreno queda enlazado a la rutina para compararlo la próxima vez. Devuelve el id.
 */
export async function rutinaDesdeEntreno(entrenoId: string, nombre: string): Promise<string> {
  const entreno = await db.entrenos.get(entrenoId);
  if (!entreno) throw new Error('No se encontró el entrenamiento.');
  const ejercicios = (await db.entreno_ejercicios.where('entreno_id').equals(entrenoId).toArray()).filter(vivo).sort((a, b) => a.orden - b.orden);
  const series = (await db.series.toArray()).filter((s) => vivo(s) && !s.serie_padre_id);
  const rutinas = (await db.rutinas.toArray()).filter(vivo);
  const id = nuevoId();
  await guardar('rutinas', [{ id, codigo: siguienteCodigo(new Set(rutinas.map((r) => r.codigo))), nombre: nombre.trim() || entreno.nombre, orden: rutinas.length }]);
  await guardar('rutina_ejercicios', ejercicios.map((e, orden) => ({
    id: nuevoId(), rutina_id: id, ejercicio_id: e.ejercicio_id, orden,
    series: series.filter((s) => s.entreno_ejercicio_id === e.id).length || null,
  })));
  await guardar('entrenos', [{ ...entreno, rutina_id: id }]);
  return id;
}
