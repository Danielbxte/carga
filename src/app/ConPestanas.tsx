import { useEffect, useRef, useState, type TouchEvent } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router';
import { Aviso, BarraPestanas } from '../ui/index.ts';
import { escucharSync, estadoSync, sincronizar, type EstadoSync } from '../datos/index.ts';

const PESTAÑAS = ['/', '/calendario', '/progreso', '/mas'];
const BORDE = 24; // px junto a los bordes: se dejan para el gesto de volver de iOS

/** ¿Hay algo que ya se desliza de lado (filtros, tiras, gráficas) entre el dedo y el marco? */
function deslizaDeLado(objetivo: EventTarget | null, marco: HTMLElement): boolean {
  for (let el = objetivo as HTMLElement | null; el && el !== marco; el = el.parentElement) {
    if (el.dataset?.sinDeslizar !== undefined) return true;
    if (el.matches?.('input, textarea, select, [role="slider"]')) return true;
    const estilo = getComputedStyle(el);
    if ((estilo.overflowX === 'auto' || estilo.overflowX === 'scroll') && el.scrollWidth > el.clientWidth + 2) return true;
  }
  return false;
}

/**
 * Marco de las cuatro secciones: contenido, aviso de sincronización y barra de pestañas.
 * Deslizar a izquierda o derecha pasa a la pestaña de al lado; la pantalla sigue al dedo.
 */
export function ConPestanas() {
  const estado = useEstadoSync();
  const navegar = useNavigate();
  const { pathname } = useLocation();
  const marco = useRef<HTMLDivElement>(null);
  const toque = useRef<{ x: number; y: number; t: number; eje: 'x' | 'y' | null } | null>(null);
  const [desplazamiento, setDesplazamiento] = useState(0);
  const [animando, setAnimando] = useState(false);
  const indice = PESTAÑAS.indexOf(pathname);

  const empezar = (e: TouchEvent) => {
    const t = e.touches[0];
    if (indice < 0 || e.touches.length > 1 || animando || !marco.current) return;
    if (t.clientX < BORDE || t.clientX > window.innerWidth - BORDE) return;
    if (document.querySelector('.capa') || deslizaDeLado(e.target, marco.current)) return;
    toque.current = { x: t.clientX, y: t.clientY, t: Date.now(), eje: null };
  };

  const mover = (e: TouchEvent) => {
    const a = toque.current;
    if (!a) return;
    const t = e.touches[0];
    const dx = t.clientX - a.x, dy = t.clientY - a.y;
    if (!a.eje) {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      a.eje = Math.abs(dx) > Math.abs(dy) * 1.2 ? 'x' : 'y';
    }
    if (a.eje !== 'x') return;
    const sinVecina = (dx > 0 && indice === 0) || (dx < 0 && indice === PESTAÑAS.length - 1);
    setDesplazamiento(sinVecina ? dx / 4 : dx);
  };

  const soltar = () => {
    const a = toque.current;
    toque.current = null;
    if (!a || a.eje !== 'x') return;
    const ancho = window.innerWidth;
    const velocidad = Math.abs(desplazamiento) / Math.max(1, Date.now() - a.t);
    const destino = indice + (desplazamiento < 0 ? 1 : -1);
    const cambia = destino >= 0 && destino < PESTAÑAS.length && (Math.abs(desplazamiento) > ancho * 0.28 || velocidad > 0.5);
    setAnimando(true);
    if (!cambia) {
      setDesplazamiento(0);
      setTimeout(() => setAnimando(false), 260);
      return;
    }
    const lado = desplazamiento < 0 ? -1 : 1;
    setDesplazamiento(lado * ancho);
    setTimeout(() => {
      navegar(PESTAÑAS[destino]);
      // La nueva pestaña entra desde el lado contrario
      setAnimando(false);
      setDesplazamiento(-lado * ancho * 0.35);
      requestAnimationFrame(() => requestAnimationFrame(() => {
        setAnimando(true);
        setDesplazamiento(0);
        setTimeout(() => setAnimando(false), 260);
      }));
    }, 200);
  };

  return (
    <div className="pantalla" style={{ overflowX: 'hidden' }}>
      <div ref={marco} onTouchStart={empezar} onTouchMove={mover} onTouchEnd={soltar} onTouchCancel={soltar}
        style={{
          flex: 1, display: 'flex', flexDirection: 'column', touchAction: 'pan-y',
          transform: desplazamiento ? `translate3d(${desplazamiento}px, 0, 0)` : undefined,
          opacity: 1 - Math.min(0.35, Math.abs(desplazamiento) / (window.innerWidth * 2)),
          transition: animando ? 'transform 240ms var(--ease-ios), opacity 240ms var(--ease-ios)' : 'none',
        }}>
        <Outlet />
      </div>
      {estado.tipo !== 'al-dia' ? (
        <div style={{ padding: '0 20px 12px' }}>
          {estado.tipo === 'sin-conexion' ? <Aviso tipo="sin-conexion" texto={`SIN CONEXIÓN · ${estado.pendientes} CAMBIOS GUARDADOS EN EL MÓVIL`} /> : null}
          {estado.tipo === 'sincronizando' && estado.pendientes > 0 ? <Aviso tipo="sincronizando" texto={`SINCRONIZANDO ${estado.pendientes} CAMBIOS…`} /> : null}
          {estado.tipo === 'error' ? <Aviso tipo="error" texto="NO SE PUDO SINCRONIZAR · DETALLE EN MÁS" alReintentar={() => void sincronizar()} /> : null}
        </div>
      ) : null}
      <BarraPestanas />
    </div>
  );
}

export function useEstadoSync(): EstadoSync {
  const [estado, setEstado] = useState(estadoSync());
  useEffect(() => escucharSync(setEstado), []);
  return estado;
}
