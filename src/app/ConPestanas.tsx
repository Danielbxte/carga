import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { Aviso, BarraPestanas } from '../ui/index.ts';
import { sincronizar } from '../datos/index.ts';
import { useEstadoSync } from './useEstadoSync.ts';
import { sinMovimiento, tomarDireccion } from './navegacion.ts';
import { InicioPage } from '../secciones/inicio/InicioPage.tsx';
import { CalendarioPage } from '../secciones/calendario/CalendarioPage.tsx';
import { ProgresoPage } from '../secciones/progreso/ProgresoPage.tsx';
import { MasPage } from '../secciones/mas/MasPage.tsx';

const PESTAÑAS = ['/', '/calendario', '/progreso', '/mas'];
const PAGINAS = [InicioPage, CalendarioPage, ProgresoPage, MasPage];
/** Desplazamiento vertical de cada pestaña: se conserva al entrar en un detalle y volver. */
const desplazamientos = [0, 0, 0, 0];

/** Como app instalada ocupa la pantalla entera, así que su alto es el de la pantalla, que iOS no
    se equivoca al dar. innerHeight solo se usa en Safari (donde las barras cambian el alto) y como
    tope inferior por si acaso. */
function altoReal(): number {
  const instalada = (navigator as Navigator & { standalone?: boolean }).standalone === true
    || window.matchMedia('(display-mode: standalone)').matches;
  if (!instalada) return window.innerHeight;
  const vertical = window.matchMedia('(orientation: portrait)').matches;
  const pantalla = vertical ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height);
  return Math.max(pantalla, window.innerHeight);
}

/** Alto real de la pantalla en una variable CSS. iOS a veces da un alto erróneo justo al abrir la app
    y lo corrige después sin avisar, así que se vuelve a medir unas cuantas veces al principio. */
export function useAltoPantalla() {
  useLayoutEffect(() => {
    const medir = () => document.documentElement.style.setProperty('--alto-app', `${altoReal()}px`);
    // Si venimos de una pantalla larga (resumen, informe…), el documento puede seguir desplazado
    // y iOS deja el marco fijo descolocado: se vuelve arriba antes de medir.
    if (window.scrollY !== 0) window.scrollTo(0, 0);
    medir();
    const tiempos = [50, 150, 300, 600, 1000, 1600, 2500].map((t) => setTimeout(medir, t));
    window.addEventListener('resize', medir);
    window.addEventListener('orientationchange', medir);
    window.addEventListener('pageshow', medir);
    window.visualViewport?.addEventListener('resize', medir);
    document.addEventListener('visibilitychange', medir);
    return () => {
      tiempos.forEach(clearTimeout);
      window.removeEventListener('resize', medir);
      window.removeEventListener('orientationchange', medir);
      window.removeEventListener('pageshow', medir);
      window.visualViewport?.removeEventListener('resize', medir);
      document.removeEventListener('visibilitychange', medir);
    };
  }, []);
}

/**
 * Marco de las cuatro secciones. Las cuatro páginas están una al lado de otra en un carril
 * con desplazamiento horizontal nativo y «imán» (scroll-snap): al deslizar, la página actual
 * sale y la siguiente entra a la vez, con la suavidad de iOS. Cada página tiene su propio
 * desplazamiento vertical, y la barra de pestañas y el aviso de sincronización quedan abajo, fuera del carril.
 */
