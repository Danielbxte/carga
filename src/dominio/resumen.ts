import { cargaDeSerie, redondear, tonelajeDeSerie } from './carga.ts';
import type { Biblioteca, Entreno } from './tipos.ts';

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
