import { useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Cabecera, Dialogo, FilaMenu, Interruptor, Selector, Titulo } from '../../ui/index.ts';
import { formatoReloj } from '../../ui/Descanso.tsx';
import { cambiarPerfil, db, salir, sincronizar, supabaseConfigurado, useEjerciciosFilas, useObjetivosPersonalizados, usePerfil, useRutinas, useSesion } from '../../datos/index.ts';
import { useEstadoSync } from '../../app/useEstadoSync.ts';
import { exportarCSV, hacerCopia, restaurarCopia } from './acciones.ts';

const corta = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' });

/** Fila con varias opciones excluyentes (botones). */
function Opciones<T extends string | number>({ texto, valor, opciones, alCambiar }: { texto: string; valor: T; opciones: { valor: T; texto: string }[]; alCambiar: (v: T) => void }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '12px 0', borderBottom: '1px solid var(--hairline)' }}>
      <span style={{ font: '500 17px var(--font-display)', color: 'var(--ink)' }}>{texto}</span>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${opciones.length}, minmax(0, 1fr))`, gap: 6 }}>
        {opciones.map((o) => (
          <button key={String(o.valor)} type="button" aria-pressed={valor === o.valor} onClick={() => alCambiar(o.valor)}
            className={`c-btn ${valor === o.valor ? 'c-btn--accent' : 'c-btn--outline'}`} style={{ minHeight: 36, padding: '0 6px', fontSize: 12 }}>{o.texto}</button>
        ))}
      </div>
    </div>
  );
}

/** Más: biblioteca, objetivos, ajustes, tus datos y la cuenta. */
export function MasPage() {
  const perfil = usePerfil();
  const ejercicios = useEjerciciosFilas();
  const rutinas = useRutinas();
  const personalizados = useObjetivosPersonalizados();
  const sesion = useSesion();
  const sync = useEstadoSync();
  const ultimaCopia = useLiveQuery(() => db.meta.get('ultima_copia'), []);
  const [diag, setDiag] = useState<string | null>(null);
  const [csv, setCsv] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [confirmarSalir, setConfirmarSalir] = useState(false);
  const archivo = useRef<HTMLInputElement>(null);

  const cambiar = (c: Parameters<typeof cambiarPerfil>[1]) => void cambiarPerfil(perfil, c);
  const estadoSync = sync.tipo === 'al-dia' ? (sync.ultima ? `AL DÍA · ${new Date(sync.ultima).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}` : 'AL DÍA')
    : sync.tipo === 'sin-conexion' ? `SIN CONEXIÓN · ${sync.pendientes} PENDIENTES` : sync.tipo === 'sincronizando' ? 'SINCRONIZANDO…' : 'ERROR · TOCA EL AVISO PARA REINTENTAR';

  const restaurar = async (f: File | undefined) => {
    if (!f) return;
    try { setAviso(`Copia restaurada: ${await restaurarCopia(f)} filas.`); }
    catch (e) { setAviso(e instanceof Error ? e.message : 'No se pudo leer la copia.'); }
    if (archivo.current) archivo.current.value = '';
  };

  return (
    <>
      <Cabecera izquierda="//// MÁS" derecha={<button type="button" className="c-label" onClick={() => setDiag(diag ? null : medirPantalla())} style={{ background: 'none', border: 0, padding: 0, color: 'inherit' }}>CARGA 1.0</button>}><Titulo>Más</Titulo></Cabecera>
      {diag ? <pre data-seleccionable onClick={() => setDiag(medirPantalla())} style={{ margin: '0 20px', padding: 12, border: '1px solid var(--line-strong)', font: '400 12px/1.5 var(--font-mono)', color: 'var(--ink)', whiteSpace: 'pre-wrap' }}>{diag}</pre> : null}
      <div className="pantalla__contenido pantalla__contenido--secciones">
        <span className="c-label">ENTRENAMIENTO</span>
        <div>
          <FilaMenu texto="Rutinas" detalle={String(rutinas.length)} a="/mas/rutinas" />
          <FilaMenu texto="Biblioteca de ejercicios" detalle={String(ejercicios.length)} a="/mas/biblioteca" />
          <FilaMenu texto="Objetivo de series" detalle={`GENERAL ${perfil.objetivo_series}${personalizados.size ? ` · ${personalizados.size} PERSONALIZADOS` : ''}`} a="/mas/objetivos" />
        </div>

        <span className="c-label">AJUSTES</span>
        <div>
          <FilaMenu texto="Descanso por defecto" detalle="SI EL EJERCICIO NO TIENE EL SUYO"
            control={<Selector etiqueta="descanso" valor={perfil.descanso_seg} paso={15} min={30} max={600} formato={formatoReloj} alCambiar={(v) => cambiar({ descanso_seg: v })} />} />
          <FilaMenu texto="Mostrar rutinas predefinidas" detalle="EMPUJE, TRACCIÓN, PIERNA, ANTERIOR, POSTERIOR Y FULL BODY"
            control={<Interruptor etiqueta="Mostrar rutinas predefinidas" activo={perfil.mostrar_predefinidas !== false} alCambiar={(v) => cambiar({ mostrar_predefinidas: v })} />} />
          <FilaMenu texto="Entrenamientos por semana" detalle={`OBJETIVO · LA RACHA PIDE ${Math.max(1, perfil.objetivo_semanal - 2)}`}
            control={<Selector etiqueta="entrenamientos por semana" valor={perfil.objetivo_semanal} min={1} max={7} alCambiar={(v) => cambiar({ objetivo_semanal: v })} />} />
        </div>

        <span className="c-label">OBJETIVO DE CADA SERIE</span>
        <div>
          <FilaMenu texto="RIR objetivo" detalle="REPETICIONES EN RESERVA QUE BUSCAS"
            control={<Selector etiqueta="RIR objetivo" valor={perfil.rir_objetivo} min={0} max={4} alCambiar={(v) => cambiar({ rir_objetivo: v })} />} />
          <FilaMenu texto="Repeticiones mínimas" detalle="EJERCICIOS NUEVOS"
            control={<Selector etiqueta="repeticiones mínimas por defecto" valor={perfil.sug_reps_min} min={1} max={perfil.sug_reps_max - 1} alCambiar={(v) => cambiar({ sug_reps_min: v })} />} />
          <FilaMenu texto="Repeticiones máximas" detalle="EJERCICIOS NUEVOS"
            control={<Selector etiqueta="repeticiones máximas por defecto" valor={perfil.sug_reps_max} min={perfil.sug_reps_min + 1} max={50} alCambiar={(v) => cambiar({ sug_reps_max: v })} />} />
        </div>

        <span className="c-label">AVISO DE ESTANCAMIENTO</span>
        <div>
          <FilaMenu texto="Aviso de estancamiento" detalle="DURANTE EL ENTRENAMIENTO"
            control={<Interruptor etiqueta="Aviso de estancamiento" activo={perfil.aviso_estancamiento} alCambiar={(v) => cambiar({ aviso_estancamiento: v })} />} />
          <div style={{ opacity: perfil.aviso_estancamiento ? 1 : 0.45, pointerEvents: perfil.aviso_estancamiento ? undefined : 'none' }}>
            <FilaMenu texto="Sesiones sin mejorar" detalle="ANTES DE AVISAR"
              control={<Selector etiqueta="sesiones sin mejorar" valor={perfil.estanc_sesiones} min={2} max={6} alCambiar={(v) => cambiar({ estanc_sesiones: v })} />} />
            <Opciones texto="Qué cuenta como mejora" valor={perfil.estanc_metrica} alCambiar={(v) => cambiar({ estanc_metrica: v })}
              opciones={[{ valor: 'rm', texto: '1RM EST.' }, { valor: 'carga', texto: 'CARGA MÁX.' }, { valor: 'tonelaje', texto: 'TONELAJE' }]} />
            <FilaMenu texto="Mejora mínima" detalle="POR DEBAJO NO CUENTA COMO MEJORA"
              control={<Selector etiqueta="mejora mínima" valor={Number(perfil.estanc_minimo)} paso={0.5} min={0} max={10} formato={(v) => `${String(v).replace('.', ',')} %`} alCambiar={(v) => cambiar({ estanc_minimo: v })} />} />
          </div>
        </div>

        <span className="c-label">PANTALLA</span>
        <div>
          <FilaMenu texto="Pantalla encendida" detalle="DURANTE EL ENTRENAMIENTO"
            control={<Interruptor etiqueta="Pantalla encendida" activo={perfil.pantalla_encendida} alCambiar={(v) => cambiar({ pantalla_encendida: v })} />} />
        </div>

        <span className="c-label">DATOS</span>
        <div>
          <FilaMenu texto="Informe de progreso" detalle="PDF" a="/mas/informe" />
          <FilaMenu texto="Exportar a Excel (CSV)" detalle={csv ? `${csv.toUpperCase()} ✓` : '↓'} alPulsar={async () => setCsv(await exportarCSV())} />
          <FilaMenu texto="Copia de seguridad" detalle={ultimaCopia ? `ÚLTIMA: ${corta.format(new Date(ultimaCopia.valor)).toUpperCase()}` : 'NUNCA'} alPulsar={() => void hacerCopia()} />
          <FilaMenu texto="Restaurar copia" alPulsar={() => archivo.current?.click()} />
          <input ref={archivo} type="file" accept="application/json,.json" hidden onChange={(e) => void restaurar(e.target.files?.[0])} />
        </div>

        <span className="c-label">CUENTA</span>
        <div>
          {supabaseConfigurado ? (
            <>
              <FilaMenu texto="Sincronización" control={<span className="c-row__meta">{estadoSync}</span>} />
              {sync.tipo === 'error' ? (
                <div style={{ padding: '10px 12px', border: '1px solid var(--drop)', margin: '4px 0 8px', display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <span className="c-label" style={{ color: 'var(--drop)' }}>MOTIVO DEL ERROR · {sync.pendientes} CAMBIOS PENDIENTES</span>
                  <span data-seleccionable style={{ font: '400 13px/1.4 var(--font-mono)', color: 'var(--ink)', wordBreak: 'break-word' }}>{sync.mensaje}</span>
                  <button type="button" className="c-label" onClick={() => void sincronizar()} style={{ background: 'none', border: 0, padding: '8px 0', textAlign: 'left', color: 'var(--accent-light)' }}>REINTENTAR AHORA →</button>
                </div>
              ) : null}
              <FilaMenu texto="Correo" control={<span className="c-row__meta">{sesion?.user.email?.toUpperCase() ?? '—'}</span>} />
              <FilaMenu texto="Cerrar sesión" alPulsar={() => setConfirmarSalir(true)} />
            </>
          ) : (
            <FilaMenu texto="Sin cuenta" control={<span className="c-row__meta">LOS DATOS SOLO ESTÁN EN ESTE MÓVIL</span>} />
          )}
        </div>
      </div>

      <Dialogo peligro={false} abierto={aviso !== null} titulo="Restaurar copia" texto={aviso ?? ''} confirmar="Vale" alConfirmar={() => setAviso(null)} alCancelar={() => setAviso(null)} />
      <Dialogo abierto={confirmarSalir} titulo="¿Cerrar sesión?" texto="Se borra la copia de este móvil. Tus datos siguen en tu cuenta; los cambios sin subir se perderían." confirmar="Cerrar sesión"
        alCancelar={() => setConfirmarSalir(false)} alConfirmar={() => void salir()} />
    </>
  );
}

/** Diagnóstico del alto de pantalla (toca «CARGA 1.0» en Más). */
function medirPantalla(): string {
  const sonda = document.createElement('div');
  sonda.style.cssText = 'position:fixed;top:0;left:0;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom);visibility:hidden';
  document.body.appendChild(sonda);
  const cs = getComputedStyle(sonda);
  const marco = document.querySelector('.marco')?.getBoundingClientRect();
  const datos = [
    `iOS ${navigator.userAgent.match(/OS (\d+[_\d]*)/)?.[1]?.replace(/_/g, '.') ?? '?'}`,
    `instalada ${(navigator as Navigator & { standalone?: boolean }).standalone === true}`,
    `screen ${screen.width}×${screen.height}`,
    `innerHeight ${window.innerHeight}`,
    `visualViewport ${window.visualViewport?.height ?? '?'}`,
    `clientHeight ${document.documentElement.clientHeight}`,
    `safe top ${cs.paddingTop} · bottom ${cs.paddingBottom}`,
    `--alto-app ${getComputedStyle(document.documentElement).getPropertyValue('--alto-app')}`,
    `marco top ${marco?.top} · alto ${marco?.height}`,
    `scrollY ${window.scrollY}`,
  ];
  sonda.remove();
  return datos.join('\n');
}
