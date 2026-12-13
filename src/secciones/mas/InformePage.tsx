import { useMemo, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Segmentado, useRecordado } from '../../ui/index.ts';
import {
  bloquesDe7Dias, diasEntre, franjaDe, hoyLocal, lunesDe, objetivoDe, progresoMedioPorBloque, racha, resumirEntreno,
  sesionesDeEjercicio, sumarDias, volumenPorMusculo, CONFIG_MEDIDAS_INICIAL, nombreDeTipo, type Bloque,
} from '../../dominio/index.ts';
import { useBiblioteca, useEntrenos, useEntrenosFilas, useMedidas, useMusculos, useObjetivosPersonalizados, usePerfil, usePesos, useUnidad } from '../../datos/index.ts';

type Periodo = '1m' | '3m' | '6m' | '1a';
const SEMANAS: Record<Periodo, number> = { '1m': 5, '3m': 13, '6m': 26, '1a': 52 };
const TITULO: Record<Periodo, string> = { '1m': 'Último mes', '3m': 'Últimos 3\u00a0meses', '6m': 'Últimos 6\u00a0meses', '1a': 'Último año' };
const EN_NUMEROS: Record<Periodo, string> = { '1m': 'TU ÚLTIMO MES EN NÚMEROS', '3m': 'TUS 3 MESES EN NÚMEROS', '6m': 'TUS 6 MESES EN NÚMEROS', '1a': 'TU AÑO EN NÚMEROS' };
const ANTERIOR: Record<Periodo, string> = { '1m': 'FRENTE AL MES ANTERIOR', '3m': 'FRENTE A LOS 3 MESES ANTERIORES', '6m': 'FRENTE A LOS 6 MESES ANTERIORES', '1a': 'FRENTE AL AÑO ANTERIOR' };
const COCHE_KG = 1500;

