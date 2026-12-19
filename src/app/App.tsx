import { useEffect, useRef, useState } from 'react';
import { HashRouter, Navigate, Route, Routes, useLocation, useNavigate, useNavigationType } from 'react-router';
import { arrancarSincronizacion, limpiarNotificaciones, prepararSoloMovil, supabaseConfigurado, useSesion } from '../datos/index.ts';
import { ConPestanas, useAltoPantalla } from './ConPestanas.tsx';
import { Detalle } from './Detalle.tsx';
import { AccesoPage } from '../secciones/acceso/AccesoPage.tsx';
import { Landing } from '../secciones/acceso/Landing.tsx';
import { RutinaPage } from '../secciones/inicio/RutinaPage.tsx';
import { EntrenoPage } from '../secciones/entreno/EntrenoPage.tsx';
import { ResumenPage } from '../secciones/entreno/ResumenPage.tsx';
import { DiaPage } from '../secciones/calendario/DiaPage.tsx';
import { MusculoPage } from '../secciones/progreso/MusculoPage.tsx';
import { BibliotecaPage } from '../secciones/mas/BibliotecaPage.tsx';
import { FichaPage } from '../secciones/mas/FichaPage.tsx';
import { ObjetivosPage } from '../secciones/mas/ObjetivosPage.tsx';
import { RutinasPage } from '../secciones/mas/RutinasPage.tsx';
import { InformePage } from '../secciones/mas/InformePage.tsx';
import { HojaNovedades, NovedadesPage } from '../secciones/novedades/Novedades.tsx';
import { hayNovedadesSinVer } from '../secciones/novedades/versiones.ts';
import { RutinaCompartidaPage } from '../secciones/compartir/RutinaCompartidaPage.tsx';

/**
 * Rutas de la app. Se usa HashRouter (…/carga/#/progreso) porque GitHub Pages
 * no sabe servir rutas inventadas: así cualquier enlace abre la app.
 */
/**
 * Desde el entreno, el gesto de atrás/adelante del iPhone recorre el historial, que puede tener pestañas viejas
 * (Progreso, Calendario…). Si se sale del entreno con ese gesto, siempre se va a Inicio.
 */
function SalidaDelEntreno() {
  const { pathname } = useLocation();
  const tipo = useNavigationType();
  const navegar = useNavigate();
  const anterior = useRef(pathname);
  useEffect(() => {
    const venia = anterior.current;
    anterior.current = pathname;
    if (tipo === 'POP' && venia === '/entreno' && pathname !== '/' && !pathname.startsWith('/entreno')) navegar('/', { replace: true });
  }, [pathname, tipo, navegar]);
  return null;
}

