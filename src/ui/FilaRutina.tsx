import { Link } from 'react-router';

/** RoutineRow: rutina con su código. */
export function FilaRutina({ codigo, nombre, a }: { codigo: string; nombre: string; a: string }) {
  return (
    <Link to={a} className="c-routine">
      <span className="c-routine__name">{codigo}&nbsp;&nbsp;{nombre}</span>
      <span className="c-label">→</span>
    </Link>
  );
}
