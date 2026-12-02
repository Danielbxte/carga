import { useEffect, useState, type ReactNode } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { Boton, Cabecera, Dialogo, ListaOrdenable, Selector } from '../../ui/index.ts';
import { formatoReloj } from '../../ui/Descanso.tsx';
import { ultimaVez } from '../../dominio/index.ts';
import { guardar, useBorrador, useEjerciciosFilas, useEntrenos, usePerfil, useRutina, type EjercicioFila, type RutinaEjercicio } from '../../datos/index.ts';
import { iniciarEntreno } from '../entreno/acciones.ts';
import { ElegirEjercicio } from '../entreno/ElegirEjercicio.tsx';
import { añadirALaRutina, borrarRutina, cambiarRutina, cambiarSeries, ordenarLineas, quitarDeLaRutina } from './acciones.ts';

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
  const [codigo, setCodigo] = useState('');
  const [lineas, setLineas] = useState<RutinaEjercicio[]>([]);
  const [abierto, setAbierto] = useState<string | null>(null);
  const [elegir, setElegir] = useState(false);
  const [confirmar, setConfirmar] = useState(false);

  useEffect(() => {
    if (!datos) return;
    setNombre(datos.rutina.nombre);
    setCodigo(datos.rutina.codigo);
  }, [datos?.rutina.id, datos?.rutina.nombre, datos?.rutina.codigo]); // eslint-disable-line react-hooks/exhaustive-deps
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
  const guardarTextos = () => void cambiarRutina(rutina, { nombre, codigo });
  const cambiarFicha = (f: EjercicioFila, cambios: Partial<EjercicioFila>) => void guardar('ejercicios', [{ ...f, ...cambios }]);

  const empezar = async () => {
    guardarTextos();
    if (!borrador && entrenos) await iniciarEntreno(rutina.id, entrenos);
    navegar('/entreno');
  };

  return (
    <div className="pantalla">
      <Cabecera izquierda="INICIO" volverA="/" derecha={`RUTINA ${rutina.codigo}`}>
        <div style={{ display: 'grid', gridTemplateColumns: '72px minmax(0, 1fr)', gap: 8 }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span className="c-label">CÓDIGO</span>
            <input className="c-field" value={codigo} maxLength={4} onChange={(e) => setCodigo(e.target.value.toUpperCase())} onBlur={guardarTextos} />
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span className="c-label">NOMBRE</span>
            <input className="c-field" value={nombre} onChange={(e) => setNombre(e.target.value)} onBlur={guardarTextos} style={{ textAlign: 'left', padding: '0 12px' }} />
          </label>
        </div>
        <span className="c-label">{lineas.length} EJERCICIOS · {total} SERIES</span>
      </Cabecera>

      <div className="pantalla__contenido">
        <span className="c-label">TOCA UN EJERCICIO PARA AJUSTARLO · ≡ PARA ORDENAR</span>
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
                    <Ajuste texto="Reps mínimas" detalle="DE LA FICHA DEL EJERCICIO">
                      <Selector etiqueta="reps mínimas" valor={f.reps_min} min={1} max={f.reps_max} alCambiar={(v) => cambiarFicha(f, { reps_min: v })} />
                    </Ajuste>
                    <Ajuste texto="Reps máximas" detalle="SI LLEGAS, TOCA SUBIR CARGA">
                      <Selector etiqueta="reps máximas" valor={f.reps_max} min={f.reps_min} max={50} alCambiar={(v) => cambiarFicha(f, { reps_max: v })} />
                    </Ajuste>
                    <Ajuste texto="Descanso" detalle={f.descanso_seg === null ? 'EL GENERAL' : 'PROPIO DE ESTE EJERCICIO'}>
                      <Selector etiqueta="descanso" valor={f.descanso_seg ?? perfil.descanso_seg} paso={15} min={30} max={600} formato={formatoReloj}
                        alCambiar={(v) => cambiarFicha(f, { descanso_seg: v })} />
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
      </div>

      <nav style={{ marginTop: 'auto', display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', gap: 8, padding: '10px 20px calc(env(safe-area-inset-bottom) + 12px)', borderTop: '1px solid var(--hairline)' }}>
        <Boton variante="contorno" onClick={() => setConfirmar(true)} style={{ color: 'var(--drop)', borderColor: 'var(--hairline)' }}>BORRAR</Boton>
        <Boton variante="principal" disabled={lineas.length === 0 && !borrador} onClick={() => void empezar()}>{borrador ? 'Seguir entreno en curso' : 'Empezar entreno'}</Boton>
      </nav>

      <ElegirEjercicio abierta={elegir} varios titulo="AÑADIR A LA RUTINA" yaIncluidos={lineas.map((l) => l.ejercicio_id)} alCerrar={() => setElegir(false)}
        alElegir={(ids) => { void añadirALaRutina(rutina.id, ids, lineas); setElegir(false); }} />
      <Dialogo abierto={confirmar} titulo={`¿Borrar ${rutina.codigo} · ${rutina.nombre}?`} texto="Se borra la rutina. Tus entrenos ya hechos se quedan en el calendario." confirmar="Borrar"
        alCancelar={() => setConfirmar(false)} alConfirmar={async () => { await borrarRutina(rutina.id); navegar('/', { replace: true }); }} />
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
