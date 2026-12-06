import { useEffect, useRef, type ReactNode } from 'react';
import { vibrar } from './haptica.ts';

/**
 * Fila que se aparta deslizándola a la derecha, pero solo tras mantenerla pulsada
 * (así no se confunde con desplazarse por la lista ni con cambiar de pestaña).
 * Detrás aparece el texto de la acción; pasada la mitad, al soltar se ejecuta.
 */
export function FilaDeslizable({ children, accion, alAccion }: { children: ReactNode; accion: string; alAccion: () => void }) {
  const caja = useRef<HTMLDivElement>(null);
  const frente = useRef<HTMLDivElement>(null);
  const alAccionRef = useRef(alAccion);
  alAccionRef.current = alAccion;

  useEffect(() => {
    const el = caja.current, fr = frente.current;
    if (!el || !fr) return;
    let x0 = 0, y0 = 0, dx = 0, activo = false, tragarClic = false;
    let reloj: ReturnType<typeof setTimeout> | undefined;
    const colocar = (x: number, animar: boolean) => {
      fr.style.transition = animar ? 'transform 260ms var(--ease-ios)' : 'none';
      fr.style.transform = x ? `translate3d(${x}px,0,0)` : '';
    };
    const fin = () => {
      clearTimeout(reloj);
      if (!activo) return;
      activo = false;
      fr.style.boxShadow = '';
      const ancho = el.clientWidth;
      if (dx > ancho * 0.4) {
        colocar(ancho, true);
        setTimeout(() => { alAccionRef.current(); colocar(0, false); }, 240);
      } else colocar(0, true);
      dx = 0;
    };
    const empezar = (e: TouchEvent) => {
      const t = e.touches[0];
      x0 = t.clientX; y0 = t.clientY; dx = 0; activo = false;
      reloj = setTimeout(() => {
        activo = true; tragarClic = true;
        vibrar();
        fr.style.transition = 'transform 160ms var(--ease-ios)';
        fr.style.transform = 'scale(0.98)';
        fr.style.boxShadow = '0 0 0 1px var(--accent)';
      }, 450);
    };
    const mover = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!activo) {
        if (Math.abs(t.clientX - x0) > 8 || Math.abs(t.clientY - y0) > 8) clearTimeout(reloj);
        return;
      }
      e.preventDefault(); // con la fila cogida no se mueve la lista ni el carril de pestañas
      dx = Math.max(0, t.clientX - x0);
      colocar(dx, false);
    };
    const clic = (e: MouseEvent) => { if (tragarClic) { e.preventDefault(); e.stopPropagation(); tragarClic = false; } };
    const menu = (e: Event) => e.preventDefault();
    el.addEventListener('touchstart', empezar, { passive: true });
    el.addEventListener('touchmove', mover, { passive: false });
    el.addEventListener('touchend', fin);
    el.addEventListener('touchcancel', fin);
    el.addEventListener('click', clic, true);
    el.addEventListener('contextmenu', menu);
    return () => {
      clearTimeout(reloj);
      el.removeEventListener('touchstart', empezar);
      el.removeEventListener('touchmove', mover);
      el.removeEventListener('touchend', fin);
      el.removeEventListener('touchcancel', fin);
      el.removeEventListener('click', clic, true);
      el.removeEventListener('contextmenu', menu);
    };
  }, []);

  return (
    <div ref={caja} style={{ position: 'relative', overflow: 'hidden' }}>
      <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: 'var(--accent)', display: 'flex', alignItems: 'center', paddingLeft: 16 }}>
        <span className="c-label" style={{ color: 'var(--ground)' }}>{accion} →</span>
      </div>
      <div ref={frente} style={{ position: 'relative', background: 'var(--ground)' }}>{children}</div>
    </div>
  );
}
