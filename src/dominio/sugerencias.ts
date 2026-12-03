import type { Serie } from './tipos.ts';

export type Accion = 'aumentar-carga' | 'mas-reps' | 'mantener' | 'repetir' | 'bajar-carga';

export interface ReglasProgresion {
  repsMin: number;
  repsMax: number;
  rirObjetivo: number;
  /** Cuándo proponer subir: si la primera serie llega al tope, o solo si llegan todas. */
  subirCon?: 'primera' | 'todas';
  /** Series por debajo del mínimo para proponer bajar: 1, 2 o 0 = todas. */
  bajarSi?: number;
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

/**
 * Sugerencia del recuadro «Sugerido para hoy» con las series normales (sin dropsets) de la vez anterior.
 * Bajar carga manda sobre subir; subir depende de `subirCon`.
 */
export function sugerirEjercicio(seriesAnteriores: Serie[], reglas: ReglasProgresion): SugerenciaEjercicio | null {
  const normales = seriesAnteriores.filter((s) => !s.esDropset);
  if (normales.length === 0) return null;
  const subirCon = reglas.subirCon ?? 'primera';
  const bajarSi = reglas.bajarSi ?? 0;
  let series = normales.map((s) => sugerirSerie(s, reglas));

  const bajo = normales.filter((s) => s.reps < reglas.repsMin).length;
  if (bajo > 0 && (bajarSi === 0 ? bajo === normales.length : bajo >= bajarSi)) {
    series = series.map((x, i) => ({ ...x, accion: 'bajar-carga', kg: null, kgAnterior: normales[i].kg, reps: reglas.repsMin }));
    return { titulo: 'Bajar carga', series };
  }
  const suben = series.map((x) => x.accion === 'aumentar-carga');
  const subir = subirCon === 'primera' ? suben[0] : suben.every(Boolean);
  if (!subir) {
    // Las series que ya llegaron al tope esperan a las demás: se repiten con el mismo peso
    series = series.map((x, i) => (x.accion === 'aumentar-carga' ? { ...x, accion: 'mantener', kg: normales[i].kg, reps: normales[i].reps } : x));
  }
  const titulo = subir ? 'Aumentar carga'
    : series.every((x) => x.accion === 'repetir' || x.accion === 'mantener') ? 'Repetir' : 'Mantener carga · +reps';
  return { titulo, series };
}
