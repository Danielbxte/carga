import { useEffect, useState } from 'react';
import { escucharSync, estadoSync, type EstadoSync } from '../datos/index.ts';

/** Estado de la sincronización, actualizado en vivo. */
export function useEstadoSync(): EstadoSync {
  const [estado, setEstado] = useState(estadoSync());
  useEffect(() => escucharSync(setEstado), []);
  return estado;
}
