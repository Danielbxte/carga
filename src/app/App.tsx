import { useEffect } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router';
import { arrancarSincronizacion, prepararSoloMovil, supabaseConfigurado, useSesion } from '../datos/index.ts';
import { ConPestanas } from './ConPestanas.tsx';
import { AccesoPage } from '../secciones/acceso/AccesoPage.tsx';
import { InicioPage } from '../secciones/inicio/InicioPage.tsx';
import { RutinaPage } from '../secciones/inicio/RutinaPage.tsx';
import { EntrenoPage } from '../secciones/entreno/EntrenoPage.tsx';
import { ResumenPage } from '../secciones/entreno/ResumenPage.tsx';
import { CalendarioPage } from '../secciones/calendario/CalendarioPage.tsx';
import { DiaPage } from '../secciones/calendario/DiaPage.tsx';
import { ProgresoPage } from '../secciones/progreso/ProgresoPage.tsx';
import { MusculoPage } from '../secciones/progreso/MusculoPage.tsx';
import { MasPage } from '../secciones/mas/MasPage.tsx';
import { BibliotecaPage } from '../secciones/mas/BibliotecaPage.tsx';
import { FichaPage } from '../secciones/mas/FichaPage.tsx';
import { ObjetivosPage } from '../secciones/mas/ObjetivosPage.tsx';

/**
 * Rutas de la app. Se usa HashRouter (…/carga/#/progreso) porque GitHub Pages
 * no sabe servir rutas inventadas: así cualquier enlace abre la app.
 */
export function App() {
  const sesion = useSesion();

  useEffect(() => {
    if (!supabaseConfigurado) void prepararSoloMovil();
  }, []);

  useEffect(() => {
    if (sesion) return arrancarSincronizacion();
  }, [sesion]);

  // Cuando ya se sabe si hay sesión, se desvanece la pantalla de arranque (mínimo ~0,75 s desde que se abrió)
  useEffect(() => {
    if (sesion === undefined) return;
    const el = document.getElementById('arranque');
    if (!el) return;
    const t = setTimeout(() => {
      el.style.opacity = '0';
      setTimeout(() => el.remove(), 480);
    }, Math.max(0, 750 - performance.now()));
    return () => clearTimeout(t);
  }, [sesion]);

  if (sesion === undefined) return <div className="pantalla" aria-busy="true" />;

  return (
    <HashRouter>
      {supabaseConfigurado && !sesion ? (
        <Routes>
          <Route path="*" element={<AccesoPage />} />
        </Routes>
      ) : (
        <Routes>
          <Route element={<ConPestanas />}>
            <Route path="/" element={<InicioPage />} />
            <Route path="/calendario" element={<CalendarioPage />} />
            <Route path="/progreso" element={<ProgresoPage />} />
            <Route path="/mas" element={<MasPage />} />
          </Route>
          <Route path="/rutina/:id" element={<RutinaPage />} />
          <Route path="/entreno" element={<EntrenoPage />} />
          <Route path="/entreno/resumen/:id" element={<ResumenPage />} />
          <Route path="/calendario/:id" element={<DiaPage />} />
          <Route path="/progreso/musculo/:id" element={<MusculoPage />} />
          <Route path="/mas/biblioteca" element={<BibliotecaPage />} />
          <Route path="/mas/ejercicio/:id" element={<FichaPage />} />
          <Route path="/mas/objetivos" element={<ObjetivosPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      )}
    </HashRouter>
  );
}
