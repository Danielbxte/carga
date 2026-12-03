import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { Aviso, BarraPestanas } from '../ui/index.ts';
import { sincronizar } from '../datos/index.ts';
import { useEstadoSync } from './useEstadoSync.ts';
import { InicioPage } from '../secciones/inicio/InicioPage.tsx';
import { CalendarioPage } from '../secciones/calendario/CalendarioPage.tsx';
import { ProgresoPage } from '../secciones/progreso/ProgresoPage.tsx';
import { MasPage } from '../secciones/mas/MasPage.tsx';

const PESTAÑAS = ['/', '/calendario', '/progreso', '/mas'];
const PAGINAS = [InicioPage, CalendarioPage, ProgresoPage, MasPage];

/**
 * Marco de las cuatro secciones. Las cuatro páginas están una al lado de otra en un carril
 * con desplazamiento horizontal nativo y «imán» (scroll-snap): al deslizar, la página actual
 * sale y la siguiente entra a la vez, con la suavidad de iOS. Cada página tiene su propio
 * desplazamiento vertical, y la barra de pestañas y el aviso de sincronización quedan fijos abajo.
 */
export function ConPestanas() {
  const estado = useEstadoSync();
  const navegar = useNavigate();
  const { pathname } = useLocation();
  const carril = useRef<HTMLDivElement>(null);
  const barra = useRef<HTMLDivElement>(null);
  const pie = useRef<HTMLDivElement>(null);
  const indice = Math.max(0, PESTAÑAS.indexOf(pathname));
  const desdeDeslizar = useRef(false);
  const [listo, setListo] = useState(false);

  // Posición inicial sin animación
  useLayoutEffect(() => {
    const c = carril.current;
    if (!c) return;
    c.scrollLeft = indice * c.clientWidth;
    barra.current?.style.setProperty('--progreso', String(indice));
    setListo(true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // El contenido deja al final el hueco que ocupa el pie fijo (barra + aviso), para que nada quede tapado
  useEffect(() => {
    const p = pie.current, c = carril.current;
    if (!p || !c) return;
    const ro = new ResizeObserver(() => c.style.setProperty('--alto-pie', `${p.offsetHeight + 12}px`));
    ro.observe(p);
    return () => ro.disconnect();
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
    <div style={{ height: '100dvh', overflow: 'hidden', position: 'relative' }}>
      <div ref={carril} className="carril">
        {PAGINAS.map((Pagina, i) => (
          <section key={PESTAÑAS[i]} className="carril__pagina" aria-hidden={i !== indice} inert={i !== indice ? true : undefined}>
            <div className="pantalla">
              <Pagina />
            </div>
          </section>
        ))}
      </div>
      <div ref={pie} className="pie-fijo">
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
