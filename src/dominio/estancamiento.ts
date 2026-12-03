/**
 * Estancado si en las últimas `sesiones` sesiones el valor (1RM estimado, carga máxima o tonelaje)
 * no ha superado el máximo que tenías antes de ellas en más de `minimoPct` %.
 * Recibe el valor de cada sesión, de la más antigua a la más reciente.
 */
export function estaEstancado(valores: number[], sesiones = 3, minimoPct = 0): boolean {
  if (valores.length < sesiones + 1) return false;
  const antes = valores.slice(0, -sesiones);
  const ultimas = valores.slice(-sesiones);
  const pico = Math.max(...antes);
  return ultimas.every((v) => v <= pico * (1 + minimoPct / 100));
}
