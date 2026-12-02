import { Link } from 'react-router';
import { estadoObjetivo, porcentajeObjetivo } from '../dominio/index.ts';

/** MuscleRow: series de la semana frente al objetivo. */
interface Props {
  nombre: string;
  series: number;
  objetivo: number;
  a?: string;
}

const numero = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 });

export function FilaMusculo({ nombre, series, objetivo, a }: Props) {
  const estado = estadoObjetivo(series, objetivo);
  const color = estado === 'cumplido' ? 'var(--accent-light)' : estado === 'sin-series' ? 'var(--drop)' : undefined;
  const contenido = (
    <>
      <span>{nombre}</span>
      <span className="c-mrow__bar"><span className={`c-mrow__fill${estado === 'cumplido' ? ' c-mrow__fill--goal' : ''}`} style={{ width: `${porcentajeObjetivo(series, objetivo)}%` }} /></span>
      <span className="c-mrow__val" style={{ color }}>{numero.format(series)} / {numero.format(objetivo)}</span>
    </>
  );
  return a ? <Link to={a} className="c-mrow">{contenido}</Link> : <div className="c-mrow">{contenido}</div>;
}
