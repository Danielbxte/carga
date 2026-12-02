import type { Serie } from './tipos.ts';

export type Accion = 'aumentar-carga' | 'mas-reps' | 'mantener' | 'repetir';

export interface ReglasProgresion {
  repsMin: number;
  repsMax: number;
  rirObjetivo: number;
}

export interface SugerenciaSerie {
  accion: Accion;
  /** null cuando toca aumentar carga: la cantidad depende de la máquina, así que no se sugiere. */
  kg: number | null;
  /** Peso de la vez anterior, para mostrar «↑80». */
  kgAnterior: number;
  reps: number;
  rir: number;
}

/**
 * Doble progresión con RIR, serie a serie, a partir de esa misma serie la vez anterior:
 * 1. Llegó al tope del rango con el RIR objetivo o más → aumentar carga y volver al mínimo.
 * 2. Le sobró RIR → mismo peso y las reps que sobraron (sin pasar del tope).
 * 3. Justo en el RIR objetivo sin llegar al tope → mismo peso y +1 rep.
 * 4. Por debajo del RIR objetivo → repetir lo mismo para consolidarlo.
 */
export function sugerirSerie(anterior: Serie, reglas: ReglasProgresion): SugerenciaSerie {
  const { repsMin, repsMax, rirObjetivo } = reglas;
  const rir = anterior.rir ?? rirObjetivo;
  const base = { kgAnterior: anterior.kg, rir: rirObjetivo };
  if (anterior.reps >= repsMax && rir >= rirObjetivo) {
    return { ...base, accion: 'aumentar-carga', kg: null, reps: repsMin };
  }
  if (rir > rirObjetivo) {
    return { ...base, accion: 'mas-reps', kg: anterior.kg, reps: Math.min(repsMax, anterior.reps + (rir - rirObjetivo)) };
  }
  if (rir === rirObjetivo) {
    return { ...base, accion: 'mas-reps', kg: anterior.kg, reps: Math.min(repsMax, anterior.reps + 1) };
  }
  return { ...base, accion: 'repetir', kg: anterior.kg, reps: anterior.reps };
}

export interface SugerenciaEjercicio {
  titulo: string;
  series: SugerenciaSerie[];
}

/** Sugerencia del recuadro «Sugerido para hoy» con las series normales (sin dropsets) de la vez anterior. */
export function sugerirEjercicio(seriesAnteriores: Serie[], reglas: ReglasProgresion): SugerenciaEjercicio | null {
  const normales = seriesAnteriores.filter((s) => !s.esDropset);
  if (normales.length === 0) return null;
  const series = normales.map((s) => sugerirSerie(s, reglas));
  const titulo = series.some((s) => s.accion === 'aumentar-carga')
    ? 'Aumentar carga'
    : series.every((s) => s.accion === 'repetir')
      ? 'Repetir'
      : 'Mantener carga · +reps';
  return { titulo, series };
}
