/** StatBlock: cifra grande con su etiqueta en mono; la etiqueta puede llevar el cambio. */
interface Props {
  valor: string;
  etiqueta: string;
  tono?: 'normal' | 'sube' | 'baja' | 'cabecera';
  tamaño?: number;
}

export function Dato({ valor, etiqueta, tono = 'normal', tamaño }: Props) {
  const claseEtiqueta = tono === 'sube' ? 'c-label c-up' : tono === 'baja' ? 'c-label c-down' : 'c-label';
  return (
    <div className="c-stat">
      <span className="c-stat__value" style={tamaño ? { fontSize: tamaño } : undefined}>{valor}</span>
      <span className={claseEtiqueta} style={tono === 'cabecera' ? { color: 'var(--haze)' } : undefined}>{etiqueta}</span>
    </div>
  );
}
