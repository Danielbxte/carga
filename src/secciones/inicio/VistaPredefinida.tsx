import { useRef } from 'react';
import { Boton, useSalida } from '../../ui/index.ts';
import { EJERCICIOS } from '../../datos/catalogo.ts';
import type { Predefinida } from '../../datos/index.ts';

/** Hoja con los ejercicios de una rutina predefinida: empezarla o copiarla a tus rutinas. */
export function VistaPredefinida({ rutina: elegida, alEmpezar, alCopiar, alCerrar }: { rutina: Predefinida | null; alEmpezar: () => void; alCopiar: () => void; alCerrar: () => void }) {
  // Se recuerda la última para poder animar la salida cuando ya es null
  const ultima = useRef(elegida);
  if (elegida) ultima.current = elegida;
  const { montada, saliendo } = useSalida(!!elegida);
  const rutina = elegida ?? ultima.current;
  if (!montada || !rutina) return null;
  const nombre = (id: number) => EJERCICIOS.find((e) => e[0] === id)?.[1] ?? 'Ejercicio';
  const total = rutina.ejercicios.reduce((a, e) => a + e.series, 0);
  return (
    <div className={`capa c-scrim${saliendo ? ' saliendo' : ''}`} onClick={saliendo ? undefined : alCerrar}>
      <div className="c-actionsheet" role="dialog" aria-label={rutina.nombre} onClick={(e) => e.stopPropagation()} style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 12px)' }}>
        <span className="c-actionsheet__grip" />
        <span className="c-label">PREDEFINIDA · {rutina.descripcion}</span>
        <h2 className="subtitulo" style={{ fontSize: 30, padding: '6px 0 4px' }}>{rutina.nombre}</h2>
        <span className="c-label" style={{ paddingBottom: 8 }}>{rutina.ejercicios.length} EJERCICIOS · {total} SERIES</span>
        <div style={{ overflowY: 'auto', minHeight: 0 }}>
          {rutina.ejercicios.map((e, i) => (
            <div key={i} className="c-row">
              <span style={{ display: 'flex', gap: 10, minWidth: 0 }}>
                <span className="c-label">{String(i + 1).padStart(2, '0')}</span>
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{nombre(e.catalogoId)}</span>
              </span>
              <span className="c-row__meta">{e.series} ×</span>
            </div>
          ))}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 8, marginTop: 12 }}>
          <Boton variante="contorno" onClick={alCopiar}>Copiar a mis rutinas</Boton>
          <Boton variante="principal" onClick={alEmpezar}>Empezar</Boton>
        </div>
      </div>
    </div>
  );
}
