/** Switch: interruptor cuadrado de sí o no. */
interface Props {
  activo: boolean;
  alCambiar: (activo: boolean) => void;
  etiqueta: string;
}

export function Interruptor({ activo, alCambiar, etiqueta }: Props) {
  return (
    <button type="button" role="switch" aria-checked={activo} aria-label={etiqueta} className="c-switch" onClick={() => alCambiar(!activo)} />
  );
}
