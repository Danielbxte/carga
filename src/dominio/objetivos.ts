/** Objetivo de series de un músculo: el personalizado si lo hay, si no el general. */
export function objetivoDe(musculoId: number, general: number, personalizados: Map<number, number>): number {
  return personalizados.get(musculoId) ?? general;
}

export type EstadoObjetivo = 'cumplido' | 'en-curso' | 'sin-series' | 'sin-objetivo';

/** Estado para colorear el mapa del cuerpo y las barras de Progreso. */
export function estadoObjetivo(series: number, objetivo: number): EstadoObjetivo {
  if (objetivo <= 0) return 'sin-objetivo';
  if (series <= 0) return 'sin-series';
  return series >= objetivo ? 'cumplido' : 'en-curso';
}

/** Porcentaje cumplido (0–100) para la barra; por encima del objetivo se queda en 100. */
export function porcentajeObjetivo(series: number, objetivo: number): number {
  if (objetivo <= 0) return 0;
  return Math.min(100, Math.round((series / objetivo) * 100));
}
