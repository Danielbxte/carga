/** Segmented: opciones excluyentes en una fila de casillas. */
interface Props<T extends string> {
  opciones: { valor: T; texto: string }[];
  valor: T;
  alCambiar: (valor: T) => void;
  etiqueta: string;
}

export function Segmentado<T extends string>({ opciones, valor, alCambiar, etiqueta }: Props<T>) {
  return (
    <div className="c-seg" role="tablist" aria-label={etiqueta}>
      {opciones.map((o) => (
        <button
          key={o.valor}
          type="button"
          role="tab"
          aria-selected={o.valor === valor}
          className={`c-seg__btn${o.valor === valor ? ' c-seg__btn--on' : ''}`}
          onClick={() => alCambiar(o.valor)}
        >
          {o.texto}
        </button>
      ))}
    </div>
  );
}
