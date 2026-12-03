import { useMemo, useState } from 'react';
import { Navigate, useParams } from 'react-router';
import { AvisoOrientativo, Cabecera, Dato, Grafica, Info, Segmentado, Titulo } from '../../ui/index.ts';
import {
  bloquesDe7Dias, cambioPorcentual, contribucion, diasEntre, formatear, hoyLocal, objetivoDe, progresoMedioPorBloque, redondear,
  seriesPorSeccion, volumenPorMusculo,
} from '../../dominio/index.ts';
import { useBiblioteca, useEjerciciosFilas, useEntrenos, useMusculos, useObjetivosPersonalizados, usePerfil, useSecciones } from '../../datos/index.ts';

type Metrica = 'prog' | 'series' | 'reps' | 'ton';
type Rango = '1m' | '3m' | '6m' | '1a' | 'todo';
const BLOQUES: Record<Exclude<Rango, 'todo'>, number> = { '1m': 5, '3m': 13, '6m': 26, '1a': 52 };
const NOTA: Record<Metrica, string> = {
  prog: 'PROGRESO MEDIO',
  series: 'DIRECTAS + INDIRECTAS × FACTOR',
  reps: 'REPETICIONES REPARTIDAS POR CONTRIBUCIÓN',
  ton: 'KG × REPS × CONTRIBUCIÓN',
};
const corta = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' });
const toneladas = (kg: number) => `${formatear(Math.round(kg / 100) / 10)} t`;

