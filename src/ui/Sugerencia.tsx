/** Suggestion: recuadro «Sugerido para hoy». */
interface Props {
  titulo: string;
  usando: boolean;
  alAlternar: () => void;
}

export function Sugerencia({ titulo, usando, alAlternar }: Props) {
  return (
    <div className="c-suggest">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <span className="c-label c-up">SUGERIDO PARA HOY</span>
        <span className="c-suggest__title">{titulo}</span>
      </div>
      <button type="button" className="c-btn c-btn--accent" onClick={alAlternar}>{usando ? 'QUITAR' : 'USAR'}</button>
    </div>
  );
}
