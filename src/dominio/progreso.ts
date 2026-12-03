import type { Biblioteca, Entreno } from './tipos.ts';
import type { Bloque } from './fechas.ts';
import { sesionesDeEjercicio } from './historial.ts';
import { contribucion } from './volumen.ts';

/**
 * Progreso medio de un músculo, en %, al final de cada bloque: para cada ejercicio que lo trabaja
 * (con al menos dos sesiones en el periodo) se mira cuánto ha cambiado su 1RM estimado desde la primera
 * sesión del periodo, y se hace la media ponderada por su contribución (los indirectos pesan menos).
 * null en los bloques en los que aún no hay datos. Es orientativo: compara cada ejercicio solo consigo mismo.
 */
export function progresoMedioPorBloque(entrenos: Entreno[], biblioteca: Biblioteca, musculoId: number, bloques: Bloque[]): (number | null)[] {
  if (bloques.length === 0) return [];
  const desde = bloques[0].desde, hasta = bloques.at(-1)!.hasta;
  const ids = new Set<string>();
  for (const e of entrenos) for (const h of e.ejercicios) ids.add(h.ejercicioId);
  const series: { factor: number; sesiones: { fecha: string; rm: number }[] }[] = [];
  for (const id of ids) {
    const ej = biblioteca.get(id);
    const factor = ej ? contribucion(ej).get(musculoId) ?? 0 : 0;
    if (!factor) continue;
    const sesiones = sesionesDeEjercicio(entrenos, biblioteca, id)
      .filter((s) => s.fecha >= desde && s.fecha <= hasta && s.mejorRm !== null && s.mejorRm > 0)
      .map((s) => ({ fecha: s.fecha, rm: s.mejorRm! }));
    if (sesiones.length >= 2) series.push({ factor, sesiones });
  }
  return bloques.map((b) => {
    let suma = 0, peso = 0;
    for (const { factor, sesiones } of series) {
      const hechas = sesiones.filter((s) => s.fecha <= b.hasta);
      if (hechas.length === 0) continue;
      suma += ((hechas.at(-1)!.rm - sesiones[0].rm) / sesiones[0].rm) * 100 * factor;
      peso += factor;
    }
    return peso ? Math.round((suma / peso) * 10) / 10 : null;
  });
}
