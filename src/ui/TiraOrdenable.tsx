import { useEffect, useRef, type ReactNode } from 'react';
import { vibrar } from './haptica.ts';

interface Props {
  /** Elementos de la tira; cada uno se marca con data-orden={índice} para poder arrastrarlo. */
  children: ReactNode;
  alMover: (desde: number, hasta: number) => void;
  hueco?: number;
}

/**
 * Tira horizontal con scroll en la que se reordena manteniendo pulsado un elemento (medio segundo)
 * y arrastrándolo. Mientras se arrastra, los vecinos se apartan, y si llevas el dedo a un borde la tira
 * se desplaza sola. Un toque normal o un deslizamiento rápido siguen funcionando como siempre.
 */
export function TiraOrdenable({ children, alMover, hueco = 8 }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const alMoverRef = useRef(alMover);
  alMoverRef.current = alMover;

  useEffect(() => {
    const tira = ref.current;
    if (!tira) return;
    let reloj: ReturnType<typeof setTimeout> | undefined;
    let arrastrando = false, tragarClic = false;
    let desde = -1, hasta = -1, x0 = 0, y0 = 0, xActual = 0, scroll0 = 0, paso = 0;
    let elems: HTMLElement[] = [];
    let animacion = 0;

    const items = () => [...tira.querySelectorAll<HTMLElement>('[data-orden]')];
    const desplazamiento = () => xActual - x0 + (tira.scrollLeft - scroll0);

    const pintar = () => {
      const dx = desplazamiento();
      hasta = Math.max(0, Math.min(elems.length - 1, desde + Math.round(dx / paso)));
      elems.forEach((el, i) => {
        if (i === desde) { el.style.transform = `translateX(${dx}px) scale(1.06)`; return; }
        const t = desde < hasta && i > desde && i <= hasta ? -paso : desde > hasta && i < desde && i >= hasta ? paso : 0;
        el.style.transform = t ? `translateX(${t}px)` : '';
      });
    };

    // Si el dedo está cerca de un borde, la tira se desplaza sola
    const bucle = () => {
      if (!arrastrando) return;
      const r = tira.getBoundingClientRect();
      const borde = 44;
      const v = xActual < r.left + borde ? -8 : xActual > r.right - borde ? 8 : 0;
      if (v) { tira.scrollLeft += v; pintar(); }
      animacion = requestAnimationFrame(bucle);
    };

    const limpiar = () => {
      clearTimeout(reloj);
      cancelAnimationFrame(animacion);
      elems.forEach((el) => { el.style.transition = 'none'; el.style.transform = ''; el.style.zIndex = ''; el.style.boxShadow = ''; });
      requestAnimationFrame(() => elems.forEach((el) => { el.style.transition = ''; }));
      tira.style.overflowX = '';
      arrastrando = false;
    };

    const inicio = (e: TouchEvent) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>('[data-orden]');
      if (!el || e.touches.length !== 1) return;
      const t = e.touches[0];
      x0 = xActual = t.clientX; y0 = t.clientY; scroll0 = tira.scrollLeft;
      desde = Number(el.dataset.orden);
      clearTimeout(reloj);
      reloj = setTimeout(() => {
        elems = items();
        if (elems.length < 2) return;
        arrastrando = true; tragarClic = true; hasta = desde;
        paso = elems[0].getBoundingClientRect().width + hueco;
        tira.style.overflowX = 'hidden';
        elems.forEach((x, i) => { x.style.transition = i === desde ? 'none' : 'transform 200ms cubic-bezier(0.32, 0.72, 0, 1)'; });
        const el2 = elems[desde];
        el2.style.zIndex = '2';
        el2.style.boxShadow = '0 8px 20px rgba(0,0,0,.45)';
        vibrar();
        pintar();
        animacion = requestAnimationFrame(bucle);
      }, 450);
    };
    const mover = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!arrastrando) {
        if (Math.abs(t.clientX - x0) > 8 || Math.abs(t.clientY - y0) > 8) clearTimeout(reloj);
        return;
      }
      e.preventDefault();
      xActual = t.clientX;
      const antes = hasta;
      pintar();
      if (hasta !== antes) vibrar();
    };
    const fin = () => {
      clearTimeout(reloj);
      if (!arrastrando) return;
      const [a, b] = [desde, hasta];
      limpiar();
      if (a !== b) alMoverRef.current?.(a, b);
    };
    const clic = (e: MouseEvent) => { if (tragarClic) { e.stopPropagation(); e.preventDefault(); tragarClic = false; } };

    tira.addEventListener('touchstart', inicio, { passive: true });
    tira.addEventListener('touchmove', mover, { passive: false });
    tira.addEventListener('touchend', fin);
    tira.addEventListener('touchcancel', fin);
    tira.addEventListener('click', clic, true);
    tira.addEventListener('contextmenu', (e) => e.preventDefault());
    return () => {
      clearTimeout(reloj); cancelAnimationFrame(animacion);
      tira.removeEventListener('touchstart', inicio);
      tira.removeEventListener('touchmove', mover);
      tira.removeEventListener('touchend', fin);
      tira.removeEventListener('touchcancel', fin);
      tira.removeEventListener('click', clic, true);
    };
  }, [hueco]);

  return (
    <div ref={ref} className="tira-ejercicios" style={{ display: 'flex', gap: hueco, padding: '6px 12px', overflowX: 'auto', position: 'relative', WebkitUserSelect: 'none', userSelect: 'none' }}>
      {children}
    </div>
  );
}
