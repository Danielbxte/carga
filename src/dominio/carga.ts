import type { Ejercicio, Serie } from './tipos.ts';

/** Carga real de una serie: kg, o tu peso del día más el lastre en los de peso corporal. */
export function cargaDeSerie(ejercicio: Pick<Ejercicio, 'pesoCorporal'>, serie: Serie): number {
  if (!ejercicio.pesoCorporal) return serie.kg;
  return (serie.pesoCorporalKg ?? 0) + serie.kg;
}

/**
 * 1RM estimado con la fórmula de Epley contando el RIR:
 * carga × (1 + (reps + RIR) / 30). Los dropsets (sin RIR) no estiman 1RM.
 */
export function rmEstimado(carga: number, reps: number, rir: number | null): number | null {
  if (rir === null || reps <= 0 || carga <= 0) return null;
  return redondear(carga * (1 + (reps + rir) / 30), 1);
}

/** Tonelaje de una serie (kg × reps). En unilaterales se apunta un lado, así que cuenta uno. */
export function tonelajeDeSerie(carga: number, reps: number): number {
  return carga * reps;
}

export function redondear(valor: number, decimales = 0): number {
  const f = 10 ** decimales;
  return Math.round(valor * f) / f;
}
