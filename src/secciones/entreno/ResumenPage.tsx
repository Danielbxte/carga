import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Boton, Cabecera, FiguraCuerpo, TextoAjustado, Titulo, compartirImagen, dibujarImagenEntreno, transicionDeColor, vibrar, type Intensidad } from '../../ui/index.ts';
import { contribucion, ejerciciosDelResumen, formatear, resumirEntreno, textoHorario, textoTramo, tiposCardio, type Flecha } from '../../dominio/index.ts';
import { useBiblioteca, useEntrenos, useEntrenosFilas, useMusculos, usePerfil, useUnidad } from '../../datos/index.ts';
import { reabrirEntreno, valorarEntreno } from './acciones.ts';
import { actualizarRutina, cambiosDeRutina, lineasDeEntreno, pendientesDe, rutinaDesdeEntreno } from '../inicio/acciones.ts';


const corto = new Intl.DateTimeFormat('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });
const largo = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'short' });
const soloDia = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' });
const limpiar = (t: string) => t.replace(/\./g, '').replace(/,/g, '').toUpperCase();
/** «6 DIC» o, con día de la semana, «SÁB 13 DIC». */
const fechaCorta = (iso: string, conDia = false) => limpiar((conDia ? corto : soloDia).format(new Date(iso + 'T12:00')));
/** «SÁBADO 13 DIC». */
const fechaLarga = (iso: string) => limpiar(largo.format(new Date(iso + 'T12:00')));
/** «SEM 50 · 2026» (semana ISO). */
function semanaDe(iso: string) {
  const d = new Date(iso + 'T12:00');
  const jueves = new Date(d); jueves.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7));
  const enero = new Date(jueves.getFullYear(), 0, 4);
  const n = 1 + Math.round(((jueves.getTime() - enero.getTime()) / 86400000 - 3 + ((enero.getDay() + 6) % 7)) / 7);
  return `SEM ${n} · ${jueves.getFullYear()}`;
}
/** «1:08» (horas:minutos). */
const duracionCorta = (seg: number) => `${Math.floor(seg / 3600)}:${String(Math.floor((seg % 3600) / 60)).padStart(2, '0')}`;

/**
 * Resumen al terminar: cifras con su cambio frente a la última sesión de la rutina, valoraciones arriba,
 * lo que has hecho (cuerpo y ejercicios; al tocar uno se ven sus series), compartir como imagen e ir al inicio.
 */
