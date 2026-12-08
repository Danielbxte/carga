/**
 * Topes de lo que se puede apuntar. Por encima no es un récord, es una errata (25.000 kg en un press militar).
 * Los mismos límites están en la base de datos, así que un valor loco nunca llega a guardarse.
 */
export const LIMITES_SERIE = {
  kg: { min: -300, max: 1000, entero: false }, // negativo = asistido (dominadas asistidas)
  reps: { min: 0, max: 100, entero: true },
  rir: { min: 0, max: 10, entero: true },
} as const;

export const LIMITES_MEDIDA = { cm: { min: 1, max: 300 }, '%': { min: 1, max: 70 } } as const;
export const LIMITES_PESO_CORPORAL = { min: 20, max: 400 } as const;

export type CampoSerie = keyof typeof LIMITES_SERIE;

/** Lee un número escrito a mano («82,5»); null si no es un número. */
export function leerNumero(texto: string): number | null {
  const n = parseFloat(texto.replace(',', '.'));
  const t = texto.trim();
  return /^-?(\d+([.,]\d+)?|[.,]\d+)$/.test(t) && Number.isFinite(n) ? n : null;
}

/** ¿Este texto es un valor que se puede guardar en ese campo? Un campo vacío no es un error. */
export function valorSerieValido(campo: CampoSerie, texto: string): boolean {
  if (texto.trim() === '') return true;
  const n = leerNumero(texto);
  const l = LIMITES_SERIE[campo];
  return n !== null && n >= l.min && n <= l.max && (!l.entero || Number.isInteger(n));
}

/** Texto corto que explica el tope, para enseñarlo bajo el campo. */
export function avisoLimite(campo: CampoSerie): string {
  const l = LIMITES_SERIE[campo];
  return l.entero ? `${l.min}–${l.max}` : `MÁX. ${l.max}`;
}

/** ¿Se puede guardar esta medida? Aquí vacío sí es un error (no hay nada que guardar). */
export function valorMedidaValido(unidad: keyof typeof LIMITES_MEDIDA, texto: string): boolean {
  const n = leerNumero(texto);
  const l = LIMITES_MEDIDA[unidad];
  return n !== null && n >= l.min && n <= l.max;
}

/** ¿Se puede guardar este peso corporal? */
export function pesoCorporalValido(texto: string): boolean {
  const n = leerNumero(texto);
  return n !== null && n >= LIMITES_PESO_CORPORAL.min && n <= LIMITES_PESO_CORPORAL.max;
}
