import { useRef, useState, useEffect } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router';
import { BarraSuperior, Boton, Descanso, Dialogo, FichaEjercicio, FilaSerie, HojaAcciones, TiraOrdenable } from '../../ui/index.ts';
import { aKilos, etiquetaUnidad, formatearDuracion, leerNumero, pesoCorporalValido, pesoEn, LB_POR_KG } from '../../dominio/index.ts';
import { guardarPeso } from '../progreso/acciones.ts';
import { usePerfil } from '../../datos/index.ts';
import { useEntreno } from './useEntreno.ts';
import { descartarEntreno, terminarEntreno } from './acciones.ts';
import { usePantallaEncendida } from './usePantallaEncendida.ts';
import { ElegirEjercicio } from './ElegirEjercicio.tsx';
import { CardioPanel } from './CardioPanel.tsx';
import { FichaEditor } from '../mas/FichaPage.tsx';
import { HistorialEjercicio } from '../progreso/HistorialEjercicio.tsx';
import { useEntrenos } from '../../datos/index.ts';

type Menu = { tipo: 'entreno' } | { tipo: 'ejercicio' } | { tipo: 'serie'; indice: number } | null;
type Confirmacion = 'descartar' | 'terminar' | 'quitar-ejercicio' | { borrarSerie: number } | null;
type Elegir = 'añadir' | 'cambiar' | null;


