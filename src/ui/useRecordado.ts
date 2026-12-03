import { useCallback, useState } from 'react';

const memoria = new Map<string, unknown>();

/**
 * Como useState, pero el valor sobrevive mientras la app está abierta aunque la pantalla se desmonte:
 * al entrar en un detalle y volver, la pestaña sigue como la dejaste (vista, filtro, ejercicio elegido…).
 */
export function useRecordado<T>(clave: string, inicial: T): [T, (v: T) => void] {
  const [valor, setValor] = useState<T>(() => (memoria.has(clave) ? (memoria.get(clave) as T) : inicial));
  const cambiar = useCallback((v: T) => { memoria.set(clave, v); setValor(v); }, [clave]);
  return [valor, cambiar];
}
