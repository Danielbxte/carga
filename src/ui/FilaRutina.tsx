import { Link } from 'react-router';

/** RoutineRow: nombre de la rutina y, a la derecha, un detalle (nº de ejercicios). */
export function FilaRutina({ nombre, detalle, a }: { nombre: string; detalle?: string; a: string }) {
  return (
    <Link to={a} className="c-routine">
      <span className="c-routine__name">{nombre}</span>
      <span className="c-label">{detalle ? `${detalle} ` : ''}→</span>
    </Link>
  );
}
