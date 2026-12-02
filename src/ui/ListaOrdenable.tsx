import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';

/**
 * Lista que se ordena arrastrando el asa «≡». Usa eventos de puntero (el arrastre
 * HTML5 no funciona con el dedo en el iPhone). Mientras arrastras, la fila sigue
 * al dedo y las demás se apartan; al soltar avisa con el nuevo orden.
 */
interface Props<T> {
  elementos: T[];
  clave: (e: T) => string;
  alOrdenar: (nuevos: T[]) => void;
  pintar: (e: T, indice: number) => ReactNode;
  etiqueta: (e: T) => string;
}

export function ListaOrdenable<T>({ elementos, clave, alOrdenar, pintar, etiqueta }: Props<T>) {
  const filas = useRef<(HTMLLIElement | null)[]>([]);
  const [arrastre, setArrastre] = useState<{ desde: number; hasta: number; dy: number; y0: number; alto: number } | null>(null);

  const empezar = (i: number, ev: PointerEvent) => {
    const fila = filas.current[i];
    if (!fila) return;
    ev.preventDefault();
    (ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId);
    setArrastre({ desde: i, hasta: i, dy: 0, y0: ev.clientY, alto: fila.getBoundingClientRect().height });
  };
  const mover = (ev: PointerEvent) => {
    if (!arrastre) return;
    const dy = ev.clientY - arrastre.y0;
    const hasta = Math.max(0, Math.min(elementos.length - 1, arrastre.desde + Math.round(dy / arrastre.alto)));
    setArrastre({ ...arrastre, dy, hasta });
  };
  const soltar = () => {
    if (!arrastre) return;
    const { desde, hasta } = arrastre;
    setArrastre(null);
    if (desde === hasta) return;
    const nuevos = elementos.slice();
    const [x] = nuevos.splice(desde, 1);
    nuevos.splice(hasta, 0, x);
    alOrdenar(nuevos);
  };
  /** Teclado: flechas arriba/abajo sobre el asa. */
  const tecla = (i: number, ev: KeyboardEvent) => {
    const destino = ev.key === 'ArrowUp' ? i - 1 : ev.key === 'ArrowDown' ? i + 1 : null;
    if (destino === null || destino < 0 || destino >= elementos.length) return;
    ev.preventDefault();
    const nuevos = elementos.slice();
    const [x] = nuevos.splice(i, 1);
    nuevos.splice(destino, 0, x);
    alOrdenar(nuevos);
  };

  const desplazamiento = (i: number) => {
    if (!arrastre) return 0;
    const { desde, hasta, dy, alto } = arrastre;
    if (i === desde) return dy;
    if (desde < hasta && i > desde && i <= hasta) return -alto;
    if (desde > hasta && i < desde && i >= hasta) return alto;
    return 0;
  };

  return (
    <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
      {elementos.map((e, i) => {
        const activo = arrastre?.desde === i;
        return (
          <li key={clave(e)} ref={(n) => { filas.current[i] = n; }}
            style={{
              display: 'grid', gridTemplateColumns: '44px minmax(0, 1fr)', alignItems: 'center',
              borderBottom: '1px solid var(--hairline)', background: activo ? 'var(--panel)' : 'var(--ground)',
              transform: `translateY(${desplazamiento(i)}px)`, position: 'relative', zIndex: activo ? 2 : 1,
              transition: activo ? 'none' : 'transform 220ms var(--ease-ios)', opacity: activo ? 0.9 : 1,
            }}>
            <button type="button" aria-label={`Mover ${etiqueta(e)} (flechas arriba y abajo)`}
              onPointerDown={(ev) => empezar(i, ev)} onPointerMove={mover} onPointerUp={soltar} onPointerCancel={soltar}
              onKeyDown={(ev) => tecla(i, ev)}
              style={{ height: 52, background: 'none', border: 0, color: 'var(--muted)', fontSize: 20, touchAction: 'none', cursor: 'grab' }}>≡</button>
            <div style={{ minWidth: 0 }}>{pintar(e, i)}</div>
          </li>
        );
      })}
    </ul>
  );
}
