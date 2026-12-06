/**
 * Dirección de la última navegación, para que la pantalla que entra sepa si viene de «adelante»
 * (abrir un detalle) o de «atrás» (volver), y anime en consecuencia.
 */
let direccion: 'adelante' | 'atras' = 'adelante';
export function marcarAtras(): void { direccion = 'atras'; }
export function tomarDireccion(): 'adelante' | 'atras' { const d = direccion; direccion = 'adelante'; return d; }
export const sinMovimiento = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
