import { createContext, useContext } from 'react';

/** Lo da cada pantalla de detalle: vuelve atrás con la animación de salida. Null fuera de un detalle. */
export const VolverContexto = createContext<((destino?: string) => void) | null>(null);
export function useVolver() { return useContext(VolverContexto); }