/** Detalle de un músculo: cifras de la semana, evolución, secciones y qué ejercicios le han sumado. */
export function MusculoPage() {
  const id = Number(useParams().id);
  const musculos = useMusculos();
  const secciones = useSecciones();
  const biblioteca = useBiblioteca();
  const entrenos = useEntrenos();
  const fichas = useEjerciciosFilas();
  const perfil = usePerfil();
  const personalizados = useObjetivosPersonalizados();
  const [metrica, setMetrica] = useState<Metrica>('series');
  const [rango, setRango] = useState<Rango>('3m');
  const [verSecciones, setVerSecciones] = useState(false);

  const hoy = hoyLocal();
  const datos = useMemo(() => {
    if (!biblioteca || !entrenos) return null;
    const completos = entrenos.filter((e) => e.tipo === 'completo');
    const primera = completos[0]?.fecha;
    const n = rango === 'todo' ? Math.max(2, primera ? Math.ceil((diasEntre(primera, hoy) + 1) / 7) : 2) : BLOQUES[rango];
    const todos = bloquesDe7Dias(hoy, n);
    const semana = todos.at(-1)!;
    const progreso = progresoMedioPorBloque(completos, biblioteca, id, todos);
    const crudos = todos.map((b, i) => {
      if (metrica === 'prog') return progreso[i];
      const v = volumenPorMusculo(completos, biblioteca, b).get(id);
      return metrica === 'series' ? v?.series ?? 0 : metrica === 'reps' ? v?.reps ?? 0 : v?.tonelaje ?? 0;
    });
    // Las semanas de antes de tu primer entreno (o sin datos aún) no se dibujan
    let inicio = todos.findIndex((b) => !!primera && b.hasta >= primera);
    if (inicio < 0) inicio = todos.length - 1;
    if (metrica === 'prog') { const k = crudos.findIndex((v) => v !== null); inicio = k < 0 ? todos.length - 1 : Math.max(inicio, k); }
    const bloques = todos.slice(inicio);
    const valores = crudos.slice(inicio).map((v) => v ?? 0);
    const volumen = volumenPorMusculo(completos, biblioteca, semana).get(id) ?? { series: 0, reps: 0, tonelaje: 0 };
    const progresoActual = progreso.at(-1) ?? null;
    const porSeccion = seriesPorSeccion(completos, biblioteca, semana);
    // Qué le ha sumado cada ejercicio esta semana
    const aportes = new Map<string, { factor: number; series: number }>();
    for (const e of completos) {
      if (e.fecha < semana.desde || e.fecha > semana.hasta) continue;
      for (const h of e.ejercicios) {
        const ej = biblioteca.get(h.ejercicioId);
        const factor = ej ? contribucion(ej).get(id) ?? 0 : 0;
        if (!factor) continue;
        const a = aportes.get(h.ejercicioId) ?? { factor, series: 0 };
        a.series += h.series.filter((s) => !s.esDropset).length * factor;
        aportes.set(h.ejercicioId, a);
      }
    }
    return { bloques, valores, volumen, progresoActual, porSeccion, aportes: [...aportes].sort((a, b) => b[1].series - a[1].series) };
  }, [biblioteca, entrenos, id, metrica, rango, hoy]);

  const musculo = musculos.find((m) => m.id === id);
  if (musculos.length > 0 && !musculo) return <Navigate to="/progreso" replace />;
  if (!musculo || !datos) return <div className="pantalla" aria-busy="true" />;

  const objetivo = objetivoDe(id, perfil.objetivo_series, personalizados);
  const suyas = secciones.filter((s) => s.musculo_id === id).sort((a, b) => a.orden - b.orden);
  const conDatos = datos.valores.filter((v) => v > 0);
  const cambio = metrica === 'prog' ? datos.progresoActual : conDatos.length > 1 ? cambioPorcentual(conDatos.at(-1)!, conDatos[0]) : null;
  const nombreDe = (ejercicioId: string) => fichas.find((f) => f.id === ejercicioId)?.nombre ?? 'Ejercicio';

  return (
    <div className="pantalla">
      <Cabecera izquierda="PROGRESO" volverA="/progreso" derecha={`${(perfil.musculos_ocultos ?? []).includes(id) ? 'OCULTO · ' : ''}OBJETIVO ${objetivo} SERIES`}>
        <Titulo>{musculo.nombre}</Titulo>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8 }}>
          <Dato valor={datos.progresoActual !== null ? `${datos.progresoActual > 0 ? '+' : datos.progresoActual < 0 ? '−' : ''}${formatear(Math.abs(datos.progresoActual))} %` : '—'} etiqueta="PROGRESO" tono="cabecera" tamaño={26} />
          <Dato valor={formatear(datos.volumen.series)} etiqueta="SERIES" tono="cabecera" tamaño={26} />
          <Dato valor={formatear(Math.round(datos.volumen.reps))} etiqueta="REPS" tono="cabecera" tamaño={26} />
          <Dato valor={toneladas(datos.volumen.tonelaje)} etiqueta="TONELAJE" tono="cabecera" tamaño={26} />
        </div>
      </Cabecera>

      <div className="pantalla__contenido">
        <Segmentado etiqueta="Métrica" valor={metrica} alCambiar={setMetrica} opciones={[{ valor: 'series', texto: 'SERIES' }, { valor: 'reps', texto: 'REPS' }, { valor: 'ton', texto: 'TONELAJE' }, { valor: 'prog', texto: 'PROGRESO' }]} />
        <div className="cabecera__fila">
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="c-label">{NOTA[metrica]}</span>
            {metrica === 'prog' ? (
              <Info titulo="Progreso medio">
                <AvisoOrientativo />
                <p style={{ margin: 0 }}>Para cada ejercicio que trabaja este músculo se mira cuánto ha cambiado su <b>1RM estimado</b> desde la primera sesión del periodo, y se hace la media. Los ejercicios en los que el músculo trabaja de forma indirecta pesan menos.</p>
                <p style={{ margin: 0 }}>Como cada ejercicio se compara solo consigo mismo, no importa que unos muevan más kilos que otros. Solo cuentan los ejercicios con al menos dos sesiones en el periodo.</p>
              </Info>
            ) : null}
          </span>
          {cambio !== null ? <span className={`c-label ${cambio > 0 ? 'c-up' : cambio < 0 ? 'c-down' : ''}`}>{cambio > 0 ? '+' : cambio < 0 ? '−' : ''}{formatear(Math.abs(cambio))} %</span> : null}
        </div>
        <Grafica valores={datos.valores} objetivo={metrica === 'series' ? objetivo : undefined} decimales={metrica === 'prog' || metrica === 'series' ? 1 : 0}
          etiquetas={[corta.format(new Date(datos.bloques[0].hasta + 'T12:00')).toUpperCase(), 'HOY']} descripcion={`${musculo.nombre}: evolución semanal`} />
        <Segmentado etiqueta="Periodo" valor={rango} alCambiar={setRango} opciones={[{ valor: '1m', texto: '1 M' }, { valor: '3m', texto: '3 M' }, { valor: '6m', texto: '6 M' }, { valor: '1a', texto: '1 AÑO' }, { valor: 'todo', texto: 'TODO' }]} />
        <span className="c-label">{metrica === 'prog' ? 'CAMBIO ACUMULADO DESDE EL INICIO DEL PERIODO, SEMANA A SEMANA.' : 'CADA PUNTO SON 7 DÍAS; EL ÚLTIMO INCLUYE HOY.'}</span>

        {suyas.length > 0 ? (
          <section>
            <button type="button" className="c-row" aria-expanded={verSecciones} onClick={() => setVerSecciones(!verSecciones)} style={{ width: '100%', border: 0, borderBottom: '1px solid var(--hairline)', background: 'none', padding: 0, font: 'inherit', fontSize: 17, fontWeight: 500 }}>
              Secciones<span className="c-row__meta">{verSecciones ? '−' : '+'}</span>
            </button>
            {verSecciones ? suyas.map((s) => (
              <div key={s.id} className="c-row" style={{ paddingLeft: 12 }}><span>{s.nombre}</span><span className="c-row__meta">{formatear(datos.porSeccion.get(s.id) ?? 0)}</span></div>
            )) : null}
          </section>
        ) : null}

        <section>
          <h2 className="subtitulo" style={{ paddingBottom: 6 }}>Qué le ha sumado</h2>
          {datos.aportes.length === 0 ? <span className="c-empty__text">Nada en los últimos 7 días.</span> : datos.aportes.map(([ejId, a]) => (
            <div key={ejId} className="c-row">
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{nombreDe(ejId)}</span>
              <span style={{ display: 'flex', gap: 12 }}>
                <span className="c-label">{a.factor >= 1 ? 'DIRECTO' : `× ${formatear(a.factor)}`}</span>
                <span className="c-row__meta">{formatear(redondear(a.series, 2))}</span>
              </span>
            </div>
          ))}
          <span className="c-label" style={{ display: 'block', paddingTop: 8 }}>TOTAL {formatear(datos.volumen.series)} SERIES</span>
        </section>
      </div>
    </div>
  );
}
