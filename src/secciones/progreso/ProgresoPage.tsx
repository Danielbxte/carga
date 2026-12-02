import { useMemo, useState } from 'react';
import { Boton, Cabecera, FilaMusculo, Grafica, Radar, Segmentado, Titulo } from '../../ui/index.ts';
import { bloquesDe7Dias, cambioPorcentual, formatear, hoyLocal, objetivoDe, sesionesDeEjercicio, volumenPorMusculo } from '../../dominio/index.ts';
import { cambiarPerfil, useBiblioteca, useEjerciciosFilas, useEntrenos, useMusculos, useObjetivosPersonalizados, usePerfil, usePesos } from '../../datos/index.ts';
import { guardarPeso } from './acciones.ts';

type Vista = 'mus' | 'ex' | 'peso';
type MetricaEj = 'rm' | 'mejor' | 'ton';
const corta = new Intl.DateTimeFormat('es-ES', { month: 'short' });
const mes = (iso: string) => corta.format(new Date(iso + 'T12:00')).replace('.', '').toUpperCase();
const signo = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${formatear(Math.abs(n))}`;

/** Progreso: músculos (radar y lista), ejercicios (1RM y gráfica) y peso corporal. */
export function ProgresoPage() {
  const [vista, setVista] = useState<Vista>('mus');
  return (
    <>
      <Cabecera izquierda="//// PROGRESO" derecha="ÚLTIMOS 7 DÍAS">
        <Titulo>{vista === 'mus' ? 'Músculos' : vista === 'ex' ? 'Ejercicios' : 'Peso'}</Titulo>
        <Segmentado etiqueta="Qué ver" valor={vista} alCambiar={setVista} opciones={[{ valor: 'mus', texto: 'MÚSCULOS' }, { valor: 'ex', texto: 'EJERCICIOS' }, { valor: 'peso', texto: 'PESO' }]} />
      </Cabecera>
      <div className="pantalla__contenido">
        {vista === 'mus' ? <Musculos /> : vista === 'ex' ? <Ejercicios /> : <Peso />}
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
  const elegidos = perfil.musculos_radar;
  const alternar = (id: number) => void cambiarPerfil(perfil, { musculos_radar: elegidos.includes(id) ? elegidos.filter((x) => x !== id) : [...elegidos, id] });

  return (
    <>
      <div className="cabecera__fila">
        <span className="c-label">SERIES · OBJETIVO {perfil.objetivo_series}</span>
        <button type="button" className="c-label" onClick={() => setEditando(!editando)} style={{ background: 'none', border: 0, color: 'var(--accent-light)', padding: '12px 0' }}>{editando ? 'LISTO' : 'EDITAR GRÁFICO'}</button>
      </div>
      {editando ? (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {musculos.map((m) => {
            const on = elegidos.includes(m.id);
            return <Boton key={m.id} variante={on ? 'acento' : 'contorno'} aria-pressed={on} style={{ minHeight: 36, padding: '0 10px', fontSize: 12 }} onClick={() => alternar(m.id)}>{on ? '✓ ' : ''}{m.nombre.toUpperCase()}</Boton>;
          })}
        </div>
      ) : (
        <Radar puntos={elegidos.map((id) => filas.find((f) => f.m.id === id)).filter((f) => f !== undefined).map((f) => ({ nombre: f.m.nombre, series: f.series, objetivo: f.objetivo }))} />
      )}
      <div>
        {[...filas].sort((a, b) => (b.objetivo ? b.series / b.objetivo : 0) - (a.objetivo ? a.series / a.objetivo : 0)).map((f) => (
          <FilaMusculo key={f.m.id} nombre={f.m.nombre} series={f.series} objetivo={f.objetivo} a={`/progreso/musculo/${f.m.id}`} />
        ))}
      </div>
    </>
  );
}

function Ejercicios() {
  const biblioteca = useBiblioteca();
  const entrenos = useEntrenos();
  const fichas = useEjerciciosFilas();
  const [elegido, setElegido] = useState<string | null>(null);
  const [metrica, setMetrica] = useState<MetricaEj>('rm');

  const lista = useMemo(() => {
    if (!biblioteca || !entrenos) return [];
    return fichas.map((f) => ({ f, sesiones: sesionesDeEjercicio(entrenos, biblioteca, f.id).slice(-12) }))
      .filter((x) => x.sesiones.length > 0)
      .sort((a, b) => b.sesiones.at(-1)!.fecha.localeCompare(a.sesiones.at(-1)!.fecha));
  }, [biblioteca, entrenos, fichas]);

  if (lista.length === 0) return <span className="c-empty__text">Cuando termines tu primer entreno, aquí verás el 1RM estimado de cada ejercicio.</span>;
  const actual = lista.find((x) => x.f.id === elegido) ?? lista[0];
  const valores = actual.sesiones.map((s) => (metrica === 'rm' ? s.mejorRm ?? 0 : metrica === 'mejor' ? s.cargaMaxima : s.tonelaje));
  const cambio = cambioPorcentual(valores.at(-1)!, valores[0]);

  return (
    <>
      <span className="c-label">1RM ESTIMADO · TOCA UN EJERCICIO</span>
      <div>
        {lista.map(({ f, sesiones }) => {
          const rms = sesiones.map((s) => s.mejorRm ?? 0);
          const d = cambioPorcentual(rms.at(-1)!, rms[0]);
          return (
            <button key={f.id} type="button" className="c-row" onClick={() => setElegido(f.id)} aria-pressed={f.id === actual.f.id}
              style={{ width: '100%', border: 0, borderBottom: '1px solid var(--hairline)', background: f.id === actual.f.id ? 'var(--panel)' : 'transparent', textAlign: 'left', padding: '0 8px', font: 'inherit', fontSize: 17, fontWeight: 500 }}>
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.nombre}</span>
              <span style={{ display: 'flex', gap: 10 }}>
                <span className="c-row__meta">{formatear(Math.round(rms.at(-1)! * 10) / 10)} KG</span>
                <span className={`c-label ${d && d > 0 ? 'c-up' : d && d < 0 ? 'c-down' : ''}`}>{d === null ? '' : `${signo(d)} %`}</span>
              </span>
            </button>
          );
        })}
      </div>
      <section style={{ display: 'flex', flexDirection: 'column', gap: 10, borderTop: '1px solid var(--hairline)', paddingTop: 12 }}>
        <div className="cabecera__fila"><h2 className="subtitulo">{actual.f.nombre}</h2><span className="c-label">ÚLTIMAS {actual.sesiones.length} SESIONES</span></div>
        <Segmentado etiqueta="Métrica" valor={metrica} alCambiar={setMetrica} opciones={[{ valor: 'rm', texto: '1RM EST.' }, { valor: 'mejor', texto: 'MEJOR SERIE' }, { valor: 'ton', texto: 'TONELAJE' }]} />
        <div className="cabecera__fila">
          <span style={{ fontSize: 30, fontWeight: 500, color: 'var(--ink)' }}>{formatear(Math.round(valores.at(-1)! * 10) / 10)} kg</span>
          <span className={`c-label ${cambio && cambio > 0 ? 'c-up' : cambio && cambio < 0 ? 'c-down' : ''}`}>{cambio === null ? '' : `${signo(cambio)} % EN ${valores.length} SESIONES`}</span>
        </div>
        <Grafica valores={valores} decimales={metrica === 'ton' ? 0 : 1} etiquetas={[mes(actual.sesiones[0].fecha), mes(actual.sesiones.at(-1)!.fecha)]} descripcion={`${actual.f.nombre}: evolución de las últimas sesiones`} />
      </section>
    </>
  );
}

function Peso() {
  const pesos = usePesos();
  const [texto, setTexto] = useState('');
  const recientes = pesos.slice(-12);
  const ultimo = recientes.at(-1);
  const guardarTexto = async () => {
    const n = parseFloat(texto.replace(',', '.'));
    if (!Number.isFinite(n) || n < 20 || n > 400) return;
    await guardarPeso(Math.round(n * 10) / 10);
    setTexto('');
  };
  return (
    <>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', gap: 8, alignItems: 'end' }}>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span className="c-label">PESO DE HOY (KG)</span>
          <input className="c-field" inputMode="decimal" placeholder={ultimo ? formatear(ultimo.valor) : '75,0'} value={texto} onChange={(e) => setTexto(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void guardarTexto(); }} />
        </label>
        <Boton variante="principal" onClick={() => void guardarTexto()}>Guardar</Boton>
      </div>
      {ultimo ? (
        <>
          <div className="cabecera__fila">
            <span style={{ fontSize: 30, fontWeight: 500, color: 'var(--ink)' }}>{formatear(ultimo.valor)} kg <span className="c-label">ACTUAL</span></span>
            {recientes.length > 1 ? <span className="c-label">{signo(Math.round((ultimo.valor - recientes[0].valor) * 10) / 10)} KG · ÚLTIMOS {recientes.length} REGISTROS</span> : null}
          </div>
          {recientes.length > 1 ? <Grafica valores={recientes.map((r) => r.valor)} decimales={1} etiquetas={[mes(recientes[0].fecha), 'HOY']} descripcion="Evolución del peso corporal" /> : null}
        </>
      ) : null}
      <span className="c-label">SE USA EN LOS EJERCICIOS CON TU PROPIO PESO.</span>
    </>
  );
}
