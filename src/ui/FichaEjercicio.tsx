/** ExerciseTile: ficha de la fila de ejercicios del entreno. */
interface Props {
  numero: number;
  siglas: string;
  activa: boolean;
  hecha: boolean;
  alPulsar: () => void;
}

export function FichaEjercicio({ numero, siglas, activa, hecha, alPulsar }: Props) {
  const clase = `c-tile${activa ? ' c-tile--active' : ''}${hecha ? ' c-tile--done' : ''}`;
  return (
    <button type="button" className={clase} onClick={alPulsar} aria-current={activa ? 'step' : undefined} style={{ flex: 'none', cursor: 'pointer', textAlign: 'left' }}>
      <span className="c-tile__code">{String(numero).padStart(2, '0')}</span>
      <span className="c-tile__abbr">{siglas}</span>
    </button>
  );
}