const entero = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 0 });
const uno = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const fechaLarga = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
const fechaCorta = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' });
const mesCorto = new Intl.DateTimeFormat('es-ES', { month: 'short' });
const f = (iso: string, fmt: Intl.DateTimeFormat) => fmt.format(new Date(iso + 'T12:00')).replace('.', '').toUpperCase();
const signo = (n: number, fmt = uno) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${fmt.format(Math.abs(n))}`;
const pct = (a: number, b: number) => (b > 0 ? ((a - b) / b) * 100 : null);
const horasMin = (seg: number) => { const h = Math.floor(seg / 3600), m = Math.round((seg % 3600) / 60); return h ? `${h} h ${String(m).padStart(2, '0')}` : `${m} min`; };

/** Informe de progreso para guardar en PDF: resumen tipo «Wrapped», constancia, músculos, ejercicios, sensaciones y peso. */
export function InformePage() {
  const un = useUnidad();
  const [periodo, setPeriodo] = useRecordado<Periodo>('informe.periodo', '3m');
  const biblioteca = useBiblioteca();
  const entrenos = useEntrenos();
  const filas = useEntrenosFilas();
  const musculos = useMusculos();
  const perfil = usePerfil();
  const personalizados = useObjetivosPersonalizados();
  const pesos = usePesos();
  const medidas = useMedidas();
  const hoy = hoyLocal();

  const d = useMemo(() => {
    if (!biblioteca || !entrenos) return null;
    const semanas = SEMANAS[periodo];
    const bloques = bloquesDe7Dias(hoy, semanas);
    const desde = bloques[0].desde;
    const desdeAnterior = sumarDias(desde, -7 * semanas);
    const completos = entrenos.filter((e) => e.tipo === 'completo');
    const enPeriodo = completos.filter((e) => e.fecha >= desde && e.fecha <= hoy);
    const enAnterior = completos.filter((e) => e.fecha >= desdeAnterior && e.fecha < desde);

    const sumar = (lista: typeof completos) => {
      let series = 0, reps = 0, tonelaje = 0, segundos = 0, conDuracion = 0;
      for (const e of lista) {
        const r = resumirEntreno(e, biblioteca);
        series += r.series; reps += r.reps; tonelaje += r.tonelaje;
        if (r.duracion && r.duracion > 0 && r.duracion < 6 * 3600) { segundos += r.duracion; conDuracion++; }
      }
      return { entrenos: lista.length, series, reps, tonelaje, segundos, media: conDuracion ? segundos / conDuracion : 0 };
    };
    const actual = sumar(enPeriodo), previo = sumar(enAnterior);

    // Constancia: semanas (columnas) × días (filas)
    const diasHechos = new Map<string, 'completo' | 'parcial'>();
    for (const fl of filas) if (fl.fecha >= desde && fl.fecha <= hoy && diasHechos.get(fl.fecha) !== 'completo') diasHechos.set(fl.fecha, fl.tipo);
    const primerLunes = lunesDe(desde);
    const columnas = Math.floor(diasEntre(primerLunes, lunesDe(hoy)) / 7) + 1;
    const semanasCal = Array.from({ length: columnas }, (_, i) => sumarDias(primerLunes, i * 7));
    const rachaActual = racha([...new Set<string>(filas.map((x) => x.fecha))], hoy, perfil.objetivo_semanal);

    // Músculos: series por semana de media frente a su objetivo, y progreso medio
    const ocultos = new Set(perfil.musculos_ocultos ?? []);
    const periodoBloque: Bloque = { desde, hasta: hoy };
    const volumen = volumenPorMusculo(completos, biblioteca, periodoBloque);
    const filasMusculo = musculos
      .filter((m) => !ocultos.has(m.id))
      .map((m) => {
        const objetivo = objetivoDe(m.id, perfil.objetivo_series, personalizados);
        const series = (volumen.get(m.id)?.series ?? 0) / semanas;
        const progreso = progresoMedioPorBloque(completos, biblioteca, m.id, bloques).at(-1) ?? null;
        return { m, objetivo, series, progreso };
      })
      .filter((x) => x.objetivo > 0 || x.series > 0);

    // Ejercicios principales: los que más has repetido, con al menos dos sesiones con 1RM en el periodo
    const ids = new Set(enPeriodo.flatMap((e) => e.ejercicios.map((h) => h.ejercicioId)));
    const ejercicios = [...ids]
      .map((id) => {
        const s = sesionesDeEjercicio(completos, biblioteca, id).filter((x) => x.fecha >= desde && x.mejorRm);
        return { id, nombre: biblioteca.get(id)?.nombre ?? 'Ejercicio', rms: s.map((x) => x.mejorRm!) };
      })
      .filter((x) => x.rms.length >= 2)
      .sort((a, b) => b.rms.length - a.rms.length)
      .slice(0, 8);

    // Sensaciones: media semanal de lo que valoras al acabar
    const valorados = filas.filter((x) => x.fecha >= desde && x.fecha <= hoy && x.tipo === 'completo');
    const media = (v: (number | null)[]) => { const n = v.filter((x): x is number => x != null); return n.length ? n.reduce((a, b) => a + b, 0) / n.length : null; };
    const semanal = (campo: 'calidad' | 'dificultad') => bloques.map((b) => media(valorados.filter((x) => x.fecha >= b.desde && x.fecha <= b.hasta).map((x) => x[campo])));
    const previos = filas.filter((x) => x.fecha >= desdeAnterior && x.fecha < desde);
    const sensaciones = {
      calidad: media(valorados.map((x) => x.calidad)), dificultad: media(valorados.map((x) => x.dificultad)),
      calidadAntes: media(previos.map((x) => x.calidad)), dificultadAntes: media(previos.map((x) => x.dificultad)),
      lineaCalidad: semanal('calidad'), lineaDificultad: semanal('dificultad'),
      sueno: media(valorados.map((x) => x.sueno ?? null)), alimentacion: media(valorados.map((x) => x.alimentacion ?? null)),
    };

    // Cuándo entrenas: mañana, tarde o noche, con lo que valoraste en cada franja
    const franjas = (['mañana', 'tarde', 'noche'] as const).map((f) => {
      const de = valorados.filter((x) => franjaDe(x.inicio) === f);
      return { f, n: de.length, calidad: media(de.map((x) => x.calidad)), dificultad: media(de.map((x) => x.dificultad)) };
    }).filter((x) => x.n > 0);

    const pesosPeriodo = pesos.filter((p) => p.fecha >= desde && p.fecha <= hoy).map((p) => ({ fecha: p.fecha, valor: Number(p.valor) }));

    // Medidas: solo las que te has tomado con constancia (al menos 4 veces en el periodo)
    const configMed = perfil.medidas ?? CONFIG_MEDIDAS_INICIAL;
    const filasMedida = [...medidas.entries()]
      .map(([tipo, lista]) => ({ tipo, nombre: nombreDeTipo(tipo, configMed), unidad: lista[0]?.unidad ?? 'cm', puntos: lista.filter((r) => r.fecha >= desde && r.fecha <= hoy).map((r) => ({ fecha: r.fecha, valor: Number(r.valor) })) }))
      .filter((m) => m.puntos.length >= 4);
    const cambioPeso = pesosPeriodo.length > 1 ? pesosPeriodo.at(-1)!.valor - pesosPeriodo[0].valor : null;
    const cintura = filasMedida.find((m) => m.tipo === 'cintura') ?? null;
    const cambioCintura = cintura ? cintura.puntos.at(-1)!.valor - cintura.puntos[0].valor : null;
    let pista: string | null = null;
    if (cambioPeso !== null && cambioCintura !== null) {
      if (cambioPeso >= 0.5 && Math.abs(cambioCintura) < 0.6) pista = 'La cintura apenas cambia mientras el peso sube.';
      else if (cambioPeso <= -0.5 && cambioCintura <= -0.6) pista = 'Bajan a la vez el peso y la cintura.';
      else if (cambioPeso >= 0.5 && cambioCintura >= 1) pista = 'Suben a la vez el peso y la cintura.';
      else if (Math.abs(cambioPeso) < 0.5 && cambioCintura <= -0.6) pista = 'La cintura baja con el peso casi igual.';
    }
    const medidasInf = { filas: filasMedida, cambioPeso, cintura, pista };
    return { semanas, desde, actual, previo, diasHechos, semanasCal, rachaActual, filasMusculo, ejercicios, sensaciones, franjas, pesosPeriodo, medidasInf };
  }, [biblioteca, entrenos, filas, musculos, perfil, personalizados, pesos, medidas, periodo, hoy]);

  return (
    <div className="informe-pantalla">
      <style>{CSS}</style>
      <div className="informe-controles no-imprimir">
        <div className="cabecera__fila">
          <Link to="/mas" className="c-label" style={{ textDecoration: 'none', padding: '12px 0', color: 'var(--ink)' }}>← MÁS</Link>
          <button type="button" className="c-btn c-btn--accent" style={{ minHeight: 40, padding: '0 14px' }} onClick={() => window.print()}>GUARDAR EN PDF</button>
        </div>
        <Segmentado etiqueta="Periodo" valor={periodo} alCambiar={setPeriodo}
          opciones={[{ valor: '1m', texto: '1 MES' }, { valor: '3m', texto: '3 MESES' }, { valor: '6m', texto: '6 MESES' }, { valor: '1a', texto: '1 AÑO' }]} />
        <span className="c-label">AL GUARDAR, ELIGE «GUARDAR EN ARCHIVOS» O COMPÁRTELO DESDE EL BOTÓN DE COMPARTIR.</span>
      </div>

      {!d ? <div className="informe" aria-busy="true" /> : (
        <article className="informe">
          <header className="inf-portada">
            <div className="inf-fila"><span className="inf-mono">//// CARGA · INFORME DE PROGRESO</span></div>
            <h1>{TITULO[periodo]}</h1>
            <div className="inf-fila"><span className="inf-mono">{f(d.desde, fechaCorta)} – {f(hoy, fechaLarga)} · {d.semanas} SEMANAS</span></div>
          </header>

          <section className="inf-wrapped">
            <span className="inf-mono">{EN_NUMEROS[periodo]}</span>
            <div><div className="inf-grande" style={tamGrande(entero.format(un.n(d.actual.tonelaje)))}>{entero.format(un.n(d.actual.tonelaje))}<small>{un.et}</small></div><span className="inf-mono">LEVANTADOS EN TOTAL</span>
              {d.actual.tonelaje >= COCHE_KG ? <div className="inf-equiv">Como levantar {entero.format(Math.round(d.actual.tonelaje / COCHE_KG))} {Math.round(d.actual.tonelaje / COCHE_KG) === 1 ? 'coche mediano' : 'coches medianos'}.</div> : null}</div>
            <div><div className="inf-grande" style={tamGrande(entero.format(d.actual.series))}>{entero.format(d.actual.series)}<small>SERIES</small></div><span className="inf-mono">REALIZADAS · {entero.format(d.actual.reps)} REPETICIONES</span></div>
            <div><div className="inf-grande">{entero.format(Math.round(d.actual.segundos / 3600))}<small>HORAS</small></div><span className="inf-mono">ENTRENANDO · EN {d.actual.entrenos} ENTRENOS</span></div>
          </section>

          <div className="inf-cuerpo">
            <h2>Resumen <small>{ANTERIOR[periodo]}</small></h2>
            <div className="inf-datos">
              <Celda valor={String(d.actual.entrenos)} etiqueta="ENTRENOS" cambio={d.previo.entrenos || d.actual.entrenos ? signo(d.actual.entrenos - d.previo.entrenos, entero) : null} sube={d.actual.entrenos >= d.previo.entrenos} />
              <Celda valor={uno.format(d.actual.entrenos / d.semanas)} etiqueta={`POR SEMANA · OBJ. ${perfil.objetivo_semanal}`} cambio={signo((d.actual.entrenos - d.previo.entrenos) / d.semanas)} sube={d.actual.entrenos >= d.previo.entrenos} />
              <Celda valor={String(d.rachaActual)} etiqueta={d.rachaActual === 1 ? 'SEMANA DE RACHA' : 'SEMANAS DE RACHA'} />
              <Celda valor={d.actual.media ? horasMin(d.actual.media) : '—'} etiqueta="DURACIÓN MEDIA" cambio={d.actual.media && d.previo.media ? `${signo(Math.round((d.actual.media - d.previo.media) / 60), entero)} min` : null} sube={d.actual.media >= d.previo.media} />
              <CeldaPct actual={d.actual.tonelaje} previo={d.previo.tonelaje} etiqueta="TONELAJE" />
              <CeldaPct actual={d.actual.series} previo={d.previo.series} etiqueta="SERIES" />
            </div>

            <h2>Constancia</h2>
            <div className="inf-cal" style={{ gridTemplateColumns: `22px repeat(${d.semanasCal.length}, minmax(0, 1fr))` }}>
              <span />
              {d.semanasCal.map((l, i) => {
                // Mes de cada semana según su jueves; la primera columna solo se rotula si la siguiente es del mismo mes
                const mesDe = (x: string) => sumarDias(x, 3).slice(5, 7);
                const nuevoMes = i === 0 ? d.semanasCal.length < 2 || mesDe(d.semanasCal[1]) === mesDe(l) : mesDe(l) !== mesDe(d.semanasCal[i - 1]);
                return <span key={l} className="inf-cal__mes">{nuevoMes && d.semanasCal.length <= 26 ? f(sumarDias(l, 3), mesCorto) : nuevoMes ? f(sumarDias(l, 3), mesCorto).slice(0, 1) : ''}</span>;
              })}
              {'LMXJVSD'.split('').map((letra, dia) => (
                <Fila key={letra} letra={letra}>
                  {d.semanasCal.map((l) => {
                    const fecha = sumarDias(l, dia);
                    const t = d.diasHechos.get(fecha);
                    const fuera = fecha < d.desde || fecha > hoy;
                    return <span key={fecha} className={`inf-cal__d${fuera ? ' fuera' : t === 'completo' ? ' hecho' : t === 'parcial' ? ' parcial' : ''}`} />;
                  })}
                </Fila>
              ))}
            </div>
            <div className="inf-leyenda inf-mono"><span style={{ ['--c' as string]: '#0b3cb4' }}>COMPLETO</span><span style={{ ['--c' as string]: '#c9d7f4' }}>PARCIAL</span><span style={{ ['--c' as string]: '#eef0f3' }}>DESCANSO</span></div>

            {d.filasMusculo.length ? (
              <>
                <h2>Músculos <small>SERIES A LA SEMANA, DE MEDIA</small></h2>
                <table className="inf-tabla">
                  <thead><tr><th>Músculo</th><th>Frente a su objetivo</th><th className="d">Series</th><th className="d">Progreso</th></tr></thead>
                  <tbody>
                    {d.filasMusculo.map(({ m, objetivo, series, progreso }) => {
                      const max = Math.max(16, objetivo * 1.3);
                      return (
                        <tr key={m.id}>
                          <td>{m.nombre}</td>
                          <td><div className="inf-barra"><i style={{ width: `${Math.min(100, (series / max) * 100)}%` }} />{objetivo > 0 ? <s style={{ left: `${(objetivo / max) * 100}%` }} /> : null}</div></td>
                          <td className="d">{uno.format(series)} / {objetivo}</td>
                          <td className={`d ${progreso != null && progreso < 0 ? 'baja' : 'sube'}`}>{progreso == null ? '—' : `${signo(progreso)} %`}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <p className="inf-nota">La raya negra marca el objetivo semanal. «Progreso» es la media de lo que ha cambiado el 1RM estimado de los ejercicios que trabajan ese músculo; es orientativo.</p>
              </>
            ) : null}

            {d.ejercicios.length ? (
              <>
                <h2>Ejercicios <small>1RM ESTIMADO · ORIENTATIVO</small></h2>
                <table className="inf-tabla">
                  <thead><tr><th>Ejercicio</th><th className="d">Inicio</th><th className="d">Ahora</th><th className="d">Cambio</th><th>Evolución</th></tr></thead>
                  <tbody>
                    {d.ejercicios.map((e) => {
                      const c = pct(e.rms.at(-1)!, e.rms[0]);
                      return (
                        <tr key={e.id}>
                          <td>{e.nombre}</td>
                          <td className="d">{uno.format(e.rms[0])}</td>
                          <td className="d"><b>{uno.format(e.rms.at(-1)!)}</b></td>
                          <td className={`d ${c != null && c < 0 ? 'baja' : 'sube'}`}>{c == null ? '—' : `${signo(c)} %`}</td>
                          <td><Mini valores={e.rms} /></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </>
            ) : null}

            {d.sensaciones.calidad != null || d.sensaciones.dificultad != null ? (
              <>
                <h2>Sensaciones <small>LO QUE VALORAS AL ACABAR · 1 A 10</small></h2>
                <div className="inf-sens">
                  <div>
                    <Celda valor={d.sensaciones.calidad != null ? uno.format(d.sensaciones.calidad) : '—'} etiqueta="CALIDAD MEDIA"
                      cambio={d.sensaciones.calidad != null && d.sensaciones.calidadAntes != null ? signo(d.sensaciones.calidad - d.sensaciones.calidadAntes) : null}
                      sube={(d.sensaciones.calidad ?? 0) >= (d.sensaciones.calidadAntes ?? 0)} borde />
                    <Linea valores={d.sensaciones.lineaCalidad} color="#0b3cb4" desde={d.desde} />
                  </div>
                  <div>
                    <Celda valor={d.sensaciones.dificultad != null ? uno.format(d.sensaciones.dificultad) : '—'} etiqueta="DIFICULTAD MEDIA"
                      cambio={d.sensaciones.dificultad != null && d.sensaciones.dificultadAntes != null ? signo(d.sensaciones.dificultad - d.sensaciones.dificultadAntes) : null}
                      sube={(d.sensaciones.dificultad ?? 0) <= (d.sensaciones.dificultadAntes ?? 0)} borde />
                    <Linea valores={d.sensaciones.lineaDificultad} color="#0a0a0b" desde={d.desde} />
                  </div>
                </div>
                {d.sensaciones.sueno != null || d.sensaciones.alimentacion != null ? (
                  <div className="inf-datos" style={{ marginTop: 14 }}>
                    <Celda valor={d.sensaciones.sueno != null ? uno.format(d.sensaciones.sueno) : '—'} etiqueta="SUEÑO MEDIO" />
                    <Celda valor={d.sensaciones.alimentacion != null ? uno.format(d.sensaciones.alimentacion) : '—'} etiqueta="ALIMENTACIÓN MEDIA" />
                  </div>
                ) : null}
                <p className="inf-nota">Media por semana. Si la dificultad sube mientras el progreso se frena, puede ser momento de una semana más suave.</p>
              </>
            ) : null}

            {d.franjas.length ? (
              <>
                <h2>Cuándo entrenas <small>SEGÚN LA HORA DE INICIO</small></h2>
                <table className="inf-tabla">
                  <thead><tr><th>Franja</th><th className="d">Entrenos</th><th className="d">Calidad</th><th className="d">Dificultad</th></tr></thead>
                  <tbody>
                    {d.franjas.map((x) => (
                      <tr key={x.f}>
                        <td style={{ textTransform: 'capitalize' }}>{x.f}</td>
                        <td className="d">{x.n}</td>
                        <td className="d">{x.calidad != null ? uno.format(x.calidad) : '—'}</td>
                        <td className="d">{x.dificultad != null ? uno.format(x.dificultad) : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="inf-nota">Mañana hasta las 14:00, tarde hasta las 21:00 y noche a partir de entonces.</p>
              </>
            ) : null}

            {d.pesosPeriodo.length ? (
              <>
                <h2>Peso corporal</h2>
                <div className="inf-peso">
                  <div>
                    <Celda valor={`${uno.format(un.n(d.pesosPeriodo.at(-1)!.valor))} ${un.min}`} etiqueta="AHORA"
                      cambio={d.pesosPeriodo.length > 1 ? `${signo(un.n(d.pesosPeriodo.at(-1)!.valor - d.pesosPeriodo[0].valor))} ${un.min}` : null} neutro borde />
                    {d.pesosPeriodo.length > 1 ? <Celda valor={`${uno.format(un.n(d.pesosPeriodo[0].valor))} ${un.min}`} etiqueta={f(d.pesosPeriodo[0].fecha, fechaCorta)} /> : null}
                  </div>
                  {d.pesosPeriodo.length > 1 ? <GraficaPeso puntos={d.pesosPeriodo.map((p) => ({ ...p, valor: un.n(p.valor) }))} /> : null}
                </div>
              </>
            ) : null}

            {d.medidasInf.filas.length ? (
              <>
                <h2>Medidas <small>CON 4 O MÁS MEDICIONES EN EL PERIODO</small></h2>
                <table className="inf-tabla">
                  <thead><tr><th>Medida</th><th className="d">Inicio</th><th className="d">Ahora</th><th className="d">Cambio</th></tr></thead>
                  <tbody>
                    {d.medidasInf.filas.map((m) => {
                      const c = m.puntos.at(-1)!.valor - m.puntos[0].valor;
                      return (
                        <tr key={m.tipo}>
                          <td>{m.nombre}</td>
                          <td className="d">{uno.format(m.puntos[0].valor)}</td>
                          <td className="d"><b>{uno.format(m.puntos.at(-1)!.valor)}</b></td>
                          <td className="d">{signo(c)} {m.unidad}</td>
                        </tr>
                      );
                    })}
                    {d.medidasInf.cambioPeso !== null ? (
                      <tr><td>Peso corporal</td><td className="d">{uno.format(un.n(d.pesosPeriodo[0].valor))}</td><td className="d"><b>{uno.format(un.n(d.pesosPeriodo.at(-1)!.valor))}</b></td><td className="d">{signo(un.n(d.medidasInf.cambioPeso ?? 0))} {un.min}</td></tr>
                    ) : null}
                  </tbody>
                </table>
                {d.medidasInf.cintura && d.pesosPeriodo.length > 1 ? (
                  <>
                    <DobleLinea a={{ nombre: 'Peso', color: '#0b3cb4', puntos: d.pesosPeriodo }} b={{ nombre: 'Cintura', color: '#0a0a0b', puntos: d.medidasInf.cintura.puntos }} />
                    <p className="inf-nota">
                      {[d.medidasInf.cambioPeso !== null ? `Peso ${signo(un.n(d.medidasInf.cambioPeso))} ${un.min}` : null, ...d.medidasInf.filas.map((m) => `${m.nombre.toLowerCase()} ${signo(m.puntos.at(-1)!.valor - m.puntos[0].valor)} ${m.unidad}`)].filter(Boolean).join(' · ')}.
                      {d.medidasInf.pista ? ` ${d.medidasInf.pista}` : ''} Cada línea tiene su propia escala.
                    </p>
                  </>
                ) : null}
              </>
            ) : null}

            <div className="inf-pie inf-mono"><span>GENERADO CON CARGA · {f(hoy, fechaLarga)}</span></div>
          </div>
        </article>
      )}
    </div>
  );
}

function Fila({ letra, children }: { letra: string; children: ReactNode }) {
  return <><span className="inf-cal__dia">{letra}</span>{children}</>;
}

function Celda({ valor, etiqueta, cambio, sube, neutro, borde }: { valor: string; etiqueta: string; cambio?: string | null; sube?: boolean; neutro?: boolean; borde?: boolean }) {
  return (
    <div className="inf-dato" style={borde ? { borderTop: '1px solid #d9dce1' } : undefined}>
      <b>{valor}</b>
      <span className="inf-mono">{etiqueta}</span>
      {cambio ? <em className={neutro ? '' : sube ? 'sube' : 'baja'}>{cambio}</em> : null}
    </div>
  );
}

function CeldaPct({ actual, previo, etiqueta }: { actual: number; previo: number; etiqueta: string }) {
  const c = pct(actual, previo);
  return <Celda valor={c == null ? '—' : `${signo(Math.round(c), entero)} %`} etiqueta={etiqueta} />;
}

function Mini({ valores }: { valores: number[] }) {
  const w = 110, h = 28, min = Math.min(...valores), max = Math.max(...valores), r = max - min || 1;
  const pts = valores.map((v, i) => [(i / Math.max(1, valores.length - 1)) * (w - 6) + 3, h - 4 - ((v - min) / r) * (h - 8)]);
  const dPath = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const [lx, ly] = pts.at(-1)!;
  return (
    <svg className="inf-spark" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
      <path d={dPath} fill="none" stroke="#0b3cb4" strokeWidth={2} vectorEffect="non-scaling-stroke" />
      <circle cx={lx} cy={ly} r={2.6} fill="#0b3cb4" />
    </svg>
  );
}

function Linea({ valores, color, desde }: { valores: (number | null)[]; color: string; desde: string }) {
  const W = 300, H = 80, min = 1, max = 10;
  const x = (i: number) => 4 + (i / Math.max(1, valores.length - 1)) * (W - 8);
  const y = (n: number) => 6 + (1 - (n - min) / (max - min)) * (H - 20);
  let dPath = '', abierto = false;
  valores.forEach((v, i) => { if (v == null) { abierto = false; return; } dPath += `${abierto ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)} `; abierto = true; });
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block', marginTop: 8 }} aria-hidden="true">
      {[4, 7, 10].map((n) => <line key={n} x1={0} x2={W} y1={y(n)} y2={y(n)} stroke="#eceef1" />)}
      <path d={dPath} fill="none" stroke={color} strokeWidth={2.2} />
      {valores.map((v, i) => (v == null ? null : <circle key={i} cx={x(i)} cy={y(v)} r={2} fill={color} />))}
      <text x={0} y={H - 2} fontFamily="JetBrains Mono" fontSize={10} fill="#8d929b">{f(desde, mesCorto)}</text>
      <text x={W} y={H - 2} textAnchor="end" fontFamily="JetBrains Mono" fontSize={10} fill="#8d929b">HOY</text>
    </svg>
  );
}

/** Dos series en la misma gráfica, cada una con su escala (p. ej. peso y cintura). */
function DobleLinea({ a, b }: { a: { nombre: string; color: string; puntos: { fecha: string; valor: number }[] }; b: { nombre: string; color: string; puntos: { fecha: string; valor: number }[] } }) {
  const W = 520, H = 170, L = 8, R = 8, T = 14, B = 26;
  const todas = [...a.puntos, ...b.puntos].map((p) => new Date(p.fecha).getTime());
  const t0 = Math.min(...todas), t1 = Math.max(...todas) || t0 + 1;
  const x = (f: string) => L + ((new Date(f).getTime() - t0) / Math.max(1, t1 - t0)) * (W - L - R);
  const trazo = (s: typeof a) => {
    const v = s.puntos.map((p) => p.valor); let mn = Math.min(...v), mx = Math.max(...v);
    if (mx - mn < 0.5) { mn -= 0.25; mx += 0.25; }
    const y = (n: number) => T + (1 - (n - mn) / (mx - mn)) * (H - T - B);
    return s.puntos.map((p, i) => `${i ? 'L' : 'M'}${x(p.fecha).toFixed(1)},${y(p.valor).toFixed(1)}`).join(' ');
  };
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', marginTop: 10 }} aria-label={`${a.nombre} y ${b.nombre}`}>
      <line x1={L} x2={W - R} y1={H - B} y2={H - B} stroke="#d9dce1" />
      <path d={trazo(a)} fill="none" stroke={a.color} strokeWidth={2.5} />
      <path d={trazo(b)} fill="none" stroke={b.color} strokeWidth={2} strokeDasharray="5 4" />
      <text x={L} y={H - 6} fontFamily="JetBrains Mono" fontSize={11} fill={a.color}>— {a.nombre.toUpperCase()}</text>
      <text x={W - R} y={H - 6} textAnchor="end" fontFamily="JetBrains Mono" fontSize={11} fill={b.color}>- - {b.nombre.toUpperCase()}</text>
    </svg>
  );
}

function GraficaPeso({ puntos }: { puntos: { fecha: string; valor: number }[] }) {
  const W = 520, H = 170, L = 44, R = 10, T = 10, B = 26;
  const vals = puntos.map((p) => p.valor);
  let min = Math.min(...vals), max = Math.max(...vals);
  if (max - min < 1) { min -= 0.5; max += 0.5; }
  const m = (max - min) * 0.1; min -= m; max += m;
  const t0 = new Date(puntos[0].fecha).getTime(), t1 = new Date(puntos.at(-1)!.fecha).getTime() || t0 + 1;
  const x = (fecha: string) => L + ((new Date(fecha).getTime() - t0) / Math.max(1, t1 - t0)) * (W - L - R);
  const y = (v: number) => T + (1 - (v - min) / (max - min)) * (H - T - B);
  const dPath = puntos.map((p, i) => `${i ? 'L' : 'M'}${x(p.fecha).toFixed(1)},${y(p.valor).toFixed(1)}`).join(' ');
  const marcas = [min + m, (min + max) / 2, max - m];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto' }} aria-hidden="true">
      {marcas.map((v) => (
        <g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="#d9dce1" /><text x={0} y={y(v) + 4} fontFamily="JetBrains Mono" fontSize={11} fill="#8d929b">{uno.format(v)}</text></g>
      ))}
      <path d={`${dPath} L${x(puntos.at(-1)!.fecha).toFixed(1)},${H - B} L${x(puntos[0].fecha).toFixed(1)},${H - B} Z`} fill="#c9d7f4" opacity={0.55} />
      <path d={dPath} fill="none" stroke="#0b3cb4" strokeWidth={2.5} />
      {puntos.length <= 40 ? puntos.map((p, i) => <circle key={i} cx={x(p.fecha)} cy={y(p.valor)} r={3} fill="#fff" stroke="#0b3cb4" strokeWidth={2} />) : null}
      <text x={L} y={H - 6} fontFamily="JetBrains Mono" fontSize={11} fill="#8d929b">{f(puntos[0].fecha, fechaCorta)}</text>
      <text x={W - R} y={H - 6} textAnchor="end" fontFamily="JetBrains Mono" fontSize={11} fill="#8d929b">{f(puntos.at(-1)!.fecha, fechaCorta)}</text>
    </svg>
  );
}

const CSS = `
.informe-pantalla { min-height: 100dvh; background: #e6e8ec; padding-bottom: calc(env(safe-area-inset-bottom) + 24px); }
.informe-controles { background: var(--ground); padding: calc(env(safe-area-inset-top) + 8px) 20px 14px; display: flex; flex-direction: column; gap: 10px; }
.informe { background: #fff; color: #0a0a0b; max-width: 820px; margin: 0 auto; font: 15px/1.4 var(--font-display); -webkit-user-select: text; user-select: text; }
.inf-mono { font-family: var(--font-mono); font-size: 11px; letter-spacing: .08em; text-transform: uppercase; }
.inf-fila { display: flex; justify-content: space-between; gap: 12px; align-items: baseline; }
.inf-portada { background: linear-gradient(180deg, #e9eefd 0%, #5183f6 35%, #0b3cb4 70%, #00134b 100%); padding: 26px 22px 22px; color: #0a0a0b; }
.inf-portada h1 { font-family: var(--font-condensed); font-weight: 800; font-stretch: 75%; text-transform: uppercase; font-size: 52px; line-height: .92; margin: 16px 0 8px; color: #eef0f3; }
.inf-wrapped { background: #0a0a0b; color: #eef0f3; padding: 24px 22px 26px; display: flex; flex-direction: column; gap: 20px; }
.inf-wrapped .inf-mono { color: #8d929b; }
.inf-grande { font-family: var(--font-condensed); font-weight: 800; font-stretch: 75%; font-size: 64px; line-height: .9; color: #eef0f3; }
.inf-grande small { font-size: 30px; color: #5183f6; margin-left: 6px; }
.inf-equiv { font-size: 13px; color: #8d929b; margin-top: 4px; }
.inf-cuerpo { padding: 0 22px 28px; }
.informe h2 { font-family: var(--font-condensed); font-weight: 800; font-stretch: 75%; text-transform: uppercase; font-size: 30px; margin: 28px 0 4px; color: #0a0a0b; letter-spacing: .01em; }
.informe h2 small { display: block; font-family: var(--font-mono); font-size: 10.5px; font-weight: 400; letter-spacing: .08em; color: #8d929b; margin-top: 2px; }
.inf-datos { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); border-top: 1px solid #d9dce1; margin-top: 10px; column-gap: 16px; }
.inf-dato { padding: 12px 2px 10px; border-bottom: 1px solid #d9dce1; }
.inf-dato b { display: block; font-size: 28px; font-weight: 500; letter-spacing: -.03em; line-height: 1.05; }
.inf-dato .inf-mono { color: #5c6068; }
.inf-dato em { font-style: normal; font-size: 12px; font-family: var(--font-mono); margin-left: 6px; }
.informe .sube { color: #2f8f5b; } .informe .baja { color: #c4523f; }
.inf-cal { display: grid; gap: 3px; margin-top: 10px; max-width: 560px; }
.inf-cal__mes, .inf-cal__dia { font: 400 9.5px var(--font-mono); color: #8d929b; white-space: nowrap; overflow: visible; }
.inf-cal__dia { display: flex; align-items: center; }
.inf-cal__d { aspect-ratio: 1; background: #eef0f3; }
.inf-cal__d.hecho { background: #0b3cb4; } .inf-cal__d.parcial { background: #c9d7f4; } .inf-cal__d.fuera { background: transparent; }
.inf-leyenda { display: flex; gap: 14px; margin-top: 8px; color: #5c6068; flex-wrap: wrap; }
.inf-leyenda span::before { content: ""; display: inline-block; width: 10px; height: 10px; margin-right: 6px; vertical-align: -1px; background: var(--c); }
.inf-tabla { width: 100%; border-collapse: collapse; margin-top: 8px; }
.inf-tabla th { text-align: left; font: 400 10px var(--font-mono); letter-spacing: .08em; text-transform: uppercase; color: #8d929b; padding: 6px 3px; border-bottom: 1px solid #0a0a0b; }
.inf-tabla td { padding: 8px 3px; border-bottom: 1px solid #d9dce1; vertical-align: middle; font-size: 14px; }
.inf-tabla .d { text-align: right; font-family: var(--font-mono); font-size: 12px; white-space: nowrap; }
@media (max-width: 340px) { .inf-tabla td { font-size: 13px; padding: 8px 2px; } .inf-tabla .d { font-size: 11px; } .inf-tabla th { padding: 6px 2px; } }
.inf-barra { position: relative; height: 8px; background: #eef0f3; min-width: 50px; }
.inf-barra i { position: absolute; left: 0; top: 0; bottom: 0; background: #0b3cb4; }
.inf-barra s { position: absolute; top: -3px; bottom: -3px; width: 2px; background: #0a0a0b; }
.inf-spark { width: 70px; height: 26px; display: block; }
.inf-nota { color: #5c6068; font-size: 12.5px; margin: 6px 0 0; }
.inf-sens { display: grid; grid-template-columns: 1fr; gap: 18px; margin-top: 8px; }
.inf-peso { display: grid; grid-template-columns: 1fr; gap: 14px; margin-top: 8px; }
.inf-pie { margin-top: 28px; padding-top: 10px; border-top: 1px solid #d9dce1; color: #8d929b; }
@media (min-width: 640px) {
  .inf-datos { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .inf-sens { grid-template-columns: 1fr 1fr; }
  .inf-peso { grid-template-columns: 200px minmax(0, 1fr); align-items: center; }
  .inf-spark { width: 110px; }
  .informe { margin: 16px auto; }
}
@media print {
  @page { margin: 10mm; }
  html, body, #raiz { background: #fff !important; }
  .no-imprimir, .pie, .c-tabbar { display: none !important; }
  .informe-pantalla { background: #fff; padding: 0; min-height: 0; }
  .informe { max-width: none; margin: 0; }
  .informe * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .inf-datos { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .inf-sens { grid-template-columns: 1fr 1fr; }
  .inf-peso { grid-template-columns: 200px minmax(0, 1fr); align-items: center; }
  .inf-spark { width: 110px; }
  .informe h2 { break-after: avoid; }
  .inf-tabla tr, .inf-dato, .inf-cal, .inf-sens > div { break-inside: avoid; }
}
`;

/** Cifras enormes (tonelaje de meses): bajan de tamaño para caber en una línea en el móvil más estrecho. */
function tamGrande(texto: string): { fontSize: number } | undefined {
  if (texto.length < 8) return undefined;
  return { fontSize: Math.max(36, Math.min(64, Math.floor(270 / (0.41 * texto.length + 1.3)))) };
}
