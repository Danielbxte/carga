import { TextoAjustado } from './TextoAjustado.tsx';

/**
 * Título grande de pantalla: condensada, mayúsculas y una sola línea.
 * El tamaño parte de una estimación (64 a 30 px) y se ajusta midiendo el texto real, para que nunca se corte.
 */
export function tamañoTitulo(texto: string, ancho = 350): number {
  const porLetra = 0.58; // ancho medio de una mayúscula de Archivo al 75 %, en em
  return Math.max(30, Math.min(64, Math.floor(ancho / (Math.max(texto.length, 1) * porLetra))));
}

interface Props {
  children: string;
  /** Ancho disponible en px (menos si comparte línea con botones). */
  ancho?: number;
}

export function Titulo({ children, ancho }: Props) {
  return (
    <h1 className="titulo" style={{ fontSize: tamañoTitulo(children, ancho) }}>
      <TextoAjustado maximo={tamañoTitulo(children, ancho)} minimo={26}>{children}</TextoAjustado>
    </h1>
  );
}
