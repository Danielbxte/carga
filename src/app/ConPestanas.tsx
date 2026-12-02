import { useEffect, useState } from 'react';
import { Outlet } from 'react-router';
import { Aviso, BarraPestanas } from '../ui/index.ts';
import { escucharSync, estadoSync, sincronizar, type EstadoSync } from '../datos/index.ts';

/** Marco de las cuatro secciones: contenido, aviso de sincronización y barra de pestañas. */
export function ConPestanas() {
  const estado = useEstadoSync();
  return (
    <div className="pantalla">
      <Outlet />
      {estado.tipo !== 'al-dia' ? (
        <div style={{ padding: '0 20px 12px' }}>
          {estado.tipo === 'sin-conexion' ? <Aviso tipo="sin-conexion" texto={`SIN CONEXIÓN · ${estado.pendientes} CAMBIOS GUARDADOS EN EL MÓVIL`} /> : null}
          {estado.tipo === 'sincronizando' && estado.pendientes > 0 ? <Aviso tipo="sincronizando" texto={`SINCRONIZANDO ${estado.pendientes} CAMBIOS…`} /> : null}
          {estado.tipo === 'error' ? <Aviso tipo="error" texto="NO SE PUDO SINCRONIZAR" alReintentar={() => void sincronizar()} /> : null}
        </div>
      ) : null}
      <BarraPestanas />
    </div>
  );
}

export function useEstadoSync(): EstadoSync {
  const [estado, setEstado] = useState(estadoSync());
  useEffect(() => escucharSync(setEstado), []);
  return estado;
}