export function ResumenPage() {
  const { id } = useParams();
  const navegar = useNavigate();
  const biblioteca = useBiblioteca();
  const entrenos = useEntrenos();
  const filas = useEntrenosFilas();
  const musculos = useMusculos();
  const perfil = usePerfil();
  const [calidad, setCalidad] = useState<number | null>(null);
  const [dificultad, setDificultad] = useState<number | null>(null);
  const [sueno, setSueno] = useState<number | null>(null);
  const [alimentacion, setAlimentacion] = useState<number | null>(null);
  const [tocado, setTocado] = useState<number | null>(null);
  const [abiertoEj, setAbiertoEj] = useState<number | null>(null);
  const [compartiendo, setCompartiendo] = useState(false);
  const unidad = useUnidad();
  const [nombreRutina, setNombreRutina] = useState('');
  const [guardada, setGuardada] = useState<{ id: string; nombre: string } | null>(null);
  const [guardando, setGuardando] = useState(false);
  // Rutina: cambios frente a la plantilla, lo que quedó sin hacer y la pregunta de si incluirlo
  const [cambios, setCambios] = useState<string[]>([]);
  const [actualizada, setActualizada] = useState(false);
  const [pendientes, setPendientes] = useState<{ vacios: number; sinAnotar: number }>({ vacios: 0, sinAnotar: 0 });
  const [preguntar, setPreguntar] = useState<'guardar' | 'actualizar' | null>(null);

  const fila = filas.find((f) => f.id === id);
  const datos = useMemo(() => {
    if (!biblioteca || !entrenos || !fila) return null;
    const entreno = entrenos.find((e) => e.id === id);
    if (!entreno) return null;
    const resumen = resumirEntreno(entreno, biblioteca);
    const otros = entrenos.filter((e) => e.id !== id && e.fecha <= entreno.fecha);
    const previa = fila.rutina_id
      ? filas.filter((f) => f.rutina_id === fila.rutina_id && f.id !== fila.id && f.tipo === 'completo' && (f.inicio ?? '') < (fila.inicio ?? '')).at(-1)
      : undefined;
    const entrenoPrevio = previa ? entrenos.find((e) => e.id === previa.id) : undefined;
    const anterior = entrenoPrevio ? resumirEntreno(entrenoPrevio, biblioteca) : null;

    // Series por músculo en este entrenamiento: directo (factor 1) o solo indirecto
    const series = new Map<number, number>();
    const directo = new Set<number>();
    // Por músculo: qué ejercicios lo han trabajado, si directo o indirecto y cuántas series le cuentan
    const aportes = new Map<number, { nombre: string; directo: boolean; series: number }[]>();
    for (const h of entreno.ejercicios) {
      const ej = biblioteca.get(h.ejercicioId);
      if (!ej) continue;
      const n = h.series.filter((s) => !s.esDropset).length;
      for (const [m, f] of contribucion(ej)) {
        series.set(m, (series.get(m) ?? 0) + n * f);
        if (f >= 1) directo.add(m);
        const lista = aportes.get(m) ?? [];
        const igual = lista.find((x) => x.nombre === ej.nombre && x.directo === f >= 1);
        if (igual) igual.series += n * f; else lista.push({ nombre: ej.nombre, directo: f >= 1, series: n * f });
        aportes.set(m, lista);
      }
    }
    for (const lista of aportes.values()) lista.sort((x, y) => Number(y.directo) - Number(x.directo) || y.series - x.series);
    const ocultos = new Set(perfil.musculos_ocultos ?? []);
    const intensidad = new Map<number, Intensidad>([...series.keys()].filter((m) => !ocultos.has(m)).map((m) => [m, directo.has(m) ? 'fuerte' : 'suave']));

    const lista = ejerciciosDelResumen(entreno, otros, biblioteca);
    return { entreno, resumen, anterior, fechaPrevia: previa?.fecha ?? null, series, intensidad, lista, aportes };
  }, [biblioteca, entrenos, fila, filas, id, perfil]);

  const rutinaId = fila?.rutina_id ?? null;
  useEffect(() => {
    if (!id) return;
    let vivo = true;
    void lineasDeEntreno(id).then((l) => { if (vivo) setPendientes(pendientesDe(l)); });
    if (rutinaId && !guardada) void cambiosDeRutina(id, rutinaId).then((c) => { if (vivo) setCambios(c); });
    return () => { vivo = false; };
  }, [id, rutinaId, guardada]);

  if (!fila || !datos) return <div className="pantalla" aria-busy="true" />;
  const { resumen, anterior } = datos;
  const nombre = (ejercicioId: string) => biblioteca?.get(ejercicioId)?.nombre ?? 'Ejercicio';
  const musculoTocado = musculos.find((m) => m.id === tocado && datos.intensidad.has(m.id));

  const valorar = (campo: 'calidad' | 'dificultad' | 'sueno' | 'alimentacion', v: number | null) => {
    vibrar();
    ({ calidad: setCalidad, dificultad: setDificultad, sueno: setSueno, alimentacion: setAlimentacion })[campo](v);
    void valorarEntreno(fila.id, { [campo]: v });
  };
  const volver = async () => { await reabrirEntreno(fila.id); navegar('/entreno', { replace: true }); };
  const guardarRutina = async (incluir: boolean) => {
    setPreguntar(null); setGuardando(true);
    try { const nombreFinal = nombreRutina.trim(); setGuardada({ id: await rutinaDesdeEntreno(fila.id, nombreFinal, incluir), nombre: nombreFinal }); }
    finally { setGuardando(false); }
  };
  const actualizar = async (incluir: boolean) => {
    if (!fila.rutina_id) return;
    setPreguntar(null); setGuardando(true);
    try { await actualizarRutina(fila.id, fila.rutina_id, incluir); setActualizada(true); }
    finally { setGuardando(false); }
  };
  const textoPendientes = [
    pendientes.vacios ? `${pendientes.vacios} ${pendientes.vacios === 1 ? 'ejercicio sin series hechas' : 'ejercicios sin series hechas'}` : '',
    pendientes.sinAnotar ? `${pendientes.sinAnotar} ${pendientes.sinAnotar === 1 ? 'serie sin anotar' : 'series sin anotar'}` : '',
  ].filter(Boolean).join(' y ');

  const un = unidad;
  const deltas = anterior ? { series: resumen.series - anterior.series, reps: resumen.reps - anterior.reps, tonelaje: un.n(resumen.tonelaje) - un.n(anterior.tonelaje) } : null;
  const frenteA = anterior && datos.fechaPrevia ? `FRENTE A TU ÚLTIMA SESIÓN DE ${fila.nombre.toUpperCase()} · ${fechaCorta(datos.fechaPrevia)}` : null;
  const compartir = async () => {
    setCompartiendo(true);
    try {
      const blob = await dibujarImagenEntreno({
        fecha: fechaLarga(fila.fecha), semana: semanaDe(fila.fecha), nombre: fila.nombre,
        duracion: resumen.duracion !== null ? duracionCorta(resumen.duracion) : '—',
        series: resumen.series, reps: resumen.reps, tonelaje: un.n(resumen.tonelaje), etiquetaTonelaje: un.u === 'lb' ? 'LB MOVIDAS' : 'KG MOVIDOS',
        cambios: deltas, frenteA, intensidad: datos.intensidad,
        ejercicios: datos.lista.map((x) => ({ nombre: nombre(x.ejercicioId), series: x.series, detalle: x.cardio ? `${x.cardio.minutos} min` : undefined, flecha: x.flecha, record: x.record })),
      });
      await compartirImagen(blob, `carga-${fila.fecha}.png`, fila.nombre);
    } finally { setCompartiendo(false); }
  };

  return (
    <div className="pantalla" onClick={() => setTocado(null)}>
      <Cabecera izquierda="VOLVER AL ENTRENAMIENTO" alVolver={() => void volver()}>
        <span className="c-label">{fechaCorta(fila.fecha, true)}{textoHorario(fila.inicio, fila.fin) ? ` · ${textoHorario(fila.inicio, fila.fin)}` : ''}</span>
        <Titulo>{fila.nombre}</Titulo>
        <div className="resumen__cifras">
          <Cifra valor={resumen.duracion !== null ? duracionCorta(resumen.duracion) : '—'} etiqueta="DURACIÓN" />
          <Cifra valor={String(resumen.series)} etiqueta="SERIES" cambio={deltas?.series} />
          <Cifra valor={String(resumen.reps)} etiqueta="REPS" cambio={deltas?.reps} />
          <Cifra valor={un.p(resumen.tonelaje, 0)} etiqueta={`${un.et} TONELAJE`} cambio={deltas ? Math.round(deltas.tonelaje) : undefined} />
        </div>
        {frenteA ? <span className="c-label resumen__frente">{frenteA}</span> : null}
      </Cabecera>

      <div className="pantalla__contenido">
        <Valoracion etiqueta="CALIDAD" pregunta="¿QUÉ TAL HA IDO?" valor={calidad} alResponder={(v) => valorar('calidad', v)} />
        <Valoracion etiqueta="DIFICULTAD" pregunta="¿CUÁNTO TE HA COSTADO?" valor={dificultad} alResponder={(v) => valorar('dificultad', v)} />
        <Valoracion etiqueta="SUEÑO" pregunta="¿QUÉ TAL HAS DORMIDO?" valor={sueno} alResponder={(v) => valorar('sueno', v)} />
        <Valoracion etiqueta="ALIMENTACIÓN" pregunta="¿QUÉ TAL HAS COMIDO?" valor={alimentacion} alResponder={(v) => valorar('alimentacion', v)} />

        <section style={{ display: 'flex', flexDirection: 'column', gap: 12, borderTop: '1px solid var(--hairline)', paddingTop: 18 }}>
          <h2 className="subtitulo">Lo que has hecho</h2>
          <div className="resumen__medio">
            <div className="resumen__cuerpos">
              <FiguraCuerpo lado="frente" ancho={62} intensidad={datos.intensidad} seleccionado={tocado} alTocar={(m) => setTocado(m === tocado ? null : m)} />
              <FiguraCuerpo lado="espalda" ancho={62} intensidad={datos.intensidad} seleccionado={tocado} alTocar={(m) => setTocado(m === tocado ? null : m)} />
              <div className="resumen__leyenda c-label">
                <span><i style={{ background: 'var(--accent-light)' }} />DIRECTO</span>
                <span><i style={{ background: 'var(--accent)' }} />INDIRECTO</span>
              </div>
            </div>
            <div className="resumen__lista">
              {datos.lista.map((x, i) => {
                const h = datos.entreno.ejercicios[i];
                const abierto = abiertoEj === i;
                let n = 0;
                return (
                  <div key={`${x.ejercicioId}-${i}`} className="resumen__ej">
                    <button type="button" className="resumen__fila" aria-expanded={abierto} onClick={(e) => { e.stopPropagation(); setAbiertoEj(abierto ? null : i); }}>
                      <span className="resumen__nombre">{nombre(x.ejercicioId)}{x.record ? <span className="resumen__record">RÉCORD</span> : null}</span>
                      <span className="resumen__series">{x.cardio ? `${x.cardio.minutos} min` : `${x.series} ${x.series === 1 ? 'serie' : 'series'}`}<Flecha f={x.flecha} /></span>
                    </button>
                    {abierto ? (
                      <div className="resumen__detalle">
                        {h.cardio ? (
                          <>
                            <span className="c-label">{(tiposCardio(perfil.cardio_tipos).find((t) => t.id === h.cardio!.tipo)?.nombre ?? 'Cardio').toUpperCase()}{x.cardio?.km != null ? ` · ${formatear(x.cardio.km)} KM` : ''}{h.cardio.esfuerzo ? ` · ESFUERZO ${h.cardio.esfuerzo}` : ''}</span>
                            {h.cardio.tramos.map((t, j) => (
                              <div key={j} className="resumen__serie">
                                <span className="c-label">{String(j + 1).padStart(2, '0')}</span>
                                <span>{Math.round(t.duracion / 60)} min</span>
                                <span className="c-label">{textoTramo(t)}</span>
                              </div>
                            ))}
                          </>
                        ) : null}
                        {h.series.map((s, j) => {
                          const drop = !!s.esDropset;
                          return (
                            <div key={j} className="resumen__serie">
                              <span className="c-label" style={{ color: drop ? 'var(--drop)' : undefined }}>{drop ? 'DROP' : String(++n).padStart(2, '0')}</span>
                              <span>{s.kg < 0 ? '−' : ''}{un.p(Math.abs(s.kg))} {un.min} × {s.reps}</span>
                              <span className="c-label">{s.rir != null ? `RIR ${s.rir}` : ''}</span>
                            </div>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
          {musculoTocado ? (
            <div onClick={(e) => e.stopPropagation()} style={{ borderTop: '1px solid var(--hairline)', animation: 'c-sheet-in var(--dur-enter) var(--ease-ios) both' }}>
              <div className="c-row">
                <span>{musculoTocado.nombre}</span>
                <span className="c-row__meta">{datos.series.get(musculoTocado.id) ? `${formatear(Math.round(datos.series.get(musculoTocado.id)! * 100) / 100)} SERIES HOY` : 'SIN SERIES HOY'}</span>
              </div>
              {(datos.aportes.get(musculoTocado.id) ?? []).map((a, i) => (
                <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10, padding: '8px 0 8px 12px', borderBottom: '1px solid var(--hairline)' }}>
                  <span style={{ font: '500 15px var(--font-display)', color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.nombre}</span>
                  <span className="c-label" style={{ flex: 'none', color: a.directo ? 'var(--accent-light)' : undefined }}>
                    {a.directo ? 'DIRECTO' : 'INDIRECTO'} · {formatear(Math.round(a.series * 100) / 100)} {a.series === 1 ? 'SERIE' : 'SERIES'}
                  </span>
                </div>
              ))}
            </div>
          ) : null}
        </section>

        {/* Entreno libre: se puede guardar como rutina propia */}
        {guardada ? (
          <div className="cabecera__fila" style={{ minHeight: 44, borderTop: '1px solid var(--hairline)', borderBottom: '1px solid var(--hairline)' }}>
            <span className="c-label" style={{ color: 'var(--ink)' }}>✓ GUARDADO COMO «{guardada.nombre.toUpperCase()}»</span>
            <button type="button" className="c-label" onClick={() => navegar(`/rutina/${guardada.id}`)} style={{ background: 'none', border: 0, padding: '12px 0', color: 'var(--accent-light)', cursor: 'pointer' }}>VER RUTINA →</button>
          </div>
        ) : !fila.rutina_id && datos.lista.length ? (
          <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }} onClick={(e) => e.stopPropagation()}>
            <span className="c-label">GUARDAR COMO RUTINA · MISMOS EJERCICIOS Y SERIES</span>
            <input className="c-field" placeholder="Nombre de la rutina" value={nombreRutina} onChange={(e) => setNombreRutina(e.target.value)}
              style={{ textAlign: 'left', padding: '0 12px', fontWeight: 400 }} />
            <Boton variante="contorno" disabled={guardando || !nombreRutina.trim()}
              onClick={() => (pendientes.vacios || pendientes.sinAnotar ? setPreguntar('guardar') : void guardarRutina(true))}>Guardar como rutina</Boton>
          </section>
        ) : null}

        {/* Entreno de una rutina con cambios: se puede actualizar la plantilla */}
        {fila.rutina_id && !guardada && (cambios.length || actualizada) ? (
          actualizada ? (
            <div className="cabecera__fila" style={{ minHeight: 44, borderTop: '1px solid var(--hairline)', borderBottom: '1px solid var(--hairline)' }}>
              <span className="c-label" style={{ color: 'var(--ink)' }}>✓ RUTINA ACTUALIZADA</span>
              <button type="button" className="c-label" onClick={() => navegar(`/rutina/${fila.rutina_id}`)} style={{ background: 'none', border: 0, padding: '12px 0', color: 'var(--accent-light)', cursor: 'pointer' }}>VER RUTINA →</button>
            </div>
          ) : (
            <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }} onClick={(e) => e.stopPropagation()}>
              <span className="c-label">ACTUALIZAR RUTINA · HOY HA CAMBIADO</span>
              <div>
                {cambios.map((c, i) => (
                  <div key={i} style={{ padding: '8px 0', borderBottom: '1px solid var(--hairline)', font: '500 15px var(--font-display)', color: c.startsWith('+') ? 'var(--accent-light)' : c.startsWith('−') ? 'var(--drop)' : 'var(--text)' }}>{c}</div>
                ))}
              </div>
              <Boton variante="contorno" disabled={guardando}
                onClick={() => (pendientes.vacios || pendientes.sinAnotar ? setPreguntar('actualizar') : void actualizar(true))}>Actualizar rutina</Boton>
            </section>
          )
        ) : null}

        <Boton variante="contorno" disabled={compartiendo} onClick={(e) => { e.stopPropagation(); void compartir(); }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M12 15V3M7 8l5-5 5 5M5 13v8h14v-8" /></svg>
            {compartiendo ? 'Preparando imagen…' : 'Compartir'}
          </span>
        </Boton>
        <Boton variante="principal" onClick={(e) => { const el = e.currentTarget; transicionDeColor(el, () => navegar('/', { replace: true })); }}>Ir al inicio</Boton>
      </div>

      {preguntar ? (
        <div className="capa capa--centro c-scrim" onClick={() => setPreguntar(null)}>
          <div className="c-dialog" role="alertdialog" aria-label="¿Incluir lo que no hiciste?" onClick={(e) => e.stopPropagation()}>
            <span className="c-empty__title" style={{ fontSize: 28 }}>¿Lo incluyo en la rutina?</span>
            <span className="c-empty__text">Hay {textoPendientes}. Si lo incluyes, la rutina los guarda con las series que tenías puestas. En el entreno solo cuenta lo que hiciste.</span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8, marginTop: 4 }}>
              <button type="button" className="c-btn c-btn--secondary" onClick={() => void (preguntar === 'guardar' ? guardarRutina(false) : actualizar(false))}>No incluir</button>
              <button type="button" className="c-btn c-btn--accent" onClick={() => void (preguntar === 'guardar' ? guardarRutina(true) : actualizar(true))}>Incluir</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Cifra({ valor, etiqueta, cambio }: { valor: string; etiqueta: string; cambio?: number }) {
  return (
    <div className="resumen__cifra">
      <b><TextoAjustado maximo={30} minimo={16}>{valor}</TextoAjustado></b>
      <span className="c-label" style={{ color: 'var(--haze)' }}>{etiqueta}</span>
      <i className={cambio === undefined ? '' : cambio > 0 ? 'c-up' : cambio < 0 ? 'resumen__baja' : 'resumen__igual'}>
        {cambio === undefined ? '\u00a0' : cambio === 0 ? '=' : `${cambio > 0 ? '▲ +' : '▼ −'}${new Intl.NumberFormat('es-ES').format(Math.abs(cambio))}`}
      </i>
    </div>
  );
}

function Flecha({ f }: { f: Flecha }) {
  if (f === 'nuevo') return <em className="resumen__flecha resumen__flecha--nuevo">NUEVO</em>;
  return <em className={`resumen__flecha ${f === 'sube' ? 'c-up' : f === 'baja' ? 'resumen__baja' : 'resumen__igual'}`}>{f === 'sube' ? '▲' : f === 'baja' ? '▼' : '='}</em>;
}

/**
 * Pregunta del 1 al 10. Al responder se comprime, muestra «✓» con la nota y desaparece.
 */
function Valoracion({ etiqueta, pregunta, valor, alResponder }: { etiqueta: string; pregunta: string; valor: number | null; alResponder: (v: number) => void }) {
  const [fase, setFase] = useState<'pregunta' | 'hecha' | 'fuera' | 'oculta'>(valor === null ? 'pregunta' : 'oculta');
  useEffect(() => {
    if (fase === 'hecha') { const t = setTimeout(() => setFase('fuera'), 900); return () => clearTimeout(t); }
    if (fase === 'fuera') { const t = setTimeout(() => setFase('oculta'), 380); return () => clearTimeout(t); }
  }, [fase]);
  if (fase === 'oculta') return null;
  const recogida = fase !== 'pregunta';
  return (
    <div onClick={(e) => e.stopPropagation()} style={{
      overflow: 'hidden', transition: 'max-height 360ms var(--ease-ios), opacity 360ms var(--ease-ios), margin 360ms var(--ease-ios)',
      maxHeight: fase === 'fuera' ? 0 : recogida ? 44 : 120, opacity: fase === 'fuera' ? 0 : 1, marginBottom: fase === 'fuera' ? -16 : 0,
    }}>
      {recogida ? (
        <div className="cabecera__fila" style={{ minHeight: 44, borderTop: '1px solid var(--hairline)', borderBottom: '1px solid var(--hairline)' }}>
          <span className="c-label" style={{ color: 'var(--ink)' }}>{etiqueta} {valor}</span>
          <span style={{ color: 'var(--accent-light)', font: '500 18px var(--font-display)' }}>✓</span>
        </div>
      ) : (
        <fieldset style={{ border: 0, padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <legend className="c-label" style={{ paddingBottom: 8 }}>{pregunta} · {etiqueta}</legend>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(10, minmax(0, 1fr))', gap: 4 }}>
            {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
              <button key={n} type="button" onClick={() => { alResponder(n); setFase('hecha'); }}
                className="c-btn c-btn--secondary" style={{ minHeight: 44, padding: 0, fontSize: 16 }}>{n}</button>
            ))}
          </div>
        </fieldset>
      )}
    </div>
  );
}
