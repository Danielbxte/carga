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

export async function añadirALaRutina(rutinaId: string, ejercicioId: string, lineas: RutinaEjercicio[]): Promise<void> {
  await guardar('rutina_ejercicios', [{ id: nuevoId(), rutina_id: rutinaId, ejercicio_id: ejercicioId, orden: lineas.length }]);
}

export async function quitarDeLaRutina(linea: RutinaEjercicio): Promise<void> {
  await borrar('rutina_ejercicios', [linea.id]);
}

export async function ordenarLineas(lineas: RutinaEjercicio[]): Promise<void> {
  await guardar('rutina_ejercicios', lineas.map((l, orden) => ({ ...l, orden })));
}
