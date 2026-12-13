import { cargaDeSerie, redondear, tonelajeDeSerie } from './carga.ts';
import { totalCardio, type TotalCardio } from './cardio.ts';
import type { Biblioteca, Ejercicio, Entreno } from './tipos.ts';

export interface ResumenEntreno {
  ejercicios: number;
  series: number;
  reps: number;
  tonelaje: number;
  /** Duración en segundos, o null si falta el inicio o el fin. */
  duracion: number | null;
}

/** Resumen final de un entreno: los dropsets no cuentan como serie. */
export function resumirEntreno(entreno: Entreno, biblioteca: Biblioteca): ResumenEntreno {
  let series = 0;
  let reps = 0;
  let tonelaje = 0;
  for (const hecho of entreno.ejercicios) {
    const ejercicio = biblioteca.get(hecho.ejercicioId);
    if (!ejercicio) continue;
    for (const s of hecho.series) {
      if (!s.esDropset) series++;
      reps += s.reps;
      tonelaje += tonelajeDeSerie(cargaDeSerie(ejercicio, s), s.reps);
    }
  }
  const duracion = entreno.inicio != null && entreno.fin != null ? Math.round((entreno.fin - entreno.inicio) / 1000) : null;
  return { ejercicios: entreno.ejercicios.length, series, reps, tonelaje: redondear(tonelaje, 1), duracion };
}

/** "1:08:42" a partir de segundos. */
export function formatearDuracion(segundos: number): string {
  const h = Math.floor(segundos / 3600);
  const m = Math.floor((segundos % 3600) / 60);
  const s = segundos % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** Cambio porcentual frente a la vez anterior, redondeado: +4, −12… */
export function cambioPorcentual(actual: number, anterior: number): number | null {
  if (anterior <= 0) return null;
  return Math.round(((actual - anterior) / anterior) * 100);
}

export type Flecha = 'sube' | 'baja' | 'igual' | 'nuevo';

export interface EjercicioDelResumen {
  ejercicioId: string;
  /** Series normales (sin dropsets). */
  series: number;
  /** Frente a la última vez que lo hiciste: por el mejor 1RM estimado, con un margen del 1 %. */
  flecha: Flecha;
  /** Mejor marca de siempre en este ejercicio (habiéndolo hecho antes). */
  record: boolean;
  /** Solo en el cardio: minutos y kilómetros (la flecha va por los minutos). */
  cardio?: TotalCardio;
}

/**
 * Mejor marca de una sesión: el mejor 1RM estimado. Si ninguna serie tiene RIR,
 * se estima igual suponiendo RIR 0, para que la comparación no se quede vacía.
 */
function marca(e: Pick<Ejercicio, 'pesoCorporal'>, series: Entreno['ejercicios'][number]['series']): number | null {
  let mejor: number | null = null;
  const conRir = series.some((s) => !s.esDropset && s.rir != null);
  for (const s of series) {
    if (s.esDropset || s.reps <= 0) continue;
    if (conRir && s.rir == null) continue;
    const carga = cargaDeSerie(e, s);
    if (carga <= 0) continue;
    const rm = carga * (1 + (s.reps + (s.rir ?? 0)) / 30);
    mejor = Math.max(mejor ?? 0, rm);
  }
  return mejor;
}

/** Cada ejercicio del entreno con su flecha y si es récord, frente a los entrenos anteriores a él. */
export function ejerciciosDelResumen(entreno: Entreno, anteriores: Entreno[], biblioteca: Biblioteca): EjercicioDelResumen[] {
  return entreno.ejercicios.map((h) => {
    const ej = biblioteca.get(h.ejercicioId);
    const series = h.series.filter((s) => !s.esDropset).length;
    if (!ej) return { ejercicioId: h.ejercicioId, series, flecha: 'nuevo', record: false };
    if (ej.esCardio || h.cardio) {
      const hoy = totalCardio(h.cardio?.tramos ?? []);
      const antes = [...anteriores].reverse().find((e) => e.tipo === 'completo' && e.id !== entreno.id && e.ejercicios.some((x) => x.ejercicioId === h.ejercicioId && x.cardio?.tramos.length));
      const previa = antes?.ejercicios.find((x) => x.ejercicioId === h.ejercicioId && x.cardio?.tramos.length);
      if (!previa) return { ejercicioId: h.ejercicioId, series: 0, flecha: 'nuevo', record: false, cardio: hoy };
      const ult = totalCardio(previa.cardio!.tramos).minutos;
      const d = ult > 0 ? (hoy.minutos - ult) / ult : 0;
      return { ejercicioId: h.ejercicioId, series: 0, flecha: d > 0.01 ? 'sube' : d < -0.01 ? 'baja' : 'igual', record: false, cardio: hoy };
    }
    const previas = anteriores
      .filter((e) => e.tipo === 'completo' && e.id !== entreno.id)
      .map((e) => e.ejercicios.find((x) => x.ejercicioId === h.ejercicioId && x.series.length > 0))
      .filter((x): x is NonNullable<typeof x> => !!x);
    const hoy = marca(ej, h.series);
    if (!previas.length) return { ejercicioId: h.ejercicioId, series, flecha: 'nuevo', record: false };
    const ultima = marca(ej, previas.at(-1)!.series);
    const mejorAntes = Math.max(0, ...previas.map((p) => marca(ej, p.series) ?? 0));
    let flecha: Flecha = 'igual';
    if (hoy !== null && ultima !== null && ultima > 0) {
      const d = (hoy - ultima) / ultima;
      flecha = d > 0.01 ? 'sube' : d < -0.01 ? 'baja' : 'igual';
    }
    return { ejercicioId: h.ejercicioId, series, flecha, record: hoy !== null && mejorAntes > 0 && hoy > mejorAntes * 1.0001 };
  });
}
