import { useMemo, useState } from 'react';
import { Boton, Cabecera, Dialogo, FilaDeslizable, FilaMusculo, Grafica, Radar, Segmentado, Titulo, useRecordado, Info, AvisoOrientativo } from '../../ui/index.ts';
import { aKilos, LB_POR_KG, bloquesDe7Dias, pesoCorporalValido, cambioPorcentual, formatear, hoyLocal, indexar, objetivoDe, puntuar, sesionesDeEjercicio, sumarDias, volumenPorMusculo } from '../../dominio/index.ts';
import { cambiarPerfil, useBiblioteca, useEjerciciosFilas, useEntrenos, useMusculos, useObjetivosPersonalizados, usePerfil, usePesos, useUnidad } from '../../datos/index.ts';
import { borrarPeso, guardarPeso } from './acciones.ts';
import { Medidas } from './Medidas.tsx';
import { CardioProgreso } from './CardioProgreso.tsx';

type Vista = 'mus' | 'ex' | 'peso' | 'med';
type MetricaEj = 'rm' | 'mejor' | 'ton';
const corta = new Intl.DateTimeFormat('es-ES', { month: 'short' });
const mes = (iso: string) => corta.format(new Date(iso + 'T12:00')).replace('.', '').toUpperCase();
const signo = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${formatear(Math.abs(n))}`;

/** Progreso: músculos (radar y lista), ejercicios (1RM y gráfica) y peso corporal. */
export function ProgresoPage() {
  const [vista, setVista] = useRecordado<Vista>('progreso.vista', 'mus');
  return (
    <>
      <Cabecera izquierda="//// PROGRESO" derecha="ÚLTIMOS 7 DÍAS">
        <Titulo>{vista === 'mus' ? 'Músculos' : vista === 'ex' ? 'Ejercicios' : vista === 'peso' ? 'Peso' : 'Medidas'}</Titulo>
        <Segmentado etiqueta="Qué ver" valor={vista} alCambiar={setVista} opciones={[{ valor: 'mus', texto: 'MÚSCULOS' }, { valor: 'ex', texto: 'EJERCICIOS' }, { valor: 'peso', texto: 'PESO' }, { valor: 'med', texto: 'MEDIDAS' }]} />
      </Cabecera>
      <div className="pantalla__contenido">
        {vista === 'mus' ? <Musculos /> : vista === 'ex' ? <Ejercicios /> : vista === 'peso' ? <Peso /> : <Medidas />}
      </div>
    </>
  );
}

function Musculos() {
  const biblioteca = useBiblioteca();
  const entrenos = useEntrenos();
  const musculos = useMusculos();
  const perfil = usePerfil();
  const personalizados = useObjetivosPersonalizados();
  const [editando, setEditando] = useState(false);
  const volumen = useMemo(() => (biblioteca && entrenos ? volumenPorMusculo(entrenos, biblioteca, bloquesDe7Dias(hoyLocal(), 1)[0]) : new Map()), [biblioteca, entrenos]);
  const filas = musculos.map((m) => ({ m, series: volumen.get(m.id)?.series ?? 0, objetivo: objetivoDe(m.id, perfil.objetivo_series, personalizados) }));
  const ocultos = new Set(perfil.musculos_ocultos ?? []);
  const [verOcultos, setVerOcultos] = useRecordado('progreso.verOcultos', false);
  const elegidos = perfil.musculos_radar.filter((id) => !ocultos.has(id));
  const ocultar = (id: number, oculto: boolean) => void cambiarPerfil(perfil, {
    musculos_ocultos: oculto ? [...ocultos, id] : [...ocultos].filter((x) => x !== id),
  });
  const alternar = (id: number) => void cambiarPerfil(perfil, { musculos_radar: elegidos.includes(id) ? elegidos.filter((x) => x !== id) : [...elegidos, id] });

  return (
    <>
      <div className="cabecera__fila">
        <span className="c-label">SERIES · OBJETIVO {perfil.objetivo_series}</span>
        <button type="button" className="c-label" onClick={() => setEditando(!editando)} style={{ background: 'none', border: 0, color: 'var(--accent-light)', padding: '12px 0' }}>{editando ? 'LISTO' : 'EDITAR GRÁFICO'}</button>
      </div>
      {editando ? (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {musculos.filter((m) => !ocultos.has(m.id)).map((m) => {
            const on = elegidos.includes(m.id);
            return <Boton key={m.id} variante={on ? 'acento' : 'contorno'} aria-pressed={on} style={{ minHeight: 36, padding: '0 10px', fontSize: 12 }} onClick={() => alternar(m.id)}>{on ? '✓ ' : ''}{m.nombre.toUpperCase()}</Boton>;
          })}
        </div>
      ) : (
        <Radar puntos={elegidos.map((id) => filas.find((f) => f.m.id === id)).filter((f) => f !== undefined).map((f) => ({ nombre: f.m.nombre, series: f.series, objetivo: f.objetivo }))} />
      )}
      <div>
        {[...filas].filter((f) => !ocultos.has(f.m.id)).sort((a, b) => (b.objetivo ? b.series / b.objetivo : 0) - (a.objetivo ? a.series / a.objetivo : 0)).map((f) => (
          <FilaDeslizable key={f.m.id} accion="OCULTAR" alAccion={() => ocultar(f.m.id, true)}>
            <FilaMusculo nombre={f.m.nombre} series={f.series} objetivo={f.objetivo} a={`/progreso/musculo/${f.m.id}`} />
          </FilaDeslizable>
        ))}
      </div>
      {ocultos.size ? (
        <section>
          <button type="button" aria-expanded={verOcultos} onClick={() => setVerOcultos(!verOcultos)} className="c-row"
            style={{ width: '100%', background: 'none', border: 0, borderTop: '1px solid var(--hairline)', borderBottom: '1px solid var(--hairline)', padding: 0, cursor: 'pointer', color: 'var(--ink)' }}>
            <span className="c-label" style={{ color: 'var(--ink)' }}>OCULTOS ({ocultos.size})</span><span className="c-row__meta">{verOcultos ? '−' : '+'}</span>
          </button>
          {verOcultos ? (
            <>
              <span className="c-label" style={{ display: 'block', padding: '8px 0' }}>MANTÉN PULSADO Y DESLIZA A LA DERECHA PARA MOSTRAR</span>
              {filas.filter((f) => ocultos.has(f.m.id)).map((f) => (
                <FilaDeslizable key={f.m.id} accion="MOSTRAR" alAccion={() => ocultar(f.m.id, false)}>
                  <div style={{ opacity: 0.55 }}><FilaMusculo nombre={f.m.nombre} series={f.series} objetivo={f.objetivo} a={`/progreso/musculo/${f.m.id}`} /></div>
                </FilaDeslizable>
              ))}
            </>
          ) : null}
        </section>
      ) : null}
    </>
  );
}

function Ejercicios() {
  const un = useUnidad();
  const biblioteca = useBiblioteca();
  const entrenos = useEntrenos();
  const fichas = useEjerciciosFilas();
  const [elegido, setElegido] = useRecordado<string | null>('progreso.elegido', null);
  const [metrica, setMetrica] = useRecordado<MetricaEj>('progreso.metrica', 'rm');
  const [periodoEj, setPeriodoEj] = useRecordado<'1m' | '3m' | '6m' | 'todo'>('progreso.periodoEj', '3m');
  const [texto, setTexto] = useRecordado('progreso.textoEj', '');

  const lista = useMemo(() => {
    if (!biblioteca || !entrenos) return [];
    const ids = new Set(entrenos.flatMap((e) => e.ejercicios.map((h) => h.ejercicioId)));
    return [...ids].map((id) => ({ id, nombre: biblioteca.get(id)?.nombre ?? fichas.find((f) => f.id === id)?.nombre ?? 'Ejercicio', grupo: fichas.find((f) => f.id === id)?.grupo ?? '', todas: sesionesDeEjercicio(entrenos, biblioteca, id), sesiones: sesionesDeEjercicio(entrenos, biblioteca, id).slice(-12) }))
      .filter((x) => x.sesiones.length > 0)
      .sort((a, b) => b.sesiones.at(-1)!.fecha.localeCompare(a.sesiones.at(-1)!.fecha));
  }, [biblioteca, entrenos, fichas]);

  const filtrada = useMemo(() => {
    if (!texto.trim()) return lista;
    const puntuados = (parcial: boolean) => lista.map((x) => ({ x, p: puntuar(texto, indexar(x.nombre, [x.grupo]), parcial) })).filter((y) => y.p > 0).sort((a, b) => b.p - a.p).map((y) => y.x);
    const exactos = puntuados(false);
    return exactos.length ? exactos : puntuados(true);
  }, [lista, texto]);

  const hayCardio = !!entrenos?.some((e) => e.ejercicios.some((h) => h.cardio?.tramos.length));
  if (lista.length === 0 && !hayCardio) return <span className="c-empty__text">Cuando termines tu primer entrenamiento, aquí verás el 1RM estimado de cada ejercicio.</span>;

  return (
    <>
      {hayCardio && entrenos ? <CardioProgreso entrenos={entrenos} /> : null}
      {lista.length > 5 ? (
        <input className="c-field" type="search" placeholder="Buscar ejercicio: press, bench, pecho…" value={texto} onChange={(e) => setTexto(e.target.value)}
          style={{ textAlign: 'left', padding: '0 12px', fontWeight: 400, fontSize: 16 }} />
      ) : null}
      <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span className="c-label" style={{ whiteSpace: 'nowrap' }}>1RM ESTIMADO</span>
        <Info titulo="1RM estimado">
          <AvisoOrientativo />
          <p style={{ margin: 0 }}>Es el peso que en teoría podrías levantar una sola vez. Se calcula con tu mejor serie de cada sesión: <b>kg × (1 + (reps + RIR) / 30)</b>. Por eso las series sin RIR apuntado no cuentan.</p>
          <p style={{ margin: 0 }}>El <b>porcentaje</b> es cuánto ha cambiado ese 1RM estimado entre la primera y la última de las sesiones que se muestran (hasta 12). Sirve para ver si un ejercicio progresa, no para compararlo con otros.</p>
        </Info>
        <span className="c-label">· TOCA UNO PARA VER SU GRÁFICA</span>
      </span>
      <div>
        {filtrada.length === 0 ? <span className="c-empty__text">Nada con «{texto}».</span> : filtrada.map(({ id, nombre, sesiones, todas }) => {
          const rms = sesiones.map((s) => s.mejorRm ?? 0);
          const d = cambioPorcentual(rms.at(-1)!, rms[0]);
          const abierto = id === elegido;
          // La gráfica desplegada usa el periodo elegido (las filas siguen con las últimas sesiones)
          const enPeriodo = periodoEj === 'todo' ? todas : todas.filter((s) => s.fecha >= desdeDe(periodoEj));
          const valores = enPeriodo.map((s) => un.n(metrica === 'rm' ? s.mejorRm ?? 0 : metrica === 'mejor' ? s.cargaMaxima : s.tonelaje));
          const cambio = valores.length > 1 ? cambioPorcentual(valores.at(-1)!, valores[0]) : null;
          return (
            <div key={id} style={{ borderBottom: '1px solid var(--hairline)' }}>
              <button type="button" className="c-row" onClick={() => setElegido(abierto ? null : id)} aria-expanded={abierto}
                style={{ width: '100%', border: 0, borderBottom: 0, background: abierto ? 'var(--panel)' : 'transparent', textAlign: 'left', padding: '0 8px', font: 'inherit', fontSize: 16, fontWeight: 500, gap: 10 }}>
                <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{nombre}</span>
                <span style={{ display: 'flex', gap: 8, flex: 'none', whiteSpace: 'nowrap', alignItems: 'baseline' }}>
                  <span style={{ font: '400 12px var(--font-mono)', color: 'var(--text)' }}>{un.p(rms.at(-1)!, 1)} {un.et}</span>
                  <span className={d && d > 0 ? 'c-up' : d && d < 0 ? 'c-down' : ''} style={{ font: '400 11px var(--font-mono)', minWidth: 52, textAlign: 'right' }}>{d === null ? '' : `${signo(d)} %`}</span>
                </span>
              </button>
              {abierto ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '10px 0 14px', animation: 'c-sheet-in var(--dur-enter) var(--ease-ios) both' }}>
                  <Segmentado etiqueta="Periodo" valor={periodoEj} alCambiar={setPeriodoEj} opciones={[{ valor: '1m', texto: '1 M' }, { valor: '3m', texto: '3 M' }, { valor: '6m', texto: '6 M' }, { valor: 'todo', texto: 'TODO' }]} />
                  <Segmentado etiqueta="Métrica" valor={metrica} alCambiar={setMetrica} opciones={[{ valor: 'rm', texto: '1RM EST.' }, { valor: 'mejor', texto: 'CARGA MÁX.' }, { valor: 'ton', texto: 'TONELAJE' }]} />
                  {valores.length === 0 ? <span className="c-empty__text">No lo has hecho en este periodo.</span> : (
                    <>
                      <div className="cabecera__fila">
                        <span style={{ fontSize: 28, fontWeight: 500, color: 'var(--ink)' }}>{formatear(Math.round(valores.at(-1)! * 10) / 10)} {un.min}</span>
                        <span className={`c-label ${cambio && cambio > 0 ? 'c-up' : cambio && cambio < 0 ? 'c-down' : ''}`}>{cambio === null ? '' : `${signo(cambio)} % EN ${valores.length} ${valores.length === 1 ? 'SESIÓN' : 'SESIONES'}`}</span>
                      </div>
                      <Grafica valores={valores} decimales={metrica === 'ton' ? 0 : 1} etiquetas={[mes(enPeriodo[0].fecha), mes(enPeriodo.at(-1)!.fecha)]} descripcion={`${nombre}: evolución en el periodo`} />
                    </>
                  )}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </>
  );
}

/** Primer día de un periodo hacia atrás desde hoy (1, 3 o 6 meses). */
const desdeDe = (p: '1m' | '3m' | '6m') => sumarDias(hoyLocal(), -({ '1m': 30, '3m': 91, '6m': 182 } as const)[p]);

type Periodo = '1m' | '3m' | '6m' | '1a' | 'todo';
const DIAS: Record<Periodo, number> = { '1m': 30, '3m': 91, '6m': 182, '1a': 365, todo: 100000 };
const NOMBRE_PERIODO: Record<Periodo, string> = { '1m': 'EN 1 MES', '3m': 'EN 3 MESES', '6m': 'EN 6 MESES', '1a': 'EN 1 AÑO', todo: 'DESDE EL PRIMER REGISTRO' };
const dia = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', year: '2-digit' });
const fechaCorta = (iso: string) => dia.format(new Date(iso + 'T12:00')).replace('.', '').toUpperCase();

function Peso() {
  const un = useUnidad();
  const pesos = usePesos();
  const [texto, setTexto] = useState('');
  const [verProgreso, setVerProgreso] = useState(false);
  const [periodo, setPeriodo] = useRecordado<Periodo>('progreso.periodo', '3m');
  const [aBorrar, setABorrar] = useState<string | null>(null);
  const hoy = hoyLocal();
  const ultimo = pesos.at(-1);

  const guardarTexto = async () => {
    if (!pesoCorporalValido(texto, un.u === 'lb' ? 1 / LB_POR_KG : 1)) return;
    const n = parseFloat(texto.replace(',', '.'));
    await guardarPeso(Math.round(aKilos(n, un.u) * 10) / 10);
    setTexto('');
  };

  const desde = sumarDias(hoy, -DIAS[periodo]);
  const enPeriodo = pesos.filter((p) => p.fecha >= desde);
  const cambio = enPeriodo.length > 1 ? Math.round(un.n(Number(enPeriodo.at(-1)!.valor) - Number(enPeriodo[0].valor)) * 10) / 10 : null;

  return (
    <>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', gap: 8, alignItems: 'end' }}>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span className="c-label">PESO DE HOY ({un.et})</span>
          <input className="c-field" inputMode="decimal" placeholder={ultimo ? un.p(Number(ultimo.valor), 1) : un.u === 'lb' ? '165' : '75,0'} value={texto} onChange={(e) => setTexto(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void guardarTexto(); }} />
        </label>
        <Boton variante="principal" onClick={() => void guardarTexto()}>Guardar</Boton>
      </div>
      {ultimo ? (
        <div className="cabecera__fila">
          <span style={{ fontSize: 30, fontWeight: 500, color: 'var(--ink)' }}>{un.p(Number(ultimo.valor), 1)} {un.min} <span className="c-label">ACTUAL</span></span>
          <span className="c-label">{ultimo.fecha === hoy ? 'ACTUALIZADO HOY' : fechaCorta(ultimo.fecha)}</span>
        </div>
      ) : null}

      {pesos.length > 1 ? (
        <section>
          <button type="button" aria-expanded={verProgreso} onClick={() => setVerProgreso(!verProgreso)} className="c-row"
            style={{ width: '100%', background: 'none', border: 0, borderTop: '1px solid var(--hairline)', borderBottom: '1px solid var(--hairline)', padding: 0, cursor: 'pointer', color: 'var(--ink)' }}>
            <span className="c-label" style={{ color: 'var(--ink)' }}>VER PROGRESO DE PESO</span><span className="c-row__meta">{verProgreso ? '−' : '+'}</span>
          </button>
          {verProgreso ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, paddingTop: 12 }}>
              <Segmentado etiqueta="Periodo" valor={periodo} alCambiar={setPeriodo}
                opciones={[{ valor: '1m', texto: '1 M' }, { valor: '3m', texto: '3 M' }, { valor: '6m', texto: '6 M' }, { valor: '1a', texto: '1 AÑO' }, { valor: 'todo', texto: 'TODO' }]} />
              {cambio !== null ? <span className="c-label">{signo(cambio)} {un.et} {NOMBRE_PERIODO[periodo]}</span> : null}
              <GraficaTemporal puntos={enPeriodo.map((p) => ({ fecha: p.fecha, valor: un.n(Number(p.valor)) }))} desde={periodo === 'todo' ? enPeriodo[0]?.fecha ?? hoy : desde} hasta={hoy} />
            </div>
          ) : null}
        </section>
      ) : null}

      {pesos.length ? (
        <section>
          <span className="c-label" style={{ display: 'block', padding: '8px 0' }}>REGISTROS · TOCA UNO PARA BORRARLO</span>
          {[...pesos].reverse().map((p, i, arr) => {
            const anterior = arr[i + 1];
            const d = anterior ? Math.round(un.n(Number(p.valor) - Number(anterior.valor)) * 10) / 10 : null;
            return (
              <button key={p.id} type="button" className="c-row" onClick={() => setABorrar(p.id)}
                style={{ width: '100%', background: 'none', border: 0, borderBottom: '1px solid var(--hairline)', padding: 0, cursor: 'pointer', color: 'var(--ink)' }}>
                <span className="c-label" style={{ color: 'var(--ink)' }}>{fechaCorta(p.fecha)}</span>
                <span style={{ display: 'flex', gap: 12, alignItems: 'baseline' }}>
                  <span style={{ font: '500 17px var(--font-display)' }}>{un.p(Number(p.valor), 1)} {un.min}</span>
                  <span className={`c-label ${d && d < 0 ? 'c-up' : d && d > 0 ? 'c-down' : ''}`} style={{ minWidth: 40, textAlign: 'right' }}>{d === null ? '' : d === 0 ? '=' : signo(d)}</span>
                </span>
              </button>
            );
          })}
        </section>
      ) : null}
      <span className="c-label">SE USA EN LOS EJERCICIOS CON TU PROPIO PESO.</span>
      <Dialogo abierto={aBorrar !== null} titulo="¿Borrar este registro?" texto="Se quita de la gráfica y del historial." confirmar="Borrar"
        alCancelar={() => setABorrar(null)} alConfirmar={async () => { if (aBorrar) await borrarPeso(aBorrar); setABorrar(null); }} />
    </>
  );
}

/** Peso frente al tiempo con fechas reales en el eje: los días sin pesarte se ven como hueco. */
export function GraficaTemporal({ puntos, desde, hasta }: { puntos: { fecha: string; valor: number }[]; desde: string; hasta: string }) {
  if (puntos.length < 2) return <span className="c-empty__text">Hacen falta al menos dos registros en este periodo.</span>;
  const W = 340, H = 170, pad = { l: 34, r: 8, t: 10, b: 22 };
  const t0 = Date.parse(desde + 'T12:00'), t1 = Math.max(t0 + 86400000, Date.parse(hasta + 'T12:00'));
  const vals = puntos.map((p) => p.valor);
  const min = Math.floor(Math.min(...vals) - 0.5), max = Math.ceil(Math.max(...vals) + 0.5);
  const x = (f: string) => pad.l + ((Date.parse(f + 'T12:00') - t0) / (t1 - t0)) * (W - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - (v - min) / Math.max(0.1, max - min)) * (H - pad.t - pad.b);
  const linea = puntos.map((p, i) => `${i ? 'L' : 'M'}${x(p.fecha).toFixed(1)} ${y(p.valor).toFixed(1)}`).join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Peso corporal a lo largo del tiempo">
      {[min, (min + max) / 2, max].map((v) => (
        <g key={v}>
          <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke="var(--hairline)" />
          <text x={pad.l - 6} y={y(v) + 4} textAnchor="end" fill="var(--muted)" style={{ font: '400 10px var(--font-mono)' }}>{formatear(Math.round(v * 10) / 10)}</text>
        </g>
      ))}
      <path d={linea} fill="none" stroke="var(--accent)" strokeWidth={2} />
      {puntos.map((p) => <rect key={p.fecha} x={x(p.fecha) - 2.5} y={y(p.valor) - 2.5} width={5} height={5} fill="var(--accent-light)" />)}
      <text x={pad.l} y={H - 6} fill="var(--muted)" style={{ font: '400 10px var(--font-mono)' }}>{fechaCorta(desde)}</text>
      <text x={W - pad.r} y={H - 6} textAnchor="end" fill="var(--muted)" style={{ font: '400 10px var(--font-mono)' }}>HOY</text>
    </svg>
  );
}
