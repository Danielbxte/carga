import { avisoLimite, sePuedeEscribir, type Diferencia } from '../dominio/index.ts';

/** SetRow: una serie con peso, reps, RIR, diferencias y menú. */
export interface ValoresSerie {
  kg: string;
  reps: string;
  rir: string;
}

interface Props {
  etiqueta: 'SERIE' | 'DROP';
  numero: string;
  valores: ValoresSerie;
  /** Pistas en gris: la sesión anterior o la sugerencia. */
  pistas: Partial<ValoresSerie>;
  diferencias: { kg?: Diferencia; reps?: Diferencia; rir?: Diferencia };
  /** Campos fuera de los topes: se marcan y se explica el límite debajo. */
  malos?: Partial<Record<keyof ValoresSerie, boolean>>;
  hecha: boolean;
  alCambiar: (campo: keyof ValoresSerie, valor: string) => void;
  alMenu: () => void;
}

const claseDif = (d?: Diferencia) => `c-delta${d?.signo === 'sube' || d?.signo === 'nueva' ? ' c-up' : d?.signo === 'baja' ? ' c-down' : ''}`;

export function FilaSerie({ etiqueta, numero, valores, pistas, diferencias, malos = {}, hecha, alCambiar, alMenu }: Props) {
  const esDrop = etiqueta === 'DROP';
  const campo = (c: keyof ValoresSerie, modo: 'decimal' | 'numeric') => (
    <div className="c-cell">
      <input
        className={`c-field${valores[c] !== '' ? ' c-field--filled' : ''}${malos[c] ? ' c-field--mal' : ''}`}
        aria-invalid={malos[c] || undefined}
        inputMode={modo}
        enterKeyHint="next"
        aria-label={`${c === 'kg' ? 'Peso' : c === 'reps' ? 'Repeticiones' : 'RIR'} ${etiqueta.toLowerCase()} ${numero}`}
        value={valores[c]}
        style={valores[c].length >= 7 ? { fontSize: 15 } : valores[c].length >= 5 ? { fontSize: 17 } : undefined}
        placeholder={pistas[c] ?? ''}
        onChange={(e) => {
          const v = e.target.value.replace('.', ',');
          // si la tecla se pasa de las cifras permitidas, simplemente no se escribe
          if (sePuedeEscribir(c, v)) alCambiar(c, v);
        }}
      />
      {malos[c]
        ? <span className="c-delta c-mal">{avisoLimite(c)}</span>
        : <span className={claseDif(diferencias[c])}>{diferencias[c]?.texto ?? ''}</span>}
    </div>
  );
  return (
    <div className={`c-setrow${hecha ? ' c-setrow--done' : ''}`}>
      <div className="c-setrow__n">
        <span className="c-label" style={esDrop ? { color: 'var(--accent-light)' } : undefined}>{etiqueta}</span>
        <span className="c-setrow__num">{numero}</span>
      </div>
      {campo('kg', 'decimal')}
      {campo('reps', 'numeric')}
      {esDrop ? <div /> : campo('rir', 'numeric')}
      <button type="button" aria-label={`Opciones de ${etiqueta.toLowerCase()} ${numero}`} onClick={alMenu} style={{ height: 46, background: 'none', border: 0, color: 'var(--muted)', fontSize: 20 }}>⋮</button>
    </div>
  );
}
