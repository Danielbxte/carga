/** TopBar del entreno: volver, rutina, cronómetro y menú. */
interface Props {
  rutina: string;
  cronometro: string;
  pendiente?: boolean;
  alSalir: () => void;
  alMenu: () => void;
  /** Si se indica, aparece el botón FINALIZAR junto al menú. */
  alFinalizar?: () => void;
}

export function BarraSuperior({ rutina, cronometro, pendiente, alSalir, alMenu, alFinalizar }: Props) {
  return (
    <div className="c-topbar" style={alFinalizar ? { gridTemplateColumns: '48px minmax(0,1fr) auto auto 44px' } : undefined}>
      <button type="button" aria-label="Salir del entrenamiento" onClick={alSalir} style={{ background: 'none', border: 0, borderRight: '1px solid var(--hairline)', color: 'var(--ink)', fontSize: 20 }}>←</button>
      <span className="c-label" style={{ color: 'var(--ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', padding: '0 8px' }}>{rutina}</span>
      <span className="c-topbar__clock" role="timer" aria-label="Duración del entrenamiento" style={cronometro.length > 5 ? { fontSize: 18, padding: '0 10px' } : undefined}>
        {pendiente ? <i title="Sin conexión: se subirá luego" style={{ width: 6, height: 6, background: 'var(--muted)', marginRight: 8 }} /> : null}
        {cronometro}
      </span>
      {alFinalizar ? (
        <button type="button" onClick={alFinalizar} style={{ background: 'var(--accent)', border: 0, color: 'var(--on-accent)', font: '400 12px var(--font-mono)', letterSpacing: '0.08em', padding: '0 12px' }}>FINALIZAR</button>
      ) : null}
      <button type="button" aria-label="Opciones del entrenamiento" onClick={alMenu} style={{ background: 'none', border: 0, color: 'var(--text)', fontSize: 20 }}>⋮</button>
    </div>
  );
}
