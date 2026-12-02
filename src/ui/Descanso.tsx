/** RestTimer: cuenta atrás del descanso con −15, +15 y saltar. */
interface Props {
  segundos: number;
  terminado: boolean;
  alRestar: () => void;
  alSumar: () => void;
  alSaltar: () => void;
}

export function formatoReloj(segundos: number): string {
  const s = Math.max(0, Math.round(segundos));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function Descanso({ segundos, terminado, alRestar, alSumar, alSaltar }: Props) {
  return (
    <div className={`c-rest${terminado ? ' c-rest--done' : ''}`}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
        <span className="c-label" style={terminado ? { color: 'var(--ink)' } : undefined}>{terminado ? 'LISTO' : 'DESCANSO'}</span>
        <span className="c-rest__time" role="timer" aria-live="off">{formatoReloj(segundos)}</span>
      </div>
      <div style={{ display: 'flex', gap: 4 }}>
        <button type="button" className="c-btn c-btn--outline" aria-label="Restar 15 segundos" style={{ padding: 0, width: 46 }} onClick={alRestar}>−15</button>
        <button type="button" className="c-btn c-btn--outline" aria-label="Sumar 15 segundos" style={{ padding: 0, width: 46 }} onClick={alSumar}>+15</button>
        <button type="button" className="c-btn c-btn--outline" style={{ padding: 0, width: 64, background: 'var(--text)', color: 'var(--ground)', border: 0 }} onClick={alSaltar}>SALTAR</button>
      </div>
    </div>
  );
}
