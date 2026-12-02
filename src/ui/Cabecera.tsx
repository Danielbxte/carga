import type { ReactNode } from 'react';
import { Link } from 'react-router';

interface Props {
  /** Texto pequeño arriba a la izquierda; si hay `volverA`, es un enlace «← …». */
  izquierda: string;
  derecha?: ReactNode;
  volverA?: string;
  children?: ReactNode;
}

/** Cabecera de pantalla con el degradado de la marca. */
export function Cabecera({ izquierda, derecha, volverA, children }: Props) {
  return (
    <header className="cabecera">
      <div className="cabecera__fila">
        {volverA ? (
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
