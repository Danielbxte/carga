/**
 * Kilos o libras. Todo se guarda SIEMPRE en kilos; la unidad solo cambia cómo se enseña y cómo se escribe.
 * Así, cambiar de unidad nunca toca los datos.
 */
export type Unidad = 'kg' | 'lb';
export const LB_POR_KG = 2.20462;

/** De kilos (lo guardado) a la unidad elegida. */
export function aUnidad(kg: number, u: Unidad): number {
  return u === 'lb' ? kg * LB_POR_KG : kg;
}

/** De lo escrito en la unidad elegida a kilos (para guardar). Se redondea a 2 decimales en kilos. */
export function aKilos(valor: number, u: Unidad): number {
  return u === 'lb' ? Math.round((valor / LB_POR_KG) * 100) / 100 : valor;
}

/** Etiqueta en mayúsculas para la interfaz. */
export const etiquetaUnidad = (u: Unidad) => (u === 'lb' ? 'LB' : 'KG');

const f1 = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1 });
const f2 = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 });
const f0 = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 0 });

/** Un peso guardado en kilos, escrito en la unidad elegida (82,5 kg → «82,5» o «181,9»). */
export function pesoEn(kg: number, u: Unidad, decimales: 0 | 1 | 2 = u === 'lb' ? 1 : 2): string {
  const v = aUnidad(kg, u);
  return (decimales === 0 ? f0 : decimales === 1 ? f1 : f2).format(v);
}

/** Texto para rellenar una casilla con un peso guardado (con coma decimal y sin separador de miles). */
export function pesoParaCasilla(kg: number, u: Unidad): string {
  const v = aUnidad(kg, u);
  const r = u === 'lb' ? Math.round(v * 10) / 10 : Math.round(v * 100) / 100;
  return String(r).replace('.', ',');
}
