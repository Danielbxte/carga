/** TopBar del entreno: volver, rutina, cronómetro y menú. */
interface Props {
  rutina: string;
  cronometro: string;
  pendiente?: boolean;
  alSalir: () => void;
  alMenu: () => void;
}

export function BarraSuperior({ rutina, cronometro, pendiente, alSalir, alMenu }: Props) {
  return (
    <div className="c-topbar">
      <button type="button" aria-label="Salir del entreno" onClick={alSalir} style={{ background: 'none', border: 0, borderRight: '1px solid var(--hairline)', color: 'var(--ink)', fontSize: 20 }}>←</button>
      <span className="c-label" style={{ color: 'var(--ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', padding: '0 8px' }}>{rutina}</span>
      <span className="c-topbar__clock" role="timer" aria-label="Duración del entreno">
        {pendiente ? <i title="Sin conexión: se subirá luego" style={{ width: 6, height: 6, background: 'var(--muted)', marginRight: 8 }} /> : null}
        {cronometro}
      </span>
      <button type="button" aria-label="Opciones del entreno" onClick={alMenu} style={{ background: 'none', border: 0, color: 'var(--text)', fontSize: 20 }}>⋮</button>
    </div>
  );
}