export function ConPestanas() {
  const estado = useEstadoSync();
  const navegar = useNavigate();
  const { pathname } = useLocation();
  const carril = useRef<HTMLDivElement>(null);
  const barra = useRef<HTMLDivElement>(null);
  const paginas = useRef<(HTMLElement | null)[]>([]);
  const marco = useRef<HTMLDivElement>(null);
  // Al volver desde un detalle, las pestañas entran deslizando un poco desde la izquierda
  useLayoutEffect(() => {
    if (tomarDireccion() !== 'atras' || sinMovimiento()) return;
    marco.current?.animate([{ transform: 'translateX(-14%)', opacity: 0.5 }, { transform: 'none', opacity: 1 }], { duration: 300, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' });
  }, []);
  const indice = Math.max(0, PESTAÑAS.indexOf(pathname));
  const desdeDeslizar = useRef(false);
  const [listo, setListo] = useState(false);
  useAltoPantalla();

  // Posición inicial sin animación
  useLayoutEffect(() => {
    const c = carril.current;
    if (!c) return;
    c.scrollLeft = indice * c.clientWidth;
    barra.current?.style.setProperty('--progreso', String(indice));
    setListo(true);
    // Al abrir, recoloca el carril un par de veces cuando iOS ya ha corregido el alto (lo que antes hacía deslizar)
    const recolocar = () => { c.scrollLeft = PESTAÑAS.indexOf(window.location.hash.slice(1).split('?')[0] || '/') * c.clientWidth; };
    const tiempos = [100, 400, 1000].map((t) => setTimeout(recolocar, t));
    return () => tiempos.forEach(clearTimeout);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Cada pestaña vuelve a la altura en la que la dejaste. Los datos llegan un instante después de montar,
  // así que se reintenta mientras la página crece, hasta llegar o hasta que toques la pantalla.
  useLayoutEffect(() => {
    const limpiezas: (() => void)[] = [];
    paginas.current.forEach((p, i) => {
      if (!p) return;
      const guardar = () => { desplazamientos[i] = p.scrollTop; };
      const objetivo = desplazamientos[i];
      if (objetivo > 0) {
        p.scrollTop = objetivo;
        if (Math.abs(p.scrollTop - objetivo) > 1) {
          const contenido = p.firstElementChild;
          let hecho = false;
          const parar = () => { hecho = true; ro.disconnect(); clearTimeout(t); };
          const ro = new ResizeObserver(() => { if (!hecho) { p.scrollTop = objetivo; if (Math.abs(p.scrollTop - objetivo) <= 1) parar(); } });
          if (contenido) ro.observe(contenido);
          const t = setTimeout(parar, 2500);
          p.addEventListener('touchstart', parar, { once: true, passive: true });
          limpiezas.push(parar);
        }
      }
      p.addEventListener('scroll', guardar, { passive: true });
      limpiezas.push(() => p.removeEventListener('scroll', guardar));
    });
    return () => limpiezas.forEach((f) => f());
  }, []);

  // Al tocar una pestaña (cambia la ruta), el carril se desliza hasta ella
  useEffect(() => {
    const c = carril.current;
    if (!c || !listo) return;
    if (desdeDeslizar.current) { desdeDeslizar.current = false; return; }
    c.scrollTo({ left: indice * c.clientWidth, behavior: 'smooth' });
  }, [indice, listo]);

  // Mientras se desliza, la raya de la barra sigue al dedo; al pararse, se actualiza la ruta
  useEffect(() => {
    const c = carril.current;
    if (!c) return;
    let parada: ReturnType<typeof setTimeout>;
    const alDesplazar = () => {
      const progreso = c.scrollLeft / Math.max(1, c.clientWidth);
      barra.current?.style.setProperty('--progreso', progreso.toFixed(3));
      clearTimeout(parada);
      parada = setTimeout(() => {
        const i = Math.round(c.scrollLeft / Math.max(1, c.clientWidth));
        if (PESTAÑAS[i] && PESTAÑAS[i] !== window.location.hash.slice(1).split('?')[0] && Math.abs(c.scrollLeft - i * c.clientWidth) < 2) {
          desdeDeslizar.current = true;
          navegar(PESTAÑAS[i], { replace: true });
        }
      }, 90);
    };
    // Al girar o cambiar el tamaño, se recoloca sin animación
    const alRedimensionar = () => { c.scrollLeft = PESTAÑAS.indexOf(window.location.hash.slice(1).split('?')[0] || '/') * c.clientWidth; };
    c.addEventListener('scroll', alDesplazar, { passive: true });
    window.addEventListener('resize', alRedimensionar);
    return () => { c.removeEventListener('scroll', alDesplazar); window.removeEventListener('resize', alRedimensionar); clearTimeout(parada); };
  }, [navegar]);

  return (
    <div className="marco" ref={marco}>
      <div ref={carril} className="carril">
        {PAGINAS.map((Pagina, i) => (
          <section key={PESTAÑAS[i]} ref={(el) => { paginas.current[i] = el; }} className="carril__pagina" aria-hidden={i !== indice} inert={i !== indice ? true : undefined}>
            <div className="pantalla">
              <Pagina />
            </div>
          </section>
        ))}
      </div>
      <div className="pie">
        {estado.tipo !== 'al-dia' ? (
          <div style={{ padding: '8px 20px', background: 'var(--ground)' }}>
            {estado.tipo === 'sin-conexion' ? <Aviso tipo="sin-conexion" texto={`SIN CONEXIÓN · ${estado.pendientes} CAMBIOS GUARDADOS EN EL MÓVIL`} /> : null}
            {estado.tipo === 'sincronizando' && estado.pendientes > 0 ? <Aviso tipo="sincronizando" texto={`SINCRONIZANDO ${estado.pendientes} CAMBIOS…`} /> : null}
            {estado.tipo === 'error' ? <Aviso tipo="error" texto="NO SE PUDO SINCRONIZAR · DETALLE EN MÁS" alReintentar={() => void sincronizar()} /> : null}
          </div>
        ) : null}
        <div ref={barra}><BarraPestanas /></div>
      </div>
    </div>
  );
}
