import { useEffect, useState, type ReactNode } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { Boton, Cabecera, Dialogo, ListaOrdenable, Selector } from '../../ui/index.ts';
import { formatoReloj } from '../../ui/Descanso.tsx';
import { ultimaVez } from '../../dominio/index.ts';
import { guardar, useBorrador, useEjerciciosFilas, useEntrenos, usePerfil, useRutina, type EjercicioFila, type RutinaEjercicio } from '../../datos/index.ts';
import { iniciarEntreno } from '../entreno/acciones.ts';
import { ElegirEjercicio } from '../entreno/ElegirEjercicio.tsx';
import { CompartirRutina } from '../compartir/CompartirRutina.tsx';
import { supabaseConfigurado } from '../../datos/index.ts';
import { añadirALaRutina, borrarRutina, cambiarRutina, cambiarSeries, descartarRecuperables, ejerciciosRecuperables, ordenarLineas, quitarDeLaRutina, recuperarEjercicios, type LineaEntreno } from './acciones.ts';

/**
 * Rutina: nombre, código y ejercicios. Cada ejercicio se despliega para fijar sus series
 * (de esta rutina) y su rango de reps y descanso (de la ficha del ejercicio).
 */
export function RutinaPage() {
  const { id } = useParams();
  const navegar = useNavigate();
  const datos = useRutina(id);
  const ejercicios = useEjerciciosFilas();
  const entrenos = useEntrenos();
  const borrador = useBorrador();
  const perfil = usePerfil();
  const [nombre, setNombre] = useState('');
  const [lineas, setLineas] = useState<RutinaEjercicio[]>([]);
  const [abierto, setAbierto] = useState<string | null>(null);
  const [elegir, setElegir] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  // Ejercicios del último entreno con esta rutina que se quedaron fuera de ella (p. ej. sin series hechas)
  const [recuperables, setRecuperables] = useState<LineaEntreno[]>([]);
  const nLineas = datos?.lineas.length ?? 0;
  useEffect(() => {
    if (!id) return;
    let vivo = true;
    void ejerciciosRecuperables(id).then((r) => { if (vivo) setRecuperables(r); });
    return () => { vivo = false; };
  }, [id, nLineas]);

  useEffect(() => {
    if (!datos) return;
    setNombre(datos.rutina.nombre);
  }, [datos?.rutina.id, datos?.rutina.nombre]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (datos) setLineas(datos.lineas); }, [datos]);

  if (datos === undefined) return <div className="pantalla" aria-busy="true" />;
  if (datos === null) return <Navigate to="/" replace />;
  const { rutina } = datos;

  const ficha = (ejercicioId: string) => ejercicios.find((e) => e.id === ejercicioId);
  const deLaUltimaVez = (ejercicioId: string) => {
    const u = entrenos ? ultimaVez(entrenos, ejercicioId) : null;
    return u ? u.series.filter((s) => !s.esDropset).length : 3;
  };
  const seriesDe = (l: RutinaEjercicio) => l.series ?? deLaUltimaVez(l.ejercicio_id);
  const total = lineas.reduce((a, l) => a + seriesDe(l), 0);
  const guardarTextos = () => void cambiarRutina(rutina, { nombre });
  const cambiarFicha = (f: EjercicioFila, cambios: Partial<EjercicioFila>) => void guardar('ejercicios', [{ ...f, ...cambios }]);

  const empezar = async () => {
    guardarTextos();
    if (!borrador && entrenos) await iniciarEntreno(rutina.id, entrenos);
    navegar('/entreno');
  };

  return (
    <div className="pantalla pantalla--pie">
      <Cabecera izquierda="RUTINAS" volverA="/mas/rutinas" derecha="RUTINA">
        <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span className="c-label">NOMBRE DE LA RUTINA</span>
          <input className="c-field" value={nombre} onChange={(e) => setNombre(e.target.value)} onBlur={guardarTextos} style={{ textAlign: 'left', padding: '0 12px' }} />
        </label>
        <span className="c-label">{lineas.length} EJERCICIOS · {total} SERIES</span>
      </Cabecera>

      <div className="pantalla__contenido">
        {recuperables.length ? (
          <div style={{ border: '1px solid var(--line-strong)', padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span className="c-label" style={{ color: 'var(--ink)' }}>
              EN TU ÚLTIMO ENTRENO HABÍA {recuperables.length} {recuperables.length === 1 ? 'EJERCICIO QUE NO ESTÁ' : 'EJERCICIOS QUE NO ESTÁN'} EN LA RUTINA
            </span>
            <span style={{ color: 'var(--text)', fontSize: 15 }}>{recuperables.map((r) => ficha(r.ejercicio_id)?.nombre ?? 'Ejercicio').join(', ')}</span>
            <div style={{ display: 'flex', gap: 16 }}>
              <button type="button" className="c-label" onClick={async () => { await recuperarEjercicios(rutina.id, recuperables); setRecuperables([]); }}
                style={{ background: 'none', border: 0, padding: '8px 0', color: 'var(--accent-light)', cursor: 'pointer' }}>AÑADIRLOS →</button>
              <button type="button" className="c-label" onClick={() => { setRecuperables([]); void descartarRecuperables(); }}
                style={{ background: 'none', border: 0, padding: '8px 0', color: 'var(--muted)', cursor: 'pointer' }}>AHORA NO</button>
            </div>
          </div>
        ) : null}
        <ListaOrdenable
          elementos={lineas}
          clave={(l) => l.id}
          etiqueta={(l) => ficha(l.ejercicio_id)?.nombre ?? 'ejercicio'}
          alOrdenar={(nuevas) => { setAbierto(null); setLineas(nuevas); void ordenarLineas(nuevas); }}
          pintar={(l, i) => {
            const f = ficha(l.ejercicio_id);
            const desplegado = abierto === l.id;
            return (
              <div>
                <button type="button" aria-expanded={desplegado} onClick={() => setAbierto(desplegado ? null : l.id)}
                  style={{ display: 'grid', gridTemplateColumns: '28px minmax(0, 1fr) auto 20px', alignItems: 'center', gap: 8, minHeight: 52, width: '100%', background: 'none', border: 0, padding: '0 8px 0 0', textAlign: 'left', cursor: 'pointer', color: 'var(--ink)' }}>
                  <span className="c-label">{String(i + 1).padStart(2, '0')}</span>
                  <span style={{ font: '500 17px var(--font-display)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f?.nombre ?? '—'}</span>
                  <span className="c-label" style={{ color: l.series ? 'var(--accent-light)' : undefined }}>{seriesDe(l)} × {f ? `${f.reps_min}–${f.reps_max}` : ''}</span>
                  <span className="c-label" style={{ textAlign: 'center' }}>{desplegado ? '−' : '+'}</span>
                </button>
                {desplegado && f ? (
                  <div style={{ display: 'flex', flexDirection: 'column', padding: '0 8px 12px 0', animation: 'c-sheet-in var(--dur-enter) var(--ease-ios) both' }}>
                    <Ajuste texto="Series" detalle={l.series ? 'FIJAS EN ESTA RUTINA' : `COMO LA ÚLTIMA VEZ (${deLaUltimaVez(l.ejercicio_id)})`}>
                      <Selector etiqueta={`series de ${f.nombre}`} valor={seriesDe(l)} min={1} max={10}
                        alCambiar={(v) => { setLineas(lineas.map((x) => (x.id === l.id ? { ...x, series: v } : x))); void cambiarSeries(l, v); }} />
                    </Ajuste>
                    <Ajuste texto="Repeticiones mínimas" detalle="DE LA FICHA DEL EJERCICIO">
                      <Selector etiqueta="reps mínimas" valor={f.reps_min} min={1} max={f.reps_max - 1} alCambiar={(v) => cambiarFicha(f, { reps_min: v })} />
                    </Ajuste>
                    <Ajuste texto="Repeticiones máximas" detalle="SI LLEGAS, TOCA SUBIR CARGA">
                      <Selector etiqueta="reps máximas" valor={f.reps_max} min={f.reps_min + 1} max={50} alCambiar={(v) => cambiarFicha(f, { reps_max: v })} />
                    </Ajuste>
                    <Ajuste texto="Descanso" detalle={f.descanso_seg === null ? 'EL GENERAL' : 'PROPIO DE ESTE EJERCICIO'}>
                      <Selector etiqueta="descanso" valor={f.descanso_seg ?? perfil.descanso_seg} paso={15} min={30} max={600} formato={formatoReloj}
                        alCambiar={(v) => cambiarFicha(f, { descanso_seg: v })} />
                    </Ajuste>
                    <Ajuste texto="RIR objetivo" detalle={f.rir_objetivo == null ? `EL GENERAL (${perfil.rir_objetivo})` : 'PROPIO DE ESTE EJERCICIO'}>
                      <Selector etiqueta="RIR objetivo" valor={f.rir_objetivo ?? -1} min={-1} max={5} formato={(v) => (v < 0 ? 'GRAL.' : String(v))}
                        alCambiar={(v) => cambiarFicha(f, { rir_objetivo: v < 0 ? null : v })} />
                    </Ajuste>
                    <div style={{ display: 'flex', gap: 16, paddingTop: 10 }}>
                      {l.series ? <button type="button" className="c-label" onClick={() => { setLineas(lineas.map((x) => (x.id === l.id ? { ...x, series: null } : x))); void cambiarSeries(l, null); }} style={{ background: 'none', border: 0, padding: '8px 0', color: 'var(--muted)' }}>↺ SERIES COMO LA ÚLTIMA VEZ</button> : null}
                      <button type="button" className="c-label" onClick={() => { setAbierto(null); void quitarDeLaRutina(l); }} style={{ background: 'none', border: 0, padding: '8px 0', color: 'var(--drop)', marginLeft: 'auto' }}>QUITAR DE LA RUTINA ×</button>
                    </div>
                  </div>
                ) : null}
              </div>
            );
          }}
        />
        <Boton onClick={() => setElegir(true)}>Añadir ejercicios</Boton>
        {supabaseConfigurado && lineas.length ? <CompartirRutina rutinaId={rutina.id} nombre={rutina.nombre} /> : null}
      </div>

      <nav style={{ marginTop: 'auto', display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', gap: 8, padding: '10px 20px calc(env(safe-area-inset-bottom) + 12px)', borderTop: '1px solid var(--hairline)' }}>
        <Boton variante="contorno" onClick={() => setConfirmar(true)} style={{ color: 'var(--drop)', borderColor: 'var(--hairline)' }}>BORRAR</Boton>
        <Boton variante="principal" disabled={lineas.length === 0 && !borrador} onClick={() => void empezar()}>{borrador ? 'Seguir entrenamiento en curso' : 'Empezar entrenamiento'}</Boton>
      </nav>

      <ElegirEjercicio abierta={elegir} varios titulo="AÑADIR A LA RUTINA" yaIncluidos={lineas.map((l) => l.ejercicio_id)} alCerrar={() => setElegir(false)}
        alElegir={(ids) => { void añadirALaRutina(rutina.id, ids, lineas); setElegir(false); }} />
      <Dialogo abierto={confirmar} titulo={`¿Borrar «${rutina.nombre}»?`} texto="Se borra la rutina. Tus entrenamientos ya hechos se quedan en el calendario." confirmar="Borrar"
        alCancelar={() => setConfirmar(false)} alConfirmar={async () => { await borrarRutina(rutina.id); navegar('/mas/rutinas', { replace: true }); }} />
    </div>
  );
}

function Ajuste({ texto, detalle, children }: { texto: string; detalle: string; children: ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 56, borderTop: '1px solid var(--hairline)' }}>
      <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
        <span style={{ font: '500 16px var(--font-display)', color: 'var(--ink)' }}>{texto}</span>
        <span className="c-label">{detalle}</span>
      </span>
      {children}
    </div>
  );
}
