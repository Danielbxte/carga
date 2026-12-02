/** Stepper: − valor +. */
interface Props {
  valor: number;
  alCambiar: (valor: number) => void;
  paso?: number;
  min?: number;
  max?: number;
  /** Cómo se muestra el valor (por defecto, con coma decimal). */
  formato?: (valor: number) => string;
  etiqueta: string;
}

const numero = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 });

export function Selector({ valor, alCambiar, paso = 1, min = 0, max = 999, formato, etiqueta }: Props) {
  const fijar = (v: number) => alCambiar(Math.min(max, Math.max(min, Math.round(v * 100) / 100)));
  return (
    <div className="c-stepper" role="group" aria-label={etiqueta}>
      <button type="button" aria-label={`Bajar ${etiqueta}`} onClick={() => fijar(valor - paso)}>−</button>
      <span aria-live="polite">{formato ? formato(valor) : numero.format(valor)}</span>
      <button type="button" aria-label={`Subir ${etiqueta}`} onClick={() => fijar(valor + paso)}>+</button>
    </div>
  );
}
