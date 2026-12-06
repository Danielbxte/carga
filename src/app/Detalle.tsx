import { useCallback, useLayoutEffect, useRef, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { marcarAtras, sinMovimiento, tomarDireccion } from './navegacion.ts';
import { vibrar } from '../ui/haptica.ts';
import { VolverContexto } from '../ui/volver.ts';

const CURVA = 'cubic-bezier(0.32, 0.72, 0, 1)';

/**
 * Envuelve una pantalla de detalle: entra deslizando desde la derecha (o desde la izquierda si se vuelve a ella),
 * sale deslizando hacia la derecha al volver y se puede cerrar arrastrando desde el borde izquierdo, como en iOS.
 */
export function Detalle({ children, deslizable = true, animar = true }: { children: ReactNode; deslizable?: boolean; animar?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const navegar = useNavigate();
  const saliendo = useRef(false);

  // Entrada
  useLayoutEffect(() => {
    const el = ref.current;
    const d = tomarDireccion();
    if (!el || !animar || sinMovimiento()) return;
    el.animate(
      d === 'atras'
        ? [{ transform: 'translateX(-14%)', opacity: 0.5 }, { transform: 'none', opacity: 1 }]
        : [{ transform: 'translateX(32%)', opacity: 0 }, { transform: 'none', opacity: 1 }],
      { duration: d === 'atras' ? 300 : 360, easing: CURVA },
    );
  }, [animar]);

  const irAtras = useCallback((destino?: string) => {
    marcarAtras();
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (idx > 0) navegar(-1); else navegar(destino ?? '/', { replace: true });
  }, [navegar]);

  /** Sale deslizando hacia la derecha desde donde esté y luego navega. */
  const volver = useCallback((destino?: string, desde = 0) => {
    const el = ref.current;
    if (saliendo.current) return;
    saliendo.current = true;
    if (!el || sinMovimiento()) { irAtras(destino); return; }
    const resto = 1 - desde / window.innerWidth;
    const a = el.animate([{ transform: `translateX(${desde}px)` }, { transform: 'translateX(100%)' }],
      { duration: Math.max(140, 260 * resto), easing: 'cubic-bezier(0.4, 0, 1, 1)', fill: 'forwards' });
    a.onfinish = () => irAtras(destino);
  }, [irAtras]);

  // Arrastrar desde el borde izquierdo para volver
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !deslizable) return;
    let x0 = 0, y0 = 0, t0 = 0, dx = 0, estado: 'nada' | 'dudando' | 'arrastrando' = 'nada';
    const inicio = (e: TouchEvent) => {
      const t = e.touches[0];
      if (e.touches.length !== 1 || t.clientX > 24 || saliendo.current) return;
      x0 = t.clientX; y0 = t.clientY; t0 = performance.now(); dx = 0; estado = 'dudando';
    };
    const mover = (e: TouchEvent) => {
      if (estado === 'nada') return;
      const t = e.touches[0];
      const mx = t.clientX - x0, my = t.clientY - y0;
      if (estado === 'dudando') {
        if (Math.abs(my) > 10 && Math.abs(my) > Math.abs(mx)) { estado = 'nada'; return; }
        if (mx > 8) { estado = 'arrastrando'; vibrar(); } else return;
      }
      e.preventDefault();
      dx = Math.max(0, mx);
      el.style.transform = `translateX(${dx}px)`;
      el.style.boxShadow = '-12px 0 24px rgba(0,0,0,.35)';
    };
    const fin = () => {
      if (estado !== 'arrastrando') { estado = 'nada'; return; }
      estado = 'nada';
      const v = dx / Math.max(1, performance.now() - t0);
      el.style.boxShadow = '';
      if (dx > window.innerWidth * 0.3 || v > 0.6) {
        el.style.transform = '';
        volver(undefined, dx);
      } else {
        const a = el.animate([{ transform: `translateX(${dx}px)` }, { transform: 'none' }], { duration: 220, easing: CURVA });
        el.style.transform = '';
        void a;
      }
    };
    el.addEventListener('touchstart', inicio, { passive: true });
    el.addEventListener('touchmove', mover, { passive: false });
    el.addEventListener('touchend', fin);
    el.addEventListener('touchcancel', fin);
    return () => {
      el.removeEventListener('touchstart', inicio);
      el.removeEventListener('touchmove', mover);
      el.removeEventListener('touchend', fin);
      el.removeEventListener('touchcancel', fin);
    };
  }, [deslizable, volver]);

  return (
    <VolverContexto.Provider value={volver}>
      <div ref={ref} className="detalle">{children}</div>
    </VolverContexto.Provider>
  );
}
