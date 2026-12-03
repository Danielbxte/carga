import { useLayoutEffect, useRef, type CSSProperties } from 'react';

/**
 * Texto en una sola línea que reduce su tamaño hasta caber en el ancho disponible
 * (nunca se corta ni se parte). Mide el texto real, así vale para cualquier tipografía.
 */
export function TextoAjustado({ children, maximo, minimo = 14, style }: { children: string; maximo: number; minimo?: number; style?: CSSProperties }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ajustar = () => {
      el.style.fontSize = `${maximo}px`;
      const disponible = el.clientWidth, necesario = el.scrollWidth;
      if (necesario > disponible && disponible > 0) el.style.fontSize = `${Math.max(minimo, Math.floor((maximo * disponible) / necesario) - 0.5)}px`;
    };
    ajustar();
    // Las fuentes web cargan después: se vuelve a medir cuando están listas
    void document.fonts?.ready.then(ajustar);
    const ro = new ResizeObserver(ajustar);
    if (el.parentElement) ro.observe(el.parentElement);
    return () => ro.disconnect();
  }, [children, maximo, minimo]);
  return (
    <span ref={ref} style={{ ...style, display: 'block', minWidth: 0, flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', fontSize: maximo }}>
      {children}
    </span>
  );
}
