import { useCallback, useEffect, useState } from 'react';

const memoria = new Map<string, unknown>();
const oyentes = new Map<string, Set<(v: unknown) => void>>();

/**
 * Como useState, pero el valor sobrevive mientras la app está abierta aunque la pantalla se desmonte:
 * al entrar en un detalle y volver, la pestaña sigue como la dejaste (vista, filtro, ejercicio elegido…).
 */
export function useRecordado<T>(clave: string, inicial: T): [T, (v: T) => void] {
  const [valor, setValor] = useState<T>(() => (memoria.has(clave) ? (memoria.get(clave) as T) : inicial));
  useEffect(() => {
    // otra pantalla puede cambiar el valor (Inicio elige el día que enseña el calendario)
    const oir = (v: unknown) => setValor(v as T);
    if (!oyentes.has(clave)) oyentes.set(clave, new Set());
    oyentes.get(clave)!.add(oir);
    return () => { oyentes.get(clave)?.delete(oir); };
  }, [clave]);
  const cambiar = useCallback((v: T) => recordar(clave, v), [clave]);
  return [valor, cambiar];
}

/** Cambia un valor recordado desde fuera de su pantalla; si está abierta, se actualiza al momento. */
export function recordar<T>(clave: string, v: T): void {
  memoria.set(clave, v);
  oyentes.get(clave)?.forEach((oir) => oir(v));
}
