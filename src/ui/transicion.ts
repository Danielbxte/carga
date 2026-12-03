/**
 * Transición de color a pantalla completa: el color del elemento se expande desde él hasta cubrir
 * toda la pantalla, se cambia de pantalla por detrás (`alCubrir`) y el color se encoge hasta desaparecer.
 */
export function transicionDeColor(origen: HTMLElement, alCubrir: () => void): void {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('animate' in HTMLElement.prototype)) { alCubrir(); return; }
  const r = origen.getBoundingClientRect();
  const color = getComputedStyle(origen).backgroundColor;
  const W = window.innerWidth, H = window.innerHeight;
  const capa = document.createElement('div');
  capa.setAttribute('aria-hidden', 'true');
  Object.assign(capa.style, { position: 'fixed', inset: '0', zIndex: '10000', background: color, pointerEvents: 'auto' });
  const desde = `inset(${r.top}px ${W - r.right}px ${H - r.bottom}px ${r.left}px)`;
  capa.style.clipPath = desde;
  document.body.appendChild(capa);
  const curva = 'cubic-bezier(0.32, 0.72, 0, 1)';
  const expandir = capa.animate([{ clipPath: desde }, { clipPath: 'inset(0px 0px 0px 0px)' }], { duration: 340, easing: curva, fill: 'forwards' });
  expandir.onfinish = () => {
    alCubrir();
    // Dos fotogramas para que la pantalla nueva ya esté pintada debajo
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const encoger = capa.animate(
        [{ clipPath: 'inset(0px 0px 0px 0px)', opacity: 1 }, { clipPath: `inset(${H / 2}px ${W / 2}px ${H / 2}px ${W / 2}px)`, opacity: 0.6 }],
        { duration: 360, easing: 'cubic-bezier(0.5, 0, 0.75, 0)', fill: 'forwards' },
      );
      encoger.onfinish = () => capa.remove();
    }));
  };
}
