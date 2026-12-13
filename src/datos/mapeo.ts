import type { Biblioteca, Ejercicio, Entreno } from '../dominio/index.ts';
import type { EjercicioFila, EjercicioMusculo, EntrenoEjercicio, EntrenoFila, SerieFila, TramoCardioFila } from './filas.ts';

/** Número de catálogo del ejercicio «Cardio». */
export const CATALOGO_CARDIO = 153;

const vivo = (f: { borrado?: string | null }) => !f.borrado;
const num = (v: number | string | null | undefined) => (v == null ? null : Number(v));

/** Filas de la biblioteca → ejercicios del dominio. */
export function aBiblioteca(ejercicios: EjercicioFila[], musculos: EjercicioMusculo[]): Biblioteca {
  const porEjercicio = new Map<string, EjercicioMusculo[]>();
  for (const m of musculos.filter(vivo)) {
    const lista = porEjercicio.get(m.ejercicio_id) ?? [];
    lista.push(m);
    porEjercicio.set(m.ejercicio_id, lista);
  }
  // Incluye los ejercicios borrados: sus entrenos antiguos siguen contando
  return new Map(ejercicios.map((e): [string, Ejercicio] => [e.id, {
    id: e.id,
    nombre: e.nombre,
    pesoCorporal: e.peso_corporal,
    contarIndirectas: e.contar_indirectas,
    repsMin: e.reps_min,
    repsMax: e.reps_max,
    musculos: (porEjercicio.get(e.id) ?? []).map((m) => ({ musculoId: m.musculo_id, rol: m.rol, factor: Number(m.factor), seccionId: m.seccion_id })),
    esCardio: e.catalogo_id === CATALOGO_CARDIO,
  }]));
}

/** Filas de entrenos, sus ejercicios y sus series → entrenos del dominio (orden por fecha). */
export function aEntrenos(entrenos: EntrenoFila[], hechos: EntrenoEjercicio[], series: SerieFila[], tramos: TramoCardioFila[] = []): Entreno[] {
  const tramosPor = new Map<string, TramoCardioFila[]>();
  for (const t of tramos.filter(vivo)) {
    const l = tramosPor.get(t.entreno_ejercicio_id) ?? [];
    l.push(t);
    tramosPor.set(t.entreno_ejercicio_id, l);
  }
  const seriesPor = new Map<string, SerieFila[]>();
  for (const s of series.filter(vivo)) {
    const l = seriesPor.get(s.entreno_ejercicio_id) ?? [];
    l.push(s);
    seriesPor.set(s.entreno_ejercicio_id, l);
  }
  const hechosPor = new Map<string, EntrenoEjercicio[]>();
  for (const h of hechos.filter(vivo)) {
    const l = hechosPor.get(h.entreno_id) ?? [];
    l.push(h);
    hechosPor.set(h.entreno_id, l);
  }
  return entrenos.filter(vivo).sort((a, b) => a.fecha.localeCompare(b.fecha)).map((e) => ({
    id: e.id,
    fecha: e.fecha,
    tipo: e.tipo,
    inicio: e.inicio ? Date.parse(e.inicio) : null,
    fin: e.fin ? Date.parse(e.fin) : null,
    ejercicios: (hechosPor.get(e.id) ?? []).sort((a, b) => a.orden - b.orden).map((h) => ({
      ejercicioId: h.ejercicio_id,
      series: (seriesPor.get(h.id) ?? []).sort((a, b) => a.orden - b.orden).map((s) => ({
        kg: Number(s.kg), reps: s.reps, rir: s.rir, pesoCorporalKg: s.peso_corporal_kg == null ? null : Number(s.peso_corporal_kg), esDropset: s.serie_padre_id != null,
      })),
      ...(tramosPor.has(h.id) || h.cardio_tipo ? {
        cardio: {
          tipo: h.cardio_tipo ?? null, esfuerzo: h.esfuerzo ?? null,
          tramos: (tramosPor.get(h.id) ?? []).sort((a, b) => a.orden - b.orden).map((t) => ({
            duracion: t.duracion_seg, velocidad: num(t.velocidad), inclinacion: num(t.inclinacion), nivel: t.nivel, ritmo: t.ritmo, distancia: num(t.distancia_km), plantas: t.plantas,
          })),
        },
      } : {}),
    })),
  }));
}
