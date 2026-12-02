import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Boton, Cabecera, Dato, FilaMusculo, FilaRutina, MapaCuerpo, Vacio } from '../../ui/index.ts';
import {
  bloquesDe7Dias, cargaDeSerie, estadoObjetivo, formatear, formatearDuracion, hoyLocal, objetivoDe, volumenPorMusculo, type EstadoObjetivo,
} from '../../dominio/index.ts';
import { useBiblioteca, useBorrador, useEntrenos, useEntrenosFilas, useMusculos, useObjetivosPersonalizados, usePerfil, useRutinas } from '../../datos/index.ts';
import { crearRutina } from './acciones.ts';
import { iniciarEntreno } from '../entreno/acciones.ts';
import { ElegirRutina } from './ElegirRutina.tsx';

const corta = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' });

/** Semana ISO para la cabecera: «SEM 49 · 2026». */
function semanaISO(d: Date): string {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dia = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - dia);
  const inicio = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  const n = Math.ceil(((t.getTime() - inicio.getTime()) / 86400000 + 1) / 7);
  return `SEM ${n} · ${t.getUTCFullYear()}`;
}

/** Inicio: últimos 7 días, tus rutinas y el mapa de series por músculo. */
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

  const semana = useMemo(() => {
    if (!biblioteca || !entrenos) return null;
    const [bloque] = bloquesDe7Dias(hoyLocal(), 1);
    const completos = entrenos.filter((e) => e.tipo === 'completo');
    const volumen = volumenPorMusculo(completos, biblioteca, bloque);
    let series = 0, reps = 0, tonelaje = 0;
    // Totales reales del bloque (cada serie una vez, sin repartir por músculos)
    for (const e of completos) {
      if (e.fecha < bloque.desde || e.fecha > bloque.hasta) continue;
      for (const h of e.ejercicios) for (const s of h.series) {
        if (!s.esDropset) series++;
        reps += s.reps;
        const ej = biblioteca.get(h.ejercicioId);
        tonelaje += (ej ? cargaDeSerie(ej, s) : s.kg) * s.reps;
      }
    }
    return { volumen, series, reps, tonelaje };
  }, [biblioteca, entrenos]);

  const filasMusculo = musculos.map((m) => {
    const series = semana?.volumen.get(m.id)?.series ?? 0;
    const objetivo = objetivoDe(m.id, perfil.objetivo_series, personalizados);
    return { m, series, objetivo, estado: estadoObjetivo(series, objetivo) };
  });
  const estados = new Map<number, EstadoObjetivo>(filasMusculo.map((f) => [f.m.id, f.estado]));
  // En inicio, tres filas: los más avanzados y los que siguen a cero
  const masAvanzados = [...filasMusculo].filter((f) => f.objetivo > 0)
    .sort((a, b) => b.series / b.objetivo - a.series / a.objetivo).slice(0, 2);
  const destacados = masAvanzados
    .concat(filasMusculo.filter((f) => f.series === 0 && f.objetivo > 0 && !masAvanzados.includes(f)).slice(0, 1));

  const ultimo = filas.filter((f) => f.tipo === 'completo').at(-1);
  const rutinaUltimo = ultimo ? rutinas.find((r) => r.id === ultimo.rutina_id) : undefined;
  const duracionUltimo = ultimo?.inicio && ultimo.fin ? Math.round((Date.parse(ultimo.fin) - Date.parse(ultimo.inicio)) / 1000) : null;

  const nueva = async () => navegar(`/rutina/${await crearRutina()}`);

  return (
    <>
      <Cabecera izquierda="//// CARGA" derecha={semanaISO(new Date())}>
        <span className="c-label">ÚLTIMOS 7 DÍAS</span>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12 }}>
          <Dato valor={String(semana?.series ?? 0)} etiqueta="SERIES" tono="cabecera" />
          <Dato valor={String(semana?.reps ?? 0)} etiqueta="REPS" tono="cabecera" />
          <Dato valor={`${formatear(Math.round((semana?.tonelaje ?? 0) / 100) / 10)} t`} etiqueta="TONELAJE" tono="cabecera" />
        </div>
      </Cabecera>

      <div className="pantalla__contenido">
        {/* Empezar: bloque cuadrado azul a la izquierda y, al lado, lo que hiciste por última vez */}
        <div style={{ display: 'grid', gridTemplateColumns: '132px minmax(0, 1fr)', gap: 14, alignItems: 'stretch' }}>
          <button type="button" className="c-btn c-btn--accent" onClick={() => (borrador ? navegar('/entreno') : setEligiendo(true))}
            aria-label={borrador ? 'Seguir entrenamiento' : 'Empezar entrenamiento'}
            style={{ aspectRatio: '1', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', alignItems: 'flex-start', padding: 12, textAlign: 'left', whiteSpace: 'normal' }}>
            <span style={{ alignSelf: 'flex-end', font: '500 20px var(--font-display)', color: 'var(--ground)', lineHeight: 1 }}>{borrador ? '●' : '→'}</span>
            <span style={{ font: '800 22px/0.92 var(--font-condensed)', fontStretch: '75%', textTransform: 'uppercase', color: 'var(--ground)' }}>
              {borrador ? <>Seguir<br />entrena&shy;miento</> : <>Empezar<br />entrena&shy;miento</>}
            </span>
          </button>
          <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', borderTop: '1px solid var(--hairline)', borderBottom: '1px solid var(--hairline)', padding: '10px 0' }}>
            <span className="c-label">{borrador ? 'EN CURSO' : 'ÚLTIMO ENTRENO'}</span>
            <span style={{ font: '800 26px/1 var(--font-condensed)', fontStretch: '75%', textTransform: 'uppercase', color: 'var(--ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {borrador ? `${borrador.codigo ? borrador.codigo + ' · ' : ''}${borrador.nombre}` : ultimo ? `${rutinaUltimo?.codigo ? rutinaUltimo.codigo + ' · ' : ''}${ultimo.nombre}` : 'Ninguno aún'}
            </span>
            <span className="c-label">
              {borrador ? 'TOCA PARA VOLVER' : ultimo ? `${corta.format(new Date(ultimo.fecha + 'T12:00')).toUpperCase()}${duracionUltimo !== null ? ` · ${formatearDuracion(duracionUltimo)}` : ''}` : 'ELIGE UNA RUTINA PARA EMPEZAR'}
            </span>
          </div>
        </div>

        <section>
          <div className="cabecera__fila" style={{ paddingBottom: 4 }}>
            <span className="c-label">TUS RUTINAS</span>
            <span className="c-label">{String(rutinas.length).padStart(2, '0')}</span>
          </div>
          {rutinas.length === 0 ? (
            <Vacio seccion="RUTINAS" titulo="Aún no tienes rutinas" texto="Crea una con sus ejercicios; las series y pesos se recuerdan solos de una vez a otra." accion={<Boton variante="principal" onClick={() => void nueva()}>Crear rutina</Boton>} />
          ) : (
            rutinas.map((r) => <FilaRutina key={r.id} codigo={r.codigo} nombre={r.nombre} a={`/rutina/${r.id}`} />)
          )}
          <div className="cabecera__fila" style={{ paddingTop: 10 }}>
            <span />
            <div style={{ display: 'flex', gap: 8 }}>
              {rutinas.length > 0 ? <Boton variante="contorno" style={{ minHeight: 36, padding: '0 12px', fontSize: 13 }} onClick={() => void nueva()}>+ NUEVA</Boton> : null}
            </div>
          </div>
        </section>

        <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="cabecera__fila">
            <h2 className="subtitulo">Series por músculo</h2>
            <span className="c-label">ESTA SEMANA</span>
          </div>
          <MapaCuerpo estados={estados} />
          {destacados.map((f) => <FilaMusculo key={f.m.id} nombre={f.m.nombre} series={f.series} objetivo={f.objetivo} a={`/progreso/musculo/${f.m.id}`} />)}
          <Link to="/progreso" className="c-label" style={{ padding: '12px 0', textDecoration: 'none' }}>VER TODOS LOS MÚSCULOS →</Link>
        </section>
      </div>

      <ElegirRutina abierta={eligiendo} rutinas={rutinas} alCerrar={() => setEligiendo(false)} alCrear={() => { setEligiendo(false); void nueva(); }}
        alElegir={async (rutinaId) => { if (entrenos) await iniciarEntreno(rutinaId, entrenos); setEligiendo(false); navegar('/entreno'); }} />
    </>
  );
}
