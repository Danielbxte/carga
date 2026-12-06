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
    <span style={{ display: 'flex', flexDirection: 'column', gap: 3, flex: 1, minWidth: 0 }}>
      <span>{texto}</span>
      {detalle && control ? <span className="c-row__meta" style={{ lineHeight: 1.35 }}>{detalle}</span> : null}
    </span>
  );
  const estilo = peligro ? { color: 'var(--drop)' } : undefined;
  if (control) return <div className="c-row" style={{ ...estilo, gap: 16, padding: '10px 0' }}>{izquierda}<span style={{ flex: 'none' }}>{control}</span></div>;
  // La flecha solo donde se va a otra pantalla
  const derecha = <span className="c-row__meta" style={{ flex: 'none' }}>{a ? (detalle ? `${detalle} →` : '→') : detalle ?? ''}</span>;
  if (a) return <Link to={a} className="c-row" style={estilo}>{izquierda}{derecha}</Link>;
  return (
    <button type="button" className="c-row" onClick={alPulsar} style={{ ...estilo, width: '100%', border: 0, borderBottom: '1px solid var(--hairline)', textAlign: 'left', cursor: 'pointer', font: 'inherit', fontWeight: 500, fontSize: 17 }}>
      {izquierda}{derecha}
    </button>
  );
}
