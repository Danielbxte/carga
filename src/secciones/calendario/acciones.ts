import { borrar, guardar, nuevoId, type Rutina } from '../../datos/index.ts';

/**
 * «Entrenamiento parcial»: marca que entrenaste un día que no apuntaste.
 * Es un entreno sin ejercicios, así que no cuenta en ninguna métrica.
 */
export async function marcarParcial(fecha: string, rutina: Rutina | null): Promise<void> {
  await guardar('entrenos', [{
    id: nuevoId(), rutina_id: rutina?.id ?? null, nombre: rutina?.nombre ?? 'Entreno', fecha,
    inicio: null, fin: null, tipo: 'parcial', calidad: null, dificultad: null,
  }]);
}

export async function quitarParcial(id: string): Promise<void> {
  await borrar('entrenos', [id]);
}
