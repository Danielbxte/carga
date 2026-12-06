import type { FechaISO } from './tipos.ts';

const DIA_MS = 86_400_000;

/** Convierte "2026-12-02" en una fecha a las 12:00 UTC (evita saltos por cambio de hora). */
export function aFecha(iso: FechaISO): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12));
}

export function aISO(fecha: Date): FechaISO {
  return fecha.toISOString().slice(0, 10);
}

export function sumarDias(iso: FechaISO, dias: number): FechaISO {
  return aISO(new Date(aFecha(iso).getTime() + dias * DIA_MS));
}

export function diasEntre(desde: FechaISO, hasta: FechaISO): number {
  return Math.round((aFecha(hasta).getTime() - aFecha(desde).getTime()) / DIA_MS);
}

/** Lunes de la semana de esa fecha (las semanas empiezan en lunes). */
export function lunesDe(iso: FechaISO): FechaISO {
  const diaSemana = (aFecha(iso).getUTCDay() + 6) % 7; // 0 = lunes
  return sumarDias(iso, -diaSemana);
}

export interface Bloque {
  desde: FechaISO;
  hasta: FechaISO;
}

/**
 * Bloques de 7 días completos que terminan hoy, del más antiguo al más reciente.
 * Es la regla de las gráficas: cada punto son 7 días y el último incluye hoy.
 */
export function bloquesDe7Dias(hoy: FechaISO, cantidad: number): Bloque[] {
  const bloques: Bloque[] = [];
  for (let i = cantidad - 1; i >= 0; i--) {
    const hasta = sumarDias(hoy, -7 * i);
    bloques.push({ desde: sumarDias(hasta, -6), hasta });
  }
  return bloques;
}

export function dentroDe(iso: FechaISO, bloque: Bloque): boolean {
  return iso >= bloque.desde && iso <= bloque.hasta;
}

/** Fecha de hoy en la hora del móvil (no en UTC). */
export function hoyLocal(ahora = new Date()): FechaISO {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${ahora.getFullYear()}-${p(ahora.getMonth() + 1)}-${p(ahora.getDate())}`;
}

export type Franja = 'mañana' | 'tarde' | 'noche';

/** Franja del día según la hora de inicio: mañana hasta las 14:00, tarde hasta las 21:00, noche desde las 21:00. */
export function franjaDe(inicio: string | Date | null): Franja | null {
  if (!inicio) return null;
  const h = new Date(inicio).getHours();
  return h < 14 ? 'mañana' : h < 21 ? 'tarde' : 'noche';
}

/** «TARDE · 18:05 – 19:13» (o solo la franja y el inicio si no hay fin). Null si no hay hora. */
export function textoHorario(inicio: string | null, fin: string | null): string | null {
  const f = franjaDe(inicio);
  if (!f || !inicio) return null;
  const hm = (x: string) => new Date(x).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  return `${f.toUpperCase()} · ${hm(inicio)}${fin ? ` – ${hm(fin)}` : ''}`;
}
