/**
 * Transición de color a pantalla completa: un círculo del color del elemento crece desde él hasta cubrir toda la pantalla
 * (pasándose un poco del borde para tapar también la barra de estado), se cambia de pantalla por detrás
 * (`alCubrir`), se queda un instante y se comprime hacia el centro hasta desaparecer.
 * Solo se animan transformaciones, que el iPhone mueve con la gráfica aunque la app esté cargando.
 */
const CURVA = 'cubic-bezier(0.65, 0, 0.35, 1)';

export function transicionDeColor(origen: HTMLElement, alCubrir: () => void | Promise<void>): void {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('animate' in HTMLElement.prototype)) { void alCubrir(); return; }
  const r = origen.getBoundingClientRect();
  const color = getComputedStyle(origen).backgroundColor;
  // Alto real: en algunos iPhone innerHeight se queda corto (le resta la barra de estado)
  const W = window.innerWidth, H = Math.max(window.innerHeight, screen.height);
  // Círculo centrado en el elemento, con radio suficiente para tapar la esquina más lejana (y un margen)
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  const radio = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy)) * 1.08;
  const D = radio * 2;
  const capa = document.createElement('div');
  capa.setAttribute('aria-hidden', 'true');
  Object.assign(capa.style, {
    position: 'fixed', left: `${cx - radio}px`, top: `${cy - radio}px`, width: `${D}px`, height: `${D}px`, zIndex: '10000',
    background: color, borderRadius: '50%', transformOrigin: '50% 50%', willChange: 'transform', pointerEvents: 'auto',
  });
  const desde = `scale(${Math.max(8, Math.min(r.width, r.height)) / D})`;
  capa.style.transform = desde;
  document.body.appendChild(capa);

  const crecer = capa.animate([{ transform: desde }, { transform: 'none' }], { duration: 420, easing: CURVA, fill: 'forwards' });
  crecer.onfinish = () => {
    // Espera a que la pantalla nueva exista (alCubrir puede ser asíncrono), dos fotogramas para que se pinte
    // y un instante con todo cubierto; luego el círculo se cierra hacia el centro de la pantalla
    void Promise.resolve().then(alCubrir).catch(() => undefined).then(() => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => {
      const fin = `translate(${W / 2 - cx}px, ${H / 2 - cy}px) scale(0.001)`;
      const encoger = capa.animate([{ transform: 'none' }, { transform: fin }], { duration: 420, easing: CURVA, fill: 'forwards' });
      encoger.onfinish = () => capa.remove();
    }, 90))));
  };
}
