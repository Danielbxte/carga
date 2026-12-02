/** Banner: estado de la sincronización. */
interface Props {
  tipo: 'sin-conexion' | 'sincronizando' | 'error';
  texto: string;
  alReintentar?: () => void;
}

export function Aviso({ tipo, texto, alReintentar }: Props) {
  const clase = tipo === 'sincronizando' ? 'c-banner c-banner--sync' : tipo === 'error' ? 'c-banner c-banner--error' : 'c-banner';
  return (
    <div className={clase} role={tipo === 'error' ? 'alert' : 'status'}>
      <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <i className="c-banner__dot" style={tipo === 'sin-conexion' ? { background: 'var(--muted)' } : undefined} />
        {texto}
      </span>
      {alReintentar ? (
        <button type="button" className="c-label" onClick={alReintentar} style={{ background: 'none', border: 0, color: 'var(--drop)', minHeight: 32, cursor: 'pointer' }}>
          REINTENTAR
        </button>
      ) : null}
    </div>
  );
}
