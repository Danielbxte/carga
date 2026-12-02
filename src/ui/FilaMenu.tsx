import type { ReactNode } from 'react';
import { Link } from 'react-router';

/** ListRow: fila de menú con texto, un dato corto y una flecha, o un control a la derecha. */
interface Props {
  texto: string;
  detalle?: string;
  a?: string;
  alPulsar?: () => void;
  control?: ReactNode;
  peligro?: boolean;
}

export function FilaMenu({ texto, detalle, a, alPulsar, control, peligro }: Props) {
  const izquierda = (
    <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <span>{texto}</span>
      {detalle && control ? <span className="c-row__meta">{detalle}</span> : null}
    </span>
  );
  const estilo = peligro ? { color: 'var(--drop)' } : undefined;
  if (control) return <div className="c-row" style={estilo}>{izquierda}{control}</div>;
  const derecha = <span className="c-row__meta">{detalle ? `${detalle} →` : '→'}</span>;
  if (a) return <Link to={a} className="c-row" style={estilo}>{izquierda}{derecha}</Link>;
  return (
    <button type="button" className="c-row" onClick={alPulsar} style={{ ...estilo, width: '100%', border: 0, borderBottom: '1px solid var(--hairline)', textAlign: 'left', cursor: 'pointer', font: 'inherit', fontWeight: 500, fontSize: 17 }}>
      {izquierda}{derecha}
    </button>
  );
}
