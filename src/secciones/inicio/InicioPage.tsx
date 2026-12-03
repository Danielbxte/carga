import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { Boton, Cabecera, FilaMusculo, FilaRutina, MapaCuerpo, TextoAjustado, Vacio, intensidadDeEstados } from '../../ui/index.ts';
import {
  bloquesDe7Dias, estadoObjetivo, formatearDuracion, hoyLocal, lunesDe, objetivoDe, racha, sumarDias,
  volumenPorMusculo, type EstadoObjetivo,
} from '../../dominio/index.ts';
import { PREDEFINIDAS, useBiblioteca, useBorrador, useEntrenos, useEntrenosFilas, useMusculos, useObjetivosPersonalizados, usePerfil, useRutinas, type Predefinida } from '../../datos/index.ts';
import { crearRutina } from './acciones.ts';
import { copiarPredefinida, iniciarEntreno, iniciarPredefinida } from '../entreno/acciones.ts';
import { VistaPredefinida } from './VistaPredefinida.tsx';
import { ElegirRutina } from './ElegirRutina.tsx';
import { GRUPOS } from '../mas/acciones.ts';

const corta = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' });
const numero = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1 });

/** Semana ISO para la cabecera: «SEM 49 · 2026». */
function semanaISO(d: Date): string {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dia = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - dia);
  const inicio = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  const n = Math.ceil(((t.getTime() - inicio.getTime()) / 86400000 + 1) / 7);
  return `SEM ${n} · ${t.getUTCFullYear()}`;
}

