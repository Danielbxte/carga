/**
 * Estancado si en las últimas `sesiones` sesiones el mejor 1RM estimado
 * no ha superado el máximo que tenías antes de ellas.
 * Recibe el mejor 1RM de cada sesión, de la más antigua a la más reciente.
 */
export function estaEstancado(mejoresRm: number[], sesiones = 3): boolean {
  if (mejoresRm.length < sesiones + 1) return false;
  const antes = mejoresRm.slice(0, -sesiones);
  const ultimas = mejoresRm.slice(-sesiones);
  const pico = Math.max(...antes);
  return ultimas.every((rm) => rm <= pico);
}
