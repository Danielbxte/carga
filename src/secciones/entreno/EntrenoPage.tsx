import { useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { Aviso, BarraSuperior, Boton, Descanso, Dialogo, FichaEjercicio, FilaSerie, HojaAcciones, Sugerencia } from '../../ui/index.ts';
import { formatearDuracion } from '../../dominio/index.ts';
import { usePerfil } from '../../datos/index.ts';
import { useEntreno } from './useEntreno.ts';
import { descartarEntreno, terminarEntreno } from './acciones.ts';
import { usePantallaEncendida } from './usePantallaEncendida.ts';
import { ElegirEjercicio } from './ElegirEjercicio.tsx';
import { FichaEditor } from '../mas/FichaPage.tsx';
import { HistorialEjercicio } from '../progreso/HistorialEjercicio.tsx';
import { useEntrenos } from '../../datos/index.ts';

type Menu = { tipo: 'entreno' } | { tipo: 'ejercicio' } | { tipo: 'serie'; indice: number } | null;
type Confirmacion = 'descartar' | 'quitar-ejercicio' | { borrarSerie: number } | null;
type Elegir = 'añadir' | 'cambiar' | null;

const fecha = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' });

export function EntrenoPage() {
  const e = useEntreno();
  const perfil = usePerfil();
  const navegar = useNavigate();
  const [menu, setMenu] = useState<Menu>(null);
  const [confirmar, setConfirmar] = useState<Confirmacion>(null);
  const [elegir, setElegir] = useState<Elegir>(null);
  const terminando = useRef(false);
  /** Capas que se abren encima del entreno (sin salir de él). */
  const [capa, setCapa] = useState<'historial' | 'ficha' | null>(null);
  const entrenos = useEntrenos();
  usePantallaEncendida(e.pantallaEncendida && !!e.borrador);

  if (e.cargando) return <div className="pantalla" aria-busy="true" />;
  if (!e.borrador) return terminando.current ? <div className="pantalla" aria-busy="true" /> : <Navigate to="/" replace />;

  const b = e.borrador;
  const actual = e.vista[e.activo];
  const ficha = actual?.ficha;

  const tieneHistorial = !!ficha && !!entrenos?.some((x) => x.tipo === 'completo' && x.ejercicios.some((h) => h.ejercicioId === ficha.id));

  const terminar = async () => {
    if (!b.ejercicios.some((x) => x.series.some((s) => s.hecha))) { setConfirmar('descartar'); return; }
    terminando.current = true;
    await e.guardarYa();
    const id = await terminarEntreno(b, e.pesoCorporal);
    navegar(`/entreno/resumen/${id}`, { replace: true });
  };

  return (
    <div className="pantalla">
      <div className="cabecera" style={{ padding: 'calc(env(safe-area-inset-top) + 8px) 12px 10px', gap: 8 }}>
        <BarraSuperior
          rutina={`${b.codigo ? b.codigo + ' · ' : ''}${b.nombre.toUpperCase()}`}
          cronometro={formatearDuracion(e.cronometro)}
          alSalir={() => navegar('/')}
          alMenu={() => setMenu({ tipo: 'entreno' })}
        />
        <Descanso segundos={e.descanso.restante} terminado={e.descanso.terminado} alRestar={e.restarDescanso} alSumar={e.sumarDescanso} alSaltar={e.saltarDescanso} />
      </div>

      <div style={{ display: 'flex', gap: 8, padding: '6px 12px', overflowX: 'auto' }}>
        {b.ejercicios.map((x, i) => (
          <FichaEjercicio key={`${x.ejercicio_id}-${i}`} numero={i + 1} siglas={e.vista[i]?.ficha?.siglas ?? '—'} activa={i === e.activo} hecha={e.vista[i]?.hecho ?? false} alPulsar={() => e.irA(i)} />
        ))}
        <button type="button" className="c-tile" onClick={() => setElegir('añadir')} aria-label="Añadir ejercicio" style={{ flex: 'none', cursor: 'pointer', justifyContent: 'center', alignItems: 'center' }}>
          <span className="c-tile__abbr">+</span>
        </button>
      </div>

      {actual && ficha ? (
        <div className="pantalla__contenido" style={{ padding: '12px 12px 0', gap: 12 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '56px minmax(0, 1fr) 44px', gap: 12, alignItems: 'center' }}>
            <span style={{ height: 56, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--panel)', fontSize: 24, fontWeight: 500, color: 'var(--ink)' }}>{String(e.activo + 1).padStart(2, '0')}</span>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <h2 className="subtitulo" style={{ fontSize: 30, lineHeight: 1 }}>{ficha.nombre}</h2>
              <span className="c-label">{ficha.reps_min}–{ficha.reps_max} REPS · RIR {perfil.rir_objetivo}{actual.anterior ? ` · ÚLTIMA ${fecha.format(new Date(actual.anterior.fecha)).toUpperCase()}` : ' · PRIMERA VEZ'}</span>
            </div>
            <Boton variante="contorno" aria-label="Opciones del ejercicio" style={{ padding: 0, fontSize: 20, borderColor: 'var(--hairline)' }} onClick={() => setMenu({ tipo: 'ejercicio' })}>⋮</Boton>
          </div>

          {actual.estancado ? <Aviso tipo="error" texto="ESTANCADO · 3 SESIONES SIN MEJORAR EL 1RM ESTIMADO" /> : null}
          {actual.sugerencia ? (
            <Sugerencia titulo={actual.sugerencia.titulo} usando={actual.usandoSugerencia} alAlternar={e.alternarSugerencia} />
          ) : null}

          <div className="c-setrow">
            <span /><span className="c-label" style={{ textAlign: 'center' }}>PESO</span><span className="c-label" style={{ textAlign: 'center' }}>REP.</span><span className="c-label" style={{ textAlign: 'center' }}>RIR</span><span />
          </div>
          {actual.filas.map((f) => (
            <FilaSerie key={f.indice} etiqueta={f.etiqueta} numero={f.numero} valores={f.valores} pistas={f.pistas} diferencias={f.diferencias} hecha={f.hecha}
              alCambiar={(campo, valor) => e.escribir(f.indice, campo, valor)} alMenu={() => setMenu({ tipo: 'serie', indice: f.indice })} />
          ))}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
            <Boton onClick={() => e.añadirSerie(false)}>Añadir serie</Boton>
            <Boton onClick={() => e.añadirSerie(true)}>Añadir dropset</Boton>
          </div>
          {ficha.nota ? (
            <div className="c-row" style={{ borderTop: '1px solid var(--hairline)' }}><span>Notas</span><span className="c-row__meta" style={{ maxWidth: '60%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{ficha.nota.toUpperCase()}</span></div>
          ) : null}
        </div>
      ) : (
        <div className="pantalla__contenido">
          <span className="c-empty__text">Este entreno aún no tiene ejercicios.</span>
          <Boton onClick={() => setElegir('añadir')}>Añadir ejercicio</Boton>
        </div>
      )}

      <nav style={{ marginTop: 'auto', borderTop: '1px solid var(--hairline)', display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto minmax(0, 1fr)', alignItems: 'center', padding: '10px 12px calc(env(safe-area-inset-bottom) + 12px)' }}>
        <button type="button" className="c-btn" disabled={e.activo === 0} onClick={() => e.irA(e.activo - 1)} style={{ background: 'none', border: 0, color: 'var(--muted)', textAlign: 'left', padding: 0 }}>← Anterior</button>
        <Boton variante="principal" style={{ minHeight: 44, fontSize: 15, padding: '0 16px', fontFamily: 'var(--font-mono)', fontWeight: 400 }} onClick={() => void terminar()}>FINALIZAR</Boton>
        <button type="button" className="c-btn" disabled={e.activo >= b.ejercicios.length - 1} onClick={() => e.irA(e.activo + 1)} style={{ background: 'none', border: 0, color: 'var(--ink)', textAlign: 'right', padding: 0 }}>Siguiente →</button>
      </nav>

      <HojaAcciones
        abierta={menu?.tipo === 'serie'}
        titulo={menu?.tipo === 'serie' ? `${actual?.filas.find((f) => f.indice === menu.indice)?.etiqueta ?? 'SERIE'} · ${ficha?.nombre.toUpperCase() ?? ''}` : ''}
        alCerrar={() => setMenu(null)}
        acciones={menu?.tipo === 'serie' ? [
          { texto: 'Convertir en dropset', signo: '↓', alPulsar: () => { e.convertirEnDrop(menu.indice); setMenu(null); } },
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
          { texto: 'Quitar de este entreno', signo: '×', peligro: true, alPulsar: () => { setConfirmar('quitar-ejercicio'); setMenu(null); } },
        ]}
      />
      <HojaAcciones
        abierta={menu?.tipo === 'entreno'}
        titulo={`${b.codigo ? b.codigo + ' · ' : ''}${b.nombre.toUpperCase()}`}
        alCerrar={() => setMenu(null)}
        acciones={[
          { texto: 'Añadir ejercicio', signo: '+', alPulsar: () => { setElegir('añadir'); setMenu(null); } },
          { texto: 'Descartar entreno', signo: '×', peligro: true, alPulsar: () => { setConfirmar('descartar'); setMenu(null); } },
        ]}
      />
      <Dialogo
        abierto={confirmar !== null}
        titulo={confirmar === 'descartar' ? '¿Descartar el entreno?' : confirmar === 'quitar-ejercicio' ? `¿Quitar ${ficha?.nombre.toLowerCase() ?? 'el ejercicio'}?` : '¿Borrar la serie?'}
        texto={confirmar === 'descartar' ? 'No se guardará nada de lo apuntado hoy. No se puede deshacer.' : confirmar === 'quitar-ejercicio' ? 'Solo de este entreno; la rutina no cambia. Se pierden sus series de hoy.' : 'Se borran su peso, reps y RIR.'}
        confirmar={confirmar === 'descartar' ? 'Descartar' : confirmar === 'quitar-ejercicio' ? 'Quitar' : 'Borrar'}
        alCancelar={() => setConfirmar(null)}
        alConfirmar={async () => {
          if (confirmar === 'descartar') { e.olvidar(); await descartarEntreno(); navegar('/', { replace: true }); }
          else if (confirmar === 'quitar-ejercicio') e.quitarEjercicio();
          else if (confirmar && typeof confirmar === 'object') e.quitarSerie(confirmar.borrarSerie);
          setConfirmar(null);
        }}
      />
      <ElegirEjercicio
        abierta={elegir !== null}
        varios={elegir === 'añadir'}
        titulo={elegir === 'cambiar' ? 'CAMBIAR POR OTRO EJERCICIO' : 'AÑADIR EJERCICIOS'}
        grupo={elegir === 'cambiar' ? ficha?.grupo : undefined}
        yaIncluidos={b.ejercicios.map((x) => x.ejercicio_id)}
        alCerrar={() => setElegir(null)}
        alElegir={(ids) => { if (elegir === 'cambiar') e.cambiarEjercicio(ids[0]); else e.añadirEjercicios(ids); setElegir(null); }}
      />
      {capa === 'historial' && ficha ? <HistorialEjercicio ejercicioId={ficha.id} volver="ENTRENO" alCerrar={() => setCapa(null)} /> : null}
      {capa === 'ficha' && ficha ? (
        <div className="capa" style={{ background: 'var(--ground)', justifyContent: 'flex-start', overflowY: 'auto' }}>
          <FichaEditor id={ficha.id} volver="ENTRENO" alSalir={() => setCapa(null)} alNoExiste={() => setCapa(null)} />
        </div>
      ) : null}
    </div>
  );
}
