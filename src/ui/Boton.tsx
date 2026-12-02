import type { ButtonHTMLAttributes } from 'react';

/** Button del sistema Carga. Variantes: principal, contorno, secundario, acento y negativo (solo en Acceso). */
export type VarianteBoton = 'principal' | 'contorno' | 'secundario' | 'acento' | 'negativo';

const clases: Record<VarianteBoton, string> = {
  principal: 'c-btn c-btn--primary',
  contorno: 'c-btn c-btn--outline',
  secundario: 'c-btn c-btn--secondary',
  acento: 'c-btn c-btn--accent',
  negativo: 'c-btn c-btn--negativo',
};

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: VarianteBoton;
}

export function Boton({ variante = 'secundario', className = '', type = 'button', ...resto }: Props) {
  return <button type={type} className={`${clases[variante]} ${className}`.trim()} {...resto} />;
}
