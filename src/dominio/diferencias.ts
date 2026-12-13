export type Signo = 'sube' | 'baja' | 'igual' | 'nueva';

export interface Diferencia {
  texto: string;
  signo: Signo;
}

const numero = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 });

/** "2,5" con coma decimal y signo menos tipográfico. */
export function formatear(n: number): string {
  return numero.format(Math.abs(n));
}

/**
 * Diferencia de un campo frente a la misma serie de la vez anterior,
 * con el texto que se ve bajo el campo: "+2,5 KG", "−4", "RIR −2", "=".
 */
export function diferencia(campo: 'kg' | 'reps' | 'rir', actual: number, anterior: number | null | undefined, etiquetaPeso = 'KG'): Diferencia {
  if (anterior == null) return campo === 'kg' ? { texto: 'SERIE AÑADIDA', signo: 'nueva' } : { texto: '', signo: 'nueva' };
  const d = Math.round((actual - anterior) * 100) / 100;
  if (d === 0) return { texto: '=', signo: 'igual' };
  const signo: Signo = d > 0 ? 'sube' : 'baja';
  const valor = (d > 0 ? '+' : '−') + formatear(d);
  if (campo === 'kg') return { texto: `${valor}\u00a0${etiquetaPeso}`, signo };
  if (campo === 'rir') return { texto: `RIR ${valor}`, signo };
  return { texto: valor, signo };
}
