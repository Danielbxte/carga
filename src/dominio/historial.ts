import { cargaDeSerie, redondear, rmEstimado, tonelajeDeSerie } from './carga.ts';
import type { Biblioteca, Entreno, FechaISO, Serie } from './tipos.ts';

export interface UltimaVez {
  fecha: FechaISO;
  series: Serie[];
}

/** Las series de un ejercicio la última vez que lo hiciste en un entreno completo (antes de `antesDe`, si se indica). */
export function ultimaVez(entrenos: Entreno[], ejercicioId: string, antesDe?: FechaISO): UltimaVez | null {
  for (let i = entrenos.length - 1; i >= 0; i--) {
    const e = entrenos[i];
    if (e.tipo !== 'completo' || (antesDe && e.fecha >= antesDe)) continue;
    const hecho = e.ejercicios.find((x) => x.ejercicioId === ejercicioId && x.series.length > 0);
    if (hecho) return { fecha: e.fecha, series: hecho.series };
  }
  return null;
}

export interface Sesion {
  entrenoId: string;
  fecha: FechaISO;
  series: Serie[];
  /** Series normales (sin dropsets). */
  numeroSeries: number;
  tonelaje: number;
  cargaMaxima: number;
  mejorRm: number | null;
}

/** Todas las sesiones de un ejercicio, de la más antigua a la más reciente (historial y gráficas). */
export function sesionesDeEjercicio(entrenos: Entreno[], biblioteca: Biblioteca, ejercicioId: string): Sesion[] {
  const ejercicio = biblioteca.get(ejercicioId);
  if (!ejercicio) return [];
  const resultado: Sesion[] = [];
  for (const e of entrenos) {
    if (e.tipo !== 'completo') continue;
    const hecho = e.ejercicios.find((x) => x.ejercicioId === ejercicioId);
    if (!hecho || hecho.series.length === 0) continue;
    let tonelaje = 0, cargaMaxima = 0, mejorRm: number | null = null, numeroSeries = 0;
    for (const s of hecho.series) {
      const carga = cargaDeSerie(ejercicio, s);
      tonelaje += tonelajeDeSerie(carga, s.reps);
      if (!s.esDropset) { numeroSeries++; cargaMaxima = Math.max(cargaMaxima, carga); }
      const rm = rmEstimado(carga, s.reps, s.rir);
      if (rm !== null) mejorRm = Math.max(mejorRm ?? 0, rm);
    }
    resultado.push({ entrenoId: e.id, fecha: e.fecha, series: hecho.series, numeroSeries, tonelaje: redondear(tonelaje, 1), cargaMaxima, mejorRm });
  }
  return resultado;
}
