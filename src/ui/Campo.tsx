import { useId, type InputHTMLAttributes } from 'react';

/** Campo de texto con su etiqueta en mono. */
interface Props extends InputHTMLAttributes<HTMLInputElement> {
  etiqueta: string;
}

export function Campo({ etiqueta, style, ...resto }: Props) {
  const id = useId();
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <label htmlFor={id} className="c-label">{etiqueta}</label>
      <input id={id} className="c-field" style={{ textAlign: 'left', padding: '0 12px', fontWeight: 400, fontSize: 16, ...style }} {...resto} />
    </div>
  );
}
