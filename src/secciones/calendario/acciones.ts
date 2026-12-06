import { borrar, db, guardar, nuevoId, type Rutina } from '../../datos/index.ts';

/**
 * Marca a mano que entrenaste un día que no apuntaste.
 * Es un entreno sin ejercicios, así que no cuenta en ninguna métrica.
 */
export async function marcarParcial(fecha: string, rutina: Rutina | null): Promise<void> {
  await guardar('entrenos', [{
    id: nuevoId(), rutina_id: rutina?.id ?? null, nombre: rutina?.nombre ?? 'Entrenamiento libre', fecha,
    inicio: null, fin: null, tipo: 'parcial', calidad: null, dificultad: null,
  }]);
}

export async function quitarParcial(id: string): Promise<void> {
  await borrar('entrenos', [id]);
}

/**
 * Planifica qué entrenar un día (una rutina tuya o una predefinida), o quita el plan con null.
 * Hay un plan por día: si ya había uno (aunque estuviera quitado), se reutiliza.
 */
export async function planificar(fecha: string, eleccion: { rutina_id: string } | { predefinida: string } | null): Promise<void> {
  const existente = (await db.planes.where('fecha').equals(fecha).toArray())[0];
  if (!eleccion) { if (existente && !existente.borrado) await borrar('planes', [existente.id]); return; }
  await guardar('planes', [{
    id: existente?.id ?? nuevoId(), fecha, borrado: null,
    rutina_id: 'rutina_id' in eleccion ? eleccion.rutina_id : null,
    predefinida: 'predefinida' in eleccion ? eleccion.predefinida : null,
  }]);
}