export function EntrenoPage() {
  const e = useEntreno();
  const perfil = usePerfil();
  const navegar = useNavigate();
  const [menu, setMenu] = useState<Menu>(null);
  const [confirmar, setConfirmar] = useState<Confirmacion>(null);
  const [elegir, setElegir] = useState<Elegir>(null);
  // «Siguiente» en el último ejercicio: pregunta si quieres añadir otro
  const [preguntarNuevo, setPreguntarNuevo] = useState(false);
  const terminando = useRef(false);
  /** Capas que se abren encima del entreno (sin salir de él). */
  const [capa, setCapa] = useState<'historial' | 'ficha' | null>(null);
  const [escribirPc, setEscribirPc] = useState<string | null>(null);
  const entrenos = useEntrenos();
  usePantallaEncendida(e.pantallaEncendida && !!e.borrador);
  // Desde la notificación «¿Has terminado el entrenamiento?»: abre directamente la confirmación de terminar
  const [params, setParams] = useSearchParams();
  useEffect(() => {
    if (params.get('terminar') !== '1' || !e.borrador) return;
    setParams({}, { replace: true });
    if (e.borrador.ejercicios.some((x) => x.series.some((s) => s.hecha) || (x.cardio?.tramos.some((t) => t.min) ?? false))) setConfirmar('terminar');
  }, [params, e.borrador, setParams]);

  if (e.cargando) return <div className="pantalla" aria-busy="true" />;
  if (!e.borrador) return terminando.current ? <div className="pantalla" aria-busy="true" /> : <Navigate to="/" replace />;

  const b = e.borrador;
  const actual = e.vista[e.activo];
  const ficha = actual?.ficha;

  const tieneHistorial = !!ficha && !!entrenos?.some((x) => x.tipo === 'completo' && x.ejercicios.some((h) => h.ejercicioId === ficha.id));

  const terminar = async () => {
    terminando.current = true;
    await e.guardarYa();
    const id = await terminarEntreno(b, e.pesoCorporal);
    navegar(`/entreno/resumen/${id}`, { replace: true });
  };

  const u = b.unidad ?? 'kg';
  const pcValido = escribirPc !== null && pesoCorporalValido(escribirPc, u === 'lb' ? 1 / LB_POR_KG : 1);
  const guardarPc = async () => {
    const n = escribirPc === null ? null : leerNumero(escribirPc);
    if (n === null || !pcValido) return;
    await guardarPeso(Math.round(aKilos(n, u) * 10) / 10);
    setEscribirPc(null);
  };

  return (
    <div className="pantalla pantalla--pie entreno-fijo">
      <div className="cabecera" style={{ padding: 'calc(env(safe-area-inset-top) + 8px) 12px 10px', gap: 8 }}>
        <BarraSuperior
          rutina={b.nombre.toUpperCase()}
          cronometro={formatearDuracion(e.cronometro)}
          alSalir={() => navegar('/')}
          alMenu={() => setMenu({ tipo: 'entreno' })}
          alFinalizar={() => setConfirmar(b.ejercicios.some((x) => x.series.some((s) => s.hecha)) ? 'terminar' : 'descartar')}
        />
        <Descanso segundos={e.descanso.restante} terminado={e.descanso.terminado} alRestar={e.restarDescanso} alSumar={e.sumarDescanso} alSaltar={e.saltarDescanso} />
      </div>

      {/* Lo que se desliza: la tira de ejercicios y el ejercicio con sus series (cabecera y pie quedan fijos) */}
      <div className="entreno__centro">
      <TiraOrdenable alMover={e.moverEjercicio}>
        {b.ejercicios.map((x, i) => (
          <FichaEjercicio key={`${x.ejercicio_id}-${i}`} orden={i} numero={i + 1} siglas={e.vista[i]?.ficha?.siglas ?? '—'} activa={i === e.activo} hecha={e.vista[i]?.hecho ?? false} alPulsar={() => e.irA(i)} />
        ))}
        <button type="button" className="c-tile" onClick={() => setElegir('añadir')} aria-label="Añadir ejercicio" style={{ flex: 'none', cursor: 'pointer', justifyContent: 'center', alignItems: 'center' }}>
          <span className="c-tile__abbr">+</span>
        </button>
      </TiraOrdenable>

      {actual && ficha ? (
        <div className="pantalla__contenido" style={{ padding: '12px 12px 16px', gap: 12 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '56px minmax(0, 1fr) 44px', gap: 12, alignItems: 'center' }}>
            <span style={{ height: 56, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--panel)', fontSize: 24, fontWeight: 500, color: 'var(--ink)' }}>{String(e.activo + 1).padStart(2, '0')}</span>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <h2 className="subtitulo" style={{ fontSize: 30, lineHeight: 1 }}>{ficha.nombre}</h2>
              <span className="c-label">{actual.cardio ? 'TRAMOS · DURACIÓN Y DATOS' : <>{ficha.reps_min}–{ficha.reps_max} REPS · RIR {ficha.rir_objetivo ?? perfil.rir_objetivo}</>}</span>
              {!actual.cardio && !actual.anterior ? <span className="c-label aviso-ejercicio aviso-ejercicio--nuevo">PRIMERA VEZ</span>
                : !actual.cardio && actual.estancado ? <span className="c-label aviso-ejercicio aviso-ejercicio--sin-mejora">{perfil.estanc_sesiones} SESIONES SIN MEJORA</span> : null}
            </div>
            <Boton variante="contorno" aria-label="Opciones del ejercicio" style={{ padding: 0, fontSize: 20, borderColor: 'var(--hairline)' }} onClick={() => setMenu({ tipo: 'ejercicio' })}>⋮</Boton>
          </div>

          {actual.cardio ? <CardioPanel cardio={actual.cardio} alCambiar={e.cambiarCardio} /> : (<>

          <div className="c-setrow" style={{ alignItems: 'center' }}>
            <span />{ficha.peso_corporal ? (
              <span className="c-label cabecera-lastre">LASTRE{' '}
                {e.pesoCorporal !== null
                  ? <b>+{pesoEn(e.pesoCorporal, u, 1)}{'\u00a0'}{etiquetaUnidad(u)}</b>
                  : <button type="button" onClick={() => setEscribirPc('')} aria-label="Añadir tu peso corporal">+{'\u00a0'}PESO</button>}
              </span>
            ) : <span className="c-label" style={{ textAlign: 'center' }}>{u === 'lb' ? 'PESO LB' : 'PESO'}</span>}<span className="c-label" style={{ textAlign: 'center' }}>REP.</span><span className="c-label" style={{ textAlign: 'center' }}>RIR</span><span />
          </div>
          {ficha.peso_corporal && escribirPc !== null ? (
            <div className="peso-corporal">
              {(
                <form className="peso-corporal__form" onSubmit={(ev) => { ev.preventDefault(); guardarPc(); }}>
                  <input className={`c-field${escribirPc && !pcValido ? ' c-field--mal' : ''}`} inputMode="decimal" autoFocus placeholder={u === 'lb' ? '170' : '78,4'} aria-label={`Tu peso corporal en ${etiquetaUnidad(u).toLowerCase()}`}
                    value={escribirPc} onChange={(ev) => { const v = ev.target.value.replace('.', ','); if (/^\d{0,3}(,\d?)?$/.test(v)) setEscribirPc(v); }} />
                  <span className="c-label">{etiquetaUnidad(u)}</span>
                  <Boton type="submit" disabled={!escribirPc || !pcValido}>Guardar</Boton>
                  <button type="button" className="c-label peso-corporal__enlace" onClick={() => setEscribirPc(null)}>CANCELAR</button>
                </form>
              )}
            </div>
          ) : null}
          {actual.filas.map((f) => (
            <FilaSerie key={f.indice} etiqueta={f.etiqueta} numero={f.numero} valores={f.valores} pistas={f.pistas} diferencias={f.diferencias} malos={f.malos} hecha={f.hecha}
              alCambiar={(campo, valor) => e.escribir(f.indice, campo, valor)} alMenu={() => setMenu({ tipo: 'serie', indice: f.indice })} />
          ))}

          <Boton onClick={() => e.añadirSerie()}>Añadir serie</Boton>
          </>)}
          {ficha.nota ? (
            <div className="c-row" style={{ borderTop: '1px solid var(--hairline)' }}><span>Notas</span><span className="c-row__meta" style={{ maxWidth: '60%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{ficha.nota.toUpperCase()}</span></div>
          ) : null}
        </div>
      ) : (
        <div className="pantalla__contenido">
          <span className="c-empty__text">Este entrenamiento aún no tiene ejercicios.</span>
          <Boton onClick={() => setElegir('añadir')}>Añadir ejercicio</Boton>
        </div>
      )}

      </div>

      <nav style={{ marginTop: 'auto', flex: 'none', borderTop: '1px solid var(--hairline)', display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto minmax(0, 1fr)', alignItems: 'center', padding: '6px 12px calc(env(safe-area-inset-bottom) + 8px)' }}>
        <button type="button" disabled={e.activo === 0} onClick={() => e.irA(e.activo - 1)} className="c-label"
          style={{ background: 'none', border: 0, minHeight: 48, textAlign: 'left', padding: 0, color: 'var(--ink)', letterSpacing: '0.12em', opacity: e.activo === 0 ? 0.3 : 1, cursor: 'pointer' }}>← ANTERIOR</button>
        <span className="c-label" style={{ letterSpacing: '0.12em' }}>{String(e.activo + 1).padStart(2, '0')} / {String(b.ejercicios.length).padStart(2, '0')}</span>
        <button type="button" onClick={() => (e.activo >= b.ejercicios.length - 1 ? setPreguntarNuevo(true) : e.irA(e.activo + 1))} className="c-label"
          style={{ background: 'none', border: 0, minHeight: 48, textAlign: 'right', padding: 0, color: 'var(--ink)', letterSpacing: '0.12em', cursor: 'pointer' }}>SIGUIENTE →</button>
      </nav>

      <HojaAcciones
        abierta={menu?.tipo === 'serie'}
        titulo={menu?.tipo === 'serie' ? `${actual?.filas.find((f) => f.indice === menu.indice)?.etiqueta ?? 'SERIE'} · ${ficha?.nombre.toUpperCase() ?? ''}` : ''}
        alCerrar={() => setMenu(null)}
        acciones={menu?.tipo === 'serie' ? [
          { texto: 'Añadir dropset debajo', signo: '↓', alPulsar: () => { e.añadirDropDebajo(menu.indice); setMenu(null); } },
          { texto: 'Duplicar serie', signo: '+', alPulsar: () => { e.duplicarSerie(menu.indice); setMenu(null); } },
          { texto: 'Borrar serie', signo: '×', peligro: true, alPulsar: () => { setConfirmar({ borrarSerie: menu.indice }); setMenu(null); } },
        ] : []}
      />
      <HojaAcciones
        abierta={menu?.tipo === 'ejercicio'}
        titulo={`${String(e.activo + 1).padStart(2, '0')} · ${ficha?.nombre.toUpperCase() ?? ''}`}
        alCerrar={() => setMenu(null)}
        acciones={[
          { texto: 'Cambiar por otro ejercicio', signo: '⇄', alPulsar: () => { setElegir('cambiar'); setMenu(null); } },
          { texto: 'Ver historial', signo: tieneHistorial ? '→' : 'SIN SESIONES', desactivada: !tieneHistorial, alPulsar: () => { setCapa('historial'); setMenu(null); } },
          { texto: 'Editar ejercicio', signo: '→', alPulsar: () => { setCapa('ficha'); setMenu(null); } },
          { texto: 'Quitar de este entrenamiento', signo: '×', peligro: true, alPulsar: () => { setConfirmar('quitar-ejercicio'); setMenu(null); } },
        ]}
      />
      <HojaAcciones
        abierta={menu?.tipo === 'entreno'}
        titulo={b.nombre.toUpperCase()}
        alCerrar={() => setMenu(null)}
        acciones={[
          { texto: 'Añadir ejercicio', signo: '+', alPulsar: () => { setElegir('añadir'); setMenu(null); } },
          { texto: 'Descartar entrenamiento', signo: '×', peligro: true, alPulsar: () => { setConfirmar('descartar'); setMenu(null); } },
        ]}
      />
      <Dialogo
        abierto={confirmar !== null}
        titulo={confirmar === 'terminar' ? '¿Terminar la sesión?' : confirmar === 'descartar' ? '¿Descartar el entrenamiento?' : confirmar === 'quitar-ejercicio' ? `¿Quitar ${ficha?.nombre.toLowerCase() ?? 'el ejercicio'}?` : '¿Borrar la serie?'}
        texto={confirmar === 'terminar' ? 'Se guarda el entrenamiento y verás el resumen. Desde el resumen podrás volver para seguir apuntando.' : confirmar === 'descartar' ? (b.ejercicios.some((x) => x.series.some((s) => s.hecha)) ? 'No se guardará nada de lo apuntado hoy. No se puede deshacer.' : 'No has completado ninguna serie, así que no hay nada que guardar.') : confirmar === 'quitar-ejercicio' ? 'Solo de este entrenamiento; la rutina no cambia. Se pierden sus series de hoy.' : 'Se borran su peso, reps y RIR.'}
        confirmar={confirmar === 'terminar' ? 'Terminar' : confirmar === 'descartar' ? 'Descartar' : confirmar === 'quitar-ejercicio' ? 'Quitar' : 'Borrar'}
        peligro={confirmar !== 'terminar'}
        alCancelar={() => setConfirmar(null)}
        alConfirmar={async () => {
          if (confirmar === 'terminar') { setConfirmar(null); await terminar(); return; }
          if (confirmar === 'descartar') { e.olvidar(); await descartarEntreno(); navegar('/', { replace: true }); }
          else if (confirmar === 'quitar-ejercicio') e.quitarEjercicio();
          else if (confirmar && typeof confirmar === 'object') e.quitarSerie(confirmar.borrarSerie);
          setConfirmar(null);
        }}
      />
      <Dialogo peligro={false} abierto={preguntarNuevo} titulo="¿Quieres empezar un nuevo ejercicio?"
        texto="Has llegado al último ejercicio. Elige uno de la biblioteca y entrará al final de la lista."
        confirmar="Añadir ejercicio" alCancelar={() => setPreguntarNuevo(false)}
        alConfirmar={() => { setPreguntarNuevo(false); setElegir('añadir'); }} />
      <ElegirEjercicio
        abierta={elegir !== null}
        varios={elegir === 'añadir'}
        titulo={elegir === 'cambiar' ? 'CAMBIAR POR OTRO EJERCICIO' : 'AÑADIR EJERCICIOS'}
        grupo={elegir === 'cambiar' ? ficha?.grupo : undefined}
        yaIncluidos={b.ejercicios.map((x) => x.ejercicio_id)}
        alCerrar={() => setElegir(null)}
        alElegir={(ids, cardioTipo) => { if (elegir === 'cambiar') e.cambiarEjercicio(ids[0], cardioTipo); else e.añadirEjercicios(ids, cardioTipo); setElegir(null); }}
      />
      {capa === 'historial' && ficha ? <HistorialEjercicio ejercicioId={ficha.id} volver="ENTRENAMIENTO" alCerrar={() => setCapa(null)} /> : null}
      {capa === 'ficha' && ficha ? (
        <div className="capa" style={{ background: 'var(--ground)', justifyContent: 'flex-start', overflowY: 'auto' }}>
          <FichaEditor id={ficha.id} volver="ENTRENAMIENTO" alSalir={() => setCapa(null)} alNoExiste={() => setCapa(null)} />
        </div>
      ) : null}
    </div>
  );
}