export function App() {
  const sesion = useSesion();
  const [verAcceso, setVerAcceso] = useState(veAccesoDirecto);
  const [novedades, setNovedades] = useState(hayNovedadesSinVer);
  // Alto real de la pantalla para toda la app (la del entreno lo usa para dejar fijas cabecera y pie)
  useAltoPantalla();
  // Al tocar una notificación con la app ya abierta, el service worker pide abrir una pantalla (p. ej. «Terminar»)
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const oir = (ev: MessageEvent) => {
      const d = ev.data as { tipo?: string; ruta?: string } | null;
      if (d?.tipo === 'abrir' && typeof d.ruta === 'string' && d.ruta.startsWith('/entreno')) location.hash = `#${d.ruta}`;
    };
    navigator.serviceWorker.addEventListener('message', oir);
    return () => navigator.serviceWorker.removeEventListener('message', oir);
  }, []);
  // Al volver a la app se quitan las notificaciones del descanso que se hayan quedado en la pantalla
  useEffect(() => {
    const alVolver = () => { if (document.visibilityState === 'visible') void limpiarNotificaciones(); };
    alVolver();
    document.addEventListener('visibilitychange', alVolver);
    return () => document.removeEventListener('visibilitychange', alVolver);
  }, []);
  // Los enlaces de rutina compartida (#/r/CÓDIGO) se ven aparte, con o sin cuenta
  const [compartida, setCompartida] = useState(() => location.hash.startsWith('#/r/'));
  useEffect(() => {
    const oir = () => setCompartida(location.hash.startsWith('#/r/'));
    addEventListener('hashchange', oir);
    return () => removeEventListener('hashchange', oir);
  }, []);

  useEffect(() => {
    if (!supabaseConfigurado) void prepararSoloMovil();
  }, []);

  useEffect(() => {
    if (sesion) return arrancarSincronizacion();
  }, [sesion]);

  // Cuando ya se sabe si hay sesión, el logo hace el «pop» de salida y la pantalla de arranque se desvanece.
  // Se espera a que haya terminado el «pop» de entrada y se vea un momento (mínimo ~1,1 s desde que se abrió).
  useEffect(() => {
    if (sesion === undefined) return;
    const el = document.getElementById('arranque');
    if (!el) return;
    let quitar: ReturnType<typeof setTimeout>;
    const t = setTimeout(() => {
      el.classList.add('sale');
      quitar = setTimeout(() => el.remove(), 750);
    }, Math.max(0, 1100 - performance.now()));
    return () => { clearTimeout(t); clearTimeout(quitar); };
  }, [sesion]);

  if (sesion === undefined) return <div className="pantalla" aria-busy="true" />;

  return (
    <HashRouter>
      <SalidaDelEntreno />
      {compartida ? (
        // Rutina compartida: se ve con o sin cuenta (es lo que abre el enlace del amigo)
        <Routes>
          <Route path="/r/:codigo" element={<RutinaCompartidaPage />} />
        </Routes>
      ) : supabaseConfigurado && !sesion ? (
        <Routes>
          <Route path="*" element={verAcceso ? <AccesoPage /> : <Landing alEntrar={() => { try { sessionStorage.setItem('carga-acceso', '1'); } catch { /* sin almacenamiento */ } setVerAcceso(true); scrollTo(0, 0); }} />} />
        </Routes>
      ) : (
        <Routes>
          {/* Las cuatro pestañas las pinta el marco a la vez (para poder deslizar entre ellas) */}
          <Route element={<ConPestanas />}>
            <Route path="/" element={null} />
            <Route path="/calendario" element={null} />
            <Route path="/progreso" element={null} />
            <Route path="/mas" element={null} />
          </Route>
          <Route path="/rutina/:id" element={<Detalle><RutinaPage /></Detalle>} />
          <Route path="/entreno" element={<Detalle deslizable={false} animar={false}><EntrenoPage /></Detalle>} />
          <Route path="/entreno/resumen/:id" element={<Detalle deslizable={false} animar={false}><ResumenPage /></Detalle>} />
          <Route path="/calendario/:id" element={<Detalle><DiaPage /></Detalle>} />
          <Route path="/progreso/musculo/:id" element={<Detalle><MusculoPage /></Detalle>} />
          <Route path="/mas/rutinas" element={<Detalle><RutinasPage /></Detalle>} />
          <Route path="/mas/informe" element={<Detalle><InformePage /></Detalle>} />
          <Route path="/mas/biblioteca" element={<Detalle><BibliotecaPage /></Detalle>} />
          <Route path="/mas/ejercicio/:id" element={<Detalle><FichaPage /></Detalle>} />
          <Route path="/mas/objetivos" element={<Detalle><ObjetivosPage /></Detalle>} />
          <Route path="/mas/novedades" element={<Detalle><NovedadesPage /></Detalle>} />
          <Route path="/mas/importar" element={<Detalle><RutinaCompartidaPage importar /></Detalle>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      )}
      {novedades && (sesion || !supabaseConfigurado) && !compartida ? <HojaNovedades alCerrar={() => setNovedades(false)} /> : null}
    </HashRouter>
  );
}

/** La portada solo la ve quien abre el enlace en el navegador. La app instalada, quien ya pulsó «Entrar»
    o quien vuelve de Google van directos al acceso. */
function veAccesoDirecto(): boolean {
  const instalada = (navigator as Navigator & { standalone?: boolean }).standalone === true
    || window.matchMedia('(display-mode: standalone)').matches;
  let pulsado = false;
  try { pulsado = sessionStorage.getItem('carga-acceso') === '1'; } catch { /* sin almacenamiento */ }
  const vuelveDeGoogle = /[?&#](code|error)=/.test(location.search + location.hash);
  return instalada || pulsado || vuelveDeGoogle;
}
