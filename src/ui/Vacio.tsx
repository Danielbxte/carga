import type { ReactNode } from 'react';

/** EmptyState: bloque discontinuo cuando aún no hay datos. */
interface Props {
  seccion: string;
  titulo: string;
  texto: string;
  accion?: ReactNode;
}

export function Vacio({ seccion, titulo, texto, accion }: Props) {
  return (
    <div className="c-empty">
      <span className="c-label">{seccion}</span>
      <span className="c-empty__title">{titulo}</span>
      <span className="c-empty__text">{texto}</span>
      {accion}
    </div>
  );
}
