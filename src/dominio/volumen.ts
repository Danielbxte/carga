import { cargaDeSerie, redondear, rmEstimado, tonelajeDeSerie } from './carga.ts';
import { dentroDe, type Bloque } from './fechas.ts';
import type { Biblioteca, Ejercicio, Entreno, Volumen } from './tipos.ts';

/**
 * Cuánto suma cada serie de un ejercicio a cada músculo:
 * 1 al principal, su factor a cada secundario (0,25 por defecto)
 * y nada a los secundarios si el ejercicio tiene las indirectas apagadas.
 */
export function contribucion(ejercicio: Ejercicio): Map<number, number> {
  const mapa = new Map<number, number>();
  for (const m of ejercicio.musculos) {
    const factor = m.rol === 'principal' ? 1 : ejercicio.contarIndirectas ? m.factor : 0;
    if (factor > 0) mapa.set(m.musculoId, (mapa.get(m.musculoId) ?? 0) + factor);
  }
  return mapa;
}

/** Contribución por sección (pectoral superior, cabeza larga…), con la misma regla. */
export function contribucionPorSeccion(ejercicio: Ejercicio): Map<number, number> {
  const mapa = new Map<number, number>();
  for (const m of ejercicio.musculos) {
    if (m.seccionId == null) continue;
    const factor = m.rol === 'principal' ? 1 : ejercicio.contarIndirectas ? m.factor : 0;
    if (factor > 0) mapa.set(m.seccionId, (mapa.get(m.seccionId) ?? 0) + factor);
  }
  return mapa;
}

function vacio(): Volumen {
  return { series: 0, reps: 0, tonelaje: 0 };
}

/** Recorre las series que cuentan: entrenos completos dentro del bloque y ejercicios conocidos. */
function* seriesQueCuentan(entrenos: Entreno[], biblioteca: Biblioteca, bloque?: Bloque) {
  for (const entreno of entrenos) {
    if (entreno.tipo !== 'completo') continue;
    if (bloque && !dentroDe(entreno.fecha, bloque)) continue;
    for (const hecho of entreno.ejercicios) {
      const ejercicio = biblioteca.get(hecho.ejercicioId);
      if (!ejercicio) continue;
      for (const serie of hecho.series) yield { entreno, ejercicio, serie };
    }
  }
}

/**
 * Volumen por músculo en un bloque de días: series, reps y tonelaje,
 * repartidos según la contribución. Un dropset suma reps y tonelaje,
 * pero no cuenta como serie.
 */
export function volumenPorMusculo(entrenos: Entreno[], biblioteca: Biblioteca, bloque?: Bloque): Map<number, Volumen> {
  const resultado = new Map<number, Volumen>();
  for (const { ejercicio, serie } of seriesQueCuentan(entrenos, biblioteca, bloque)) {
    const carga = cargaDeSerie(ejercicio, serie);
    for (const [musculoId, factor] of contribucion(ejercicio)) {
      const v = resultado.get(musculoId) ?? vacio();
      if (!serie.esDropset) v.series += factor;
      v.reps += serie.reps * factor;
      v.tonelaje += tonelajeDeSerie(carga, serie.reps) * factor;
      resultado.set(musculoId, v);
    }
  }
  for (const v of resultado.values()) {
    v.series = redondear(v.series, 2);
    v.reps = redondear(v.reps, 2);
    v.tonelaje = redondear(v.tonelaje, 1);
  }
  return resultado;
}

/** Series por sección de músculo en un bloque (sin dropsets). */
export function seriesPorSeccion(entrenos: Entreno[], biblioteca: Biblioteca, bloque?: Bloque): Map<number, number> {
  const resultado = new Map<number, number>();
  for (const { ejercicio, serie } of seriesQueCuentan(entrenos, biblioteca, bloque)) {
    if (serie.esDropset) continue;
    for (const [seccionId, factor] of contribucionPorSeccion(ejercicio)) {
      resultado.set(seccionId, redondear((resultado.get(seccionId) ?? 0) + factor, 2));
    }
  }
  return resultado;
}

/**
 * 1RM medio de cada músculo en un bloque: el mejor 1RM estimado de cada
 * ejercicio que lo trabaja, promediado usando su contribución como peso.
 */
export function rmMedioPorMusculo(entrenos: Entreno[], biblioteca: Biblioteca, bloque?: Bloque): Map<number, number> {
  const mejorPorEjercicio = new Map<string, number>();
  for (const { ejercicio, serie } of seriesQueCuentan(entrenos, biblioteca, bloque)) {
    const rm = rmEstimado(cargaDeSerie(ejercicio, serie), serie.reps, serie.rir);
    if (rm !== null) mejorPorEjercicio.set(ejercicio.id, Math.max(mejorPorEjercicio.get(ejercicio.id) ?? 0, rm));
  }
  const suma = new Map<number, { total: number; pesos: number }>();
  for (const [ejercicioId, rm] of mejorPorEjercicio) {
    for (const [musculoId, factor] of contribucion(biblioteca.get(ejercicioId)!)) {
      const s = suma.get(musculoId) ?? { total: 0, pesos: 0 };
      s.total += rm * factor;
      s.pesos += factor;
      suma.set(musculoId, s);
    }
  }
  const resultado = new Map<number, number>();
  for (const [musculoId, s] of suma) resultado.set(musculoId, redondear(s.total / s.pesos, 1));
  return resultado;
}

/** Total de series de la semana sumando todos los músculos. */
export function seriesTotales(volumen: Map<number, Volumen>): number {
  let total = 0;
  for (const v of volumen.values()) total += v.series;
  return redondear(total, 2);
}
