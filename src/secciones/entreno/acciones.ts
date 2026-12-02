import { hoyLocal, ultimaVez, type Entreno } from '../../dominio/index.ts';
import { db, guardar, nuevoId, pedirSincronizacion, type Borrador } from '../../datos/index.ts';

/**
 * Acciones del entreno. El entreno en curso vive en un borrador del móvil
 * (si cierras la app, sigue ahí); al terminar se convierte en filas y se sincroniza.
 */

type SerieBorrador = Borrador['ejercicios'][number]['series'][number];
const vacia = (): SerieBorrador => ({ kg: '', reps: '', rir: '', drop: false, hecha: false });

/**
 * Series con las que empieza cada ejercicio: las fijadas en la rutina; si no hay,
 * las de la última vez; si es la primera vez, 3.
 */
export function seriesIniciales(entrenos: Entreno[], ejercicioId: string, planificadas?: number | null): SerieBorrador[] {
  const anterior = ultimaVez(entrenos, ejercicioId);
  const n = planificadas ?? (anterior ? anterior.series.filter((s) => !s.esDropset).length : 3);
  return Array.from({ length: Math.max(1, n) }, vacia);
}

export async function iniciarEntreno(rutinaId: string | null, entrenos: Entreno[]): Promise<void> {
  const existente = await db.borrador.get('actual');
  if (existente) return; // ya hay uno en curso: se continúa
  let nombre = 'Entreno libre', codigo = '';
  let lineas: { ejercicio_id: string; series?: number | null }[] = [];
  if (rutinaId) {
    const rutina = await db.rutinas.get(rutinaId);
    if (rutina) {
      nombre = rutina.nombre;
      codigo = rutina.codigo;
      lineas = (await db.rutina_ejercicios.where('rutina_id').equals(rutinaId).toArray())
        .filter((l) => !l.borrado).sort((a, b) => a.orden - b.orden);
    }
  }
  await db.borrador.put({
    clave: 'actual', id: nuevoId(), rutina_id: rutinaId, nombre, codigo,
    inicio: Date.now(), activo: 0, usarSugerencia: {}, fin_descanso: null,
    ejercicios: lineas.map((l) => ({ ejercicio_id: l.ejercicio_id, series: seriesIniciales(entrenos, l.ejercicio_id, l.series) })),
  });
}

export async function guardarBorrador(b: Borrador): Promise<void> {
  await db.borrador.put(b);
}

export async function descartarEntreno(): Promise<void> {
  await db.borrador.delete('actual');
}

const numero = (v: string) => {
  const n = parseFloat(v.replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};

/** Convierte el borrador en entreno guardado. Solo se guardan las series hechas. Devuelve el id. */
export async function terminarEntreno(b: Borrador, pesoCorporal: number | null): Promise<string> {
  const ejercicios = await db.ejercicios.bulkGet(b.ejercicios.map((e) => e.ejercicio_id));
  const filasEjercicio: object[] = [];
  const filasSerie: object[] = [];
  b.ejercicios.forEach((e, i) => {
    const pc = ejercicios[i]?.peso_corporal ? pesoCorporal : null;
    const hechoId = nuevoId();
    let padre: string | null = null;
    let orden = 0;
    for (const s of e.series) {
      const kg = numero(s.kg), reps = numero(s.reps), rir = numero(s.rir);
      if (!s.hecha || kg === null || reps === null) continue;
      if (s.drop && !padre) continue; // un dropset necesita una serie antes
      const id = nuevoId();
      filasSerie.push({ id, entreno_ejercicio_id: hechoId, orden: orden++, kg, reps: Math.round(reps), rir: s.drop ? null : rir === null ? null : Math.round(rir), peso_corporal_kg: pc, serie_padre_id: s.drop ? padre : null });
      if (!s.drop) padre = id;
    }
    if (orden > 0) filasEjercicio.push({ id: hechoId, entreno_id: b.id, ejercicio_id: e.ejercicio_id, orden: i });
  });
  const fin = new Date();
  await db.transaction('rw', [db.entrenos, db.entreno_ejercicios, db.series, db.borrador], async () => {
    await guardar('entrenos', [{ id: b.id, rutina_id: b.rutina_id, nombre: b.nombre, fecha: hoyLocal(new Date(b.inicio)), inicio: new Date(b.inicio).toISOString(), fin: fin.toISOString(), tipo: 'completo', calidad: null, dificultad: null }]);
    await guardar('entreno_ejercicios', filasEjercicio);
    await guardar('series', filasSerie);
    await db.borrador.delete('actual');
  });
  pedirSincronizacion(500);
  return b.id;
}

/** Valoración del resumen final (1–10). */
export async function valorarEntreno(id: string, calidad: number | null, dificultad: number | null): Promise<void> {
  const e = await db.entrenos.get(id);
  if (!e) return;
  await guardar('entrenos', [{ ...e, calidad, dificultad }]);
  pedirSincronizacion(500);
}