/** Inicio: empezar, semana en curso con la racha, tus rutinas y el mapa de series por músculo. */
export function InicioPage() {
  const navegar = useNavigate();
  const rutinas = useRutinas();
  const biblioteca = useBiblioteca();
  const entrenos = useEntrenos();
  const filas = useEntrenosFilas();
  const musculos = useMusculos();
  const perfil = usePerfil();
  const personalizados = useObjetivosPersonalizados();
  const borrador = useBorrador();
  const [eligiendo, setEligiendo] = useState(false);
  const [tocado, setTocado] = useState<number | null>(null);
  const [verGrupos, setVerGrupos] = useState(false);
  const [grupoAbierto, setGrupoAbierto] = useState<string | null>(null);
  const [verPredefinidas, setVerPredefinidas] = useState(false);
  const [predefinida, setPredefinida] = useState<Predefinida | null>(null);
  const hoy = hoyLocal();

  const volumen = useMemo(() => {
    if (!biblioteca || !entrenos) return new Map<number, { series: number }>();
    const [bloque] = bloquesDe7Dias(hoy, 1);
    return volumenPorMusculo(entrenos.filter((e) => e.tipo === 'completo'), biblioteca, bloque);
  }, [biblioteca, entrenos, hoy]);

  const filasMusculo = musculos.map((m) => {
    const series = volumen.get(m.id)?.series ?? 0;
    const objetivo = objetivoDe(m.id, perfil.objetivo_series, personalizados);
    return { m, series, objetivo, estado: estadoObjetivo(series, objetivo) };
  });
  const ocultos = new Set(perfil.musculos_ocultos ?? []);
  const visibles = filasMusculo.filter((f) => !ocultos.has(f.m.id));
  const estados = new Map<number, EstadoObjetivo>(visibles.map((f) => [f.m.id, f.estado]));
  const grupos = GRUPOS.map((g) => {
    const deGrupo = visibles.filter((f) => f.m.grupo === g);
    return { g, filas: deGrupo, series: deGrupo.reduce((a, f) => a + f.series, 0), objetivo: deGrupo.reduce((a, f) => a + f.objetivo, 0) };
  }).filter((x) => x.filas.length);
  const filaTocada = visibles.find((f) => f.m.id === tocado);

  // Semana en curso y racha
  const lunes = lunesDe(hoy);
  const diasSemana = Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i));
  const tipoDia = new Map<string, 'completo' | 'parcial'>();
  for (const f of filas) if (tipoDia.get(f.fecha) !== 'completo') tipoDia.set(f.fecha, f.tipo);
  const hechosSemana = diasSemana.filter((d) => tipoDia.has(d)).length;
  const objetivoSemanal = perfil.objetivo_semanal;
  const semanas = racha([...tipoDia.keys()], hoy, objetivoSemanal);

  const ultimo = filas.filter((f) => f.tipo === 'completo').at(-1);
  const duracionUltimo = ultimo?.inicio && ultimo.fin ? Math.round((Date.parse(ultimo.fin) - Date.parse(ultimo.inicio)) / 1000) : null;

  const nueva = async () => navegar(`/rutina/${await crearRutina()}`);
  const predefinidas = perfil.mostrar_predefinidas === false ? [] : PREDEFINIDAS;
  const empezarPredefinida = async (p: Predefinida) => { if (entrenos && !borrador) await iniciarPredefinida(p, entrenos); navegar('/entreno'); };

  return (
    <>
      <Cabecera izquierda="//// CARGA" derecha={semanaISO(new Date())} />

      <div className="pantalla__contenido" onClick={() => setTocado(null)}>
        {/* Empezar: bloque horizontal azul con el último entrenamiento dentro */}
        <button type="button" className="c-btn c-btn--accent" onClick={() => (borrador ? navegar('/entreno') : setEligiendo(true))}
          style={{ display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 14, padding: '14px 16px', minHeight: 116, textAlign: 'left' }}>
          <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <span className="c-label" style={{ color: 'var(--ground)', opacity: 0.75 }}>
              {borrador ? `EN CURSO · ${borrador.nombre.toUpperCase()}` : ultimo
                ? `ÚLTIMO · ${ultimo.nombre.toUpperCase()} · ${corta.format(new Date(ultimo.fecha + 'T12:00')).toUpperCase()}${duracionUltimo !== null ? ` · ${formatearDuracion(duracionUltimo)}` : ''}`
                : 'AÚN NO HAS ENTRENADO'}
            </span>
          </span>
          <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12 }}>
            <TextoAjustado maximo={34} style={{ fontFamily: 'var(--font-condensed)', fontWeight: 800, lineHeight: 0.9, fontStretch: '75%', textTransform: 'uppercase', color: 'var(--ground)' }}>
              {borrador ? 'Seguir entrenamiento' : 'Empezar entrenamiento'}
            </TextoAjustado>
            <span style={{ font: '500 28px/1 var(--font-display)', color: 'var(--ground)', flex: 'none' }}>→</span>
          </span>
        </button>

        {/* Semana en curso */}
        <button type="button" onClick={() => navegar('/calendario')}
          style={{ display: 'flex', flexDirection: 'column', gap: 8, background: 'none', border: 0, padding: 0, textAlign: 'left', cursor: 'pointer', color: 'inherit' }}>
          <span className="cabecera__fila">
            <span className="c-label" style={{ color: semanas ? 'var(--accent-light)' : undefined }}>
              {semanas ? `RACHA · ${semanas} ${semanas === 1 ? 'SEMANA' : 'SEMANAS'}` : 'EMPIEZA TU RACHA ESTA SEMANA'}
            </span>
            <span className="c-label">{hechosSemana} / {objetivoSemanal} ENTRENAMIENTOS{hechosSemana >= objetivoSemanal ? ' ✓' : ''}</span>
          </span>
          <span style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 4 }}>
            {diasSemana.map((d, i) => {
              const t = tipoDia.get(d);
              return (
                <span key={d} style={{
                  height: 34, display: 'flex', alignItems: 'center', justifyContent: 'center',
                  background: t === 'completo' ? 'var(--accent)' : t === 'parcial' ? 'var(--accent-deep)' : 'var(--idle)',
                  outline: d === hoy ? '1px solid var(--ink)' : 'none', outlineOffset: -1,
                  color: t ? 'var(--ground)' : 'var(--muted)', font: '400 11px var(--font-mono)', letterSpacing: '0.08em',
                }}>{'LMXJVSD'[i]}</span>
              );
            })}
          </span>
        </button>

        <section>
          <div className="cabecera__fila" style={{ paddingBottom: 4 }}>
            <span className="c-label">TUS RUTINAS</span>
            {rutinas.length > 0 ? <Boton variante="contorno" style={{ minHeight: 36, padding: '0 12px', fontSize: 13 }} onClick={() => void nueva()}>+ NUEVA</Boton> : null}
          </div>
          {rutinas.length === 0 ? (
            <Vacio seccion="RUTINAS" titulo="Aún no tienes rutinas" texto="Crea una con sus ejercicios; las series y pesos se recuerdan solos de una vez a otra." accion={<Boton variante="principal" onClick={() => void nueva()}>Crear rutina</Boton>} />
          ) : (
            rutinas.map((r) => <FilaRutina key={r.id} nombre={r.nombre} a={`/rutina/${r.id}`} />)
          )}
          {predefinidas.length ? (
            <>
              <button type="button" aria-expanded={verPredefinidas} onClick={() => setVerPredefinidas(!verPredefinidas)} className="c-row"
                style={{ width: '100%', background: 'none', border: 0, borderBottom: '1px solid var(--hairline)', padding: 0, cursor: 'pointer', color: 'var(--ink)', marginTop: 8 }}>
                <span className="c-label" style={{ color: 'var(--ink)' }}>PREDEFINIDAS ({predefinidas.length})</span><span className="c-row__meta">{verPredefinidas ? '−' : '+'}</span>
              </button>
              {verPredefinidas ? predefinidas.map((p) => (
                <button key={p.id} type="button" className="c-routine" onClick={() => setPredefinida(p)}
                  style={{ width: '100%', background: 'none', border: 0, borderBottom: '1px solid var(--hairline)', cursor: 'pointer', textAlign: 'left' }}>
                  <span className="c-routine__name" style={{ color: 'var(--muted)' }}>{p.nombre}</span>
                  <span className="c-label">{p.ejercicios.length} EJ. →</span>
                </button>
              )) : null}
            </>
          ) : null}
        </section>

        <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="cabecera__fila">
            <h2 className="subtitulo">Series por músculo</h2>
            <span className="c-label">ÚLTIMOS 7 DÍAS</span>
          </div>
          <MapaCuerpo intensidad={intensidadDeEstados(estados)} seleccionado={tocado} alTocar={(m) => { if (!ocultos.has(m)) setTocado(m === tocado ? null : m); }} />
          {filaTocada ? (
            <div onClick={(e) => e.stopPropagation()} style={{ animation: 'c-sheet-in var(--dur-enter) var(--ease-ios) both' }}>
              <FilaMusculo nombre={filaTocada.m.nombre} series={filaTocada.series} objetivo={filaTocada.objetivo} a={`/progreso/musculo/${filaTocada.m.id}`} />
            </div>
          ) : null}

          <button type="button" aria-expanded={verGrupos} onClick={() => setVerGrupos(!verGrupos)} className="c-row"
            style={{ width: '100%', background: 'none', border: 0, borderTop: '1px solid var(--hairline)', borderBottom: '1px solid var(--hairline)', padding: 0, cursor: 'pointer', color: 'var(--ink)' }}>
            <span className="c-label" style={{ color: 'var(--ink)' }}>VER SERIES POR GRUPO MUSCULAR</span><span className="c-row__meta">{verGrupos ? '−' : '+'}</span>
          </button>
          {verGrupos ? (
            <div>
              {grupos.map(({ g, filas: deGrupo, series, objetivo }) => (
                <div key={g}>
                  <button type="button" aria-expanded={grupoAbierto === g} onClick={() => setGrupoAbierto(grupoAbierto === g ? null : g)} className="c-row"
                    style={{ width: '100%', background: 'none', border: 0, borderBottom: '1px solid var(--hairline)', padding: 0, cursor: 'pointer', color: 'var(--ink)', font: '500 18px var(--font-display)' }}>
                    <span>{g}</span>
                    <span className="c-row__meta" style={{ color: objetivo && series >= objetivo ? 'var(--accent-light)' : undefined }}>
                      {numero.format(series)} / {numero.format(objetivo)} {grupoAbierto === g ? '−' : '+'}
                    </span>
                  </button>
                  {grupoAbierto === g ? deGrupo.map((f) => (
                    <div key={f.m.id} style={{ paddingLeft: 12 }}>
                      <FilaMusculo nombre={f.m.nombre} series={f.series} objetivo={f.objetivo} a={`/progreso/musculo/${f.m.id}`} />
                    </div>
                  )) : null}
                </div>
              ))}
            </div>
          ) : null}
        </section>
      </div>

      <VistaPredefinida rutina={predefinida} alCerrar={() => setPredefinida(null)}
        alEmpezar={() => { const p = predefinida; setPredefinida(null); if (p) void empezarPredefinida(p); }}
        alCopiar={async () => { const p = predefinida; setPredefinida(null); if (p) navegar(`/rutina/${await copiarPredefinida(p)}`); }} />
      <ElegirRutina abierta={eligiendo} rutinas={rutinas} predefinidas={predefinidas}
        alElegirPredefinida={(p) => { setEligiendo(false); void empezarPredefinida(p); }} alCerrar={() => setEligiendo(false)} alCrear={() => { setEligiendo(false); void nueva(); }}
        alElegir={async (rutinaId) => { if (entrenos) await iniciarEntreno(rutinaId, entrenos); setEligiendo(false); navegar('/entreno'); }} />
    </>
  );
}
