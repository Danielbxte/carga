import { lunesDe, sumarDias } from './fechas.ts';
import type { FechaISO } from './tipos.ts';

/** Mínimo de días entrenados para que una semana mantenga la racha: objetivo − 2, y al menos 1. */
export const minimoRacha = (objetivoSemanal: number) => Math.max(1, objetivoSemanal - 2);

/**
 * Semanas seguidas cumpliendo el mínimo. La semana en curso suma si ya lo cumple
 * y, si aún no, no rompe la racha (todavía puede cumplirse).
 * `dias`: fechas con entrenamiento (completo o marcado), sin repetir.
 */
export function racha(dias: FechaISO[], hoy: FechaISO, objetivoSemanal: number): number {
  const minimo = minimoRacha(objetivoSemanal);
  const porSemana = new Map<FechaISO, number>();
  for (const d of new Set(dias)) {
    const l = lunesDe(d);
    porSemana.set(l, (porSemana.get(l) ?? 0) + 1);
  }
  let semana = lunesDe(hoy);
  let total = (porSemana.get(semana) ?? 0) >= minimo ? 1 : 0;
  for (;;) {
    semana = sumarDias(semana, -7);
    if ((porSemana.get(semana) ?? 0) >= minimo) total++;
    else break;
  }
  return total;
}
