import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { useVolver } from './volver.ts';

interface Props {
  /** Texto pequeño arriba a la izquierda; si hay `volverA`, es un enlace «← …». */
  izquierda: string;
  derecha?: ReactNode;
  volverA?: string;
  /** Alternativa a `volverA` cuando volver no es cambiar de página (p. ej. cerrar una capa). */
  alVolver?: () => void;
  children?: ReactNode;
}

/** Cabecera de pantalla con el degradado de la marca. */
export function Cabecera({ izquierda, derecha, volverA, alVolver, children }: Props) {
  const volver = useVolver();
  return (
    <header className="cabecera">
      <div className="cabecera__fila">
        {alVolver ? (
          <button type="button" onClick={alVolver} className="c-label cabecera__enlace" style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer' }}>← {izquierda}</button>
        ) : volverA && volver ? (
          <button type="button" onClick={() => volver(volverA)} className="c-label cabecera__enlace" style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer' }}>← {izquierda}</button>
        ) : volverA ? (
          <Link to={volverA} className="c-label cabecera__enlace">← {izquierda}</Link>
        ) : (
          <span className="c-label">{izquierda}</span>
        )}
        {typeof derecha === 'string' ? <span className="c-label">{derecha}</span> : derecha}
      </div>
      {children}
    </header>
  );
}
