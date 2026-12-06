/**
 * Transición de color a pantalla completa: el color del elemento crece desde él hasta cubrir toda la pantalla
 * (pasándose un poco del borde para tapar también la barra de estado), se cambia de pantalla por detrás
 * (`alCubrir`), se queda un instante y se comprime hacia el centro hasta desaparecer.
 * Solo se animan transformaciones, que el iPhone mueve con la gráfica aunque la app esté cargando.
 */
const CURVA = 'cubic-bezier(0.65, 0, 0.35, 1)';

export function transicionDeColor(origen: HTMLElement, alCubrir: () => void | Promise<void>): void {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('animate' in HTMLElement.prototype)) { void alCubrir(); return; }
  const r = origen.getBoundingClientRect();
  const color = getComputedStyle(origen).backgroundColor;
  const W = window.innerWidth, H = window.innerHeight;
  // La capa es un 12 % más grande que la pantalla y está centrada sobre ella
  const L = -W * 0.06, T = -H * 0.06, AW = W * 1.12, AH = H * 1.12;
  const capa = document.createElement('div');
  capa.setAttribute('aria-hidden', 'true');
  Object.assign(capa.style, {
    position: 'fixed', left: `${L}px`, top: `${T}px`, width: `${AW}px`, height: `${AH}px`, zIndex: '10000',
    background: color, transformOrigin: '0 0', willChange: 'transform', pointerEvents: 'auto',
  });
  const desde = `translate(${r.left - L}px, ${r.top - T}px) scale(${r.width / AW}, ${r.height / AH})`;
  capa.style.transform = desde;
  document.body.appendChild(capa);

  const crecer = capa.animate([{ transform: desde }, { transform: 'none' }], { duration: 380, easing: CURVA, fill: 'forwards' });
  crecer.onfinish = () => {
    // Espera a que la pantalla nueva exista (alCubrir puede ser asíncrono), dos fotogramas para que se pinte
    // y un instante con todo cubierto
    void Promise.resolve().then(alCubrir).catch(() => undefined).then(() => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => {
      capa.style.transformOrigin = '50% 50%';
      const encoger = capa.animate([{ transform: 'none' }, { transform: 'scale(0.001)' }], { duration: 380, easing: CURVA, fill: 'forwards' });
      encoger.onfinish = () => capa.remove();
    }, 90))));
  };
}
