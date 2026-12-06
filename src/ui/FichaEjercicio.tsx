/** ExerciseTile: ficha de la fila de ejercicios del entreno. */
interface Props {
  numero: number;
  siglas: string;
  activa: boolean;
  hecha: boolean;
  alPulsar: () => void;
  /** Posición, para poder arrastrarla dentro de una TiraOrdenable. */
  orden?: number;
}

export function FichaEjercicio({ numero, siglas, activa, hecha, alPulsar, orden }: Props) {
  const clase = `c-tile${activa ? ' c-tile--active' : ''}${hecha ? ' c-tile--done' : ''}`;
  return (
    <button type="button" className={clase} data-orden={orden} onClick={alPulsar} aria-current={activa ? 'step' : undefined} style={{ flex: 'none', cursor: 'pointer', textAlign: 'left' }}>
      <span className="c-tile__code">{String(numero).padStart(2, '0')}</span>
      <span className="c-tile__abbr">{siglas}</span>
    </button>
  );
}
