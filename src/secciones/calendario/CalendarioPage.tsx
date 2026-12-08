import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { Boton, Cabecera, Dato, TextoAjustado, useRecordado, vibrar } from '../../ui/index.ts';
import { formatearDuracion, hoyLocal, resumirEntreno, textoHorario } from '../../dominio/index.ts';
import { PREDEFINIDAS, useBiblioteca, useEntrenos, useEntrenosFilas, usePerfil, usePlanes, useRutinas, type EntrenoFila, type Plan } from '../../datos/index.ts';
import { marcarParcial, planificar, quitarParcial } from './acciones.ts';

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const largo = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'short' });
const p2 = (n: number) => String(n).padStart(2, '0');
const clave = (a: number, m: number, d: number) => `${a}-${p2(m + 1)}-${p2(d)}`;

/** Calendario: mes con lo que entrenaste, detalle del día elegido y constancia del año. */
export function CalendarioPage() {
  const hoy = hoyLocal();
  const [año, setAño] = useRecordado('calendario.año', Number(hoy.slice(0, 4)));
  const [mes, setMes] = useRecordado('calendario.mes', Number(hoy.slice(5, 7)) - 1);
  const [elegido, setElegido] = useRecordado('calendario.elegido', hoy);
  const [anualAbierto, setAnualAbierto] = useState(false);
  const filas = useEntrenosFilas();
  const rutinas = useRutinas();
  const entrenos = useEntrenos();
  const biblioteca = useBiblioteca();
  const planes = usePlanes();
  const perfil = usePerfil();
  const predefinidas = perfil.mostrar_predefinidas === false ? [] : PREDEFINIDAS;
  const nombrePlan = (p: Plan) => (p.rutina_id ? rutinas.find((r) => r.id === p.rutina_id)?.nombre : PREDEFINIDAS.find((x) => x.id === p.predefinida)?.nombre) ?? 'Entrenamiento';

  /** Por día, el entreno (si hay varios, el completo manda). */
  const porDia = useMemo(() => {
    const m = new Map<string, EntrenoFila>();
    for (const f of filas) {
      const previo = m.get(f.fecha);
      if (!previo || (previo.tipo === 'parcial' && f.tipo === 'completo')) m.set(f.fecha, f);
    }
    return m;
  }, [filas]);

  const primero = new Date(año, mes, 1);
  const hueco = (primero.getDay() + 6) % 7;
  const dias = new Date(año, mes + 1, 0).getDate();
  const delMes = Array.from({ length: dias }, (_, i) => clave(año, mes, i + 1));
  const completosMes = delMes.filter((k) => porDia.get(k)?.tipo === 'completo').length;

  const cambiarMes = (paso: number) => {
    const d = new Date(año, mes + paso, 1);
    setAño(d.getFullYear()); setMes(d.getMonth());
  };

  const sel = porDia.get(elegido);
  const resumenSel = useMemo(() => {
    if (!sel || sel.tipo !== 'completo' || !entrenos || !biblioteca) return null;
    const e = entrenos.find((x) => x.id === sel.id);
    return e ? resumirEntreno(e, biblioteca) : null;
  }, [sel, entrenos, biblioteca]);

  const delAño = filas.filter((f) => f.fecha.startsWith(String(año)) && f.tipo === 'completo').length;

  return (
    <>
      <Cabecera izquierda="//// CALENDARIO" derecha={`${completosMes} ENTRENAMIENTOS`}>
        <div className="cabecera__fila">
          <h1 className="titulo" style={{ flex: 1, minWidth: 0 }}><TextoAjustado maximo={52} minimo={28}>{MESES[mes]}</TextoAjustado></h1>
          <div style={{ display: 'flex', gap: 4 }}>
            <Boton variante="contorno" aria-label="Mes anterior" style={{ width: 44, padding: 0, borderColor: 'var(--ground)', color: 'var(--ground)' }} onClick={() => cambiarMes(-1)}>←</Boton>
            <Boton variante="contorno" aria-label="Mes siguiente" style={{ width: 44, padding: 0, borderColor: 'var(--ground)', color: 'var(--ground)' }} onClick={() => cambiarMes(1)}>→</Boton>
          </div>
        </div>
      </Cabecera>

      <div className="pantalla__contenido">
        <div className="c-cal" role="grid" aria-label={`${MESES[mes]} ${año}`}>
          {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((d) => <span key={d} className="c-cal__head">{d}</span>)}
          {Array.from({ length: hueco }, (_, i) => <span key={`h${i}`} className="c-day c-day--blank" />)}
          {delMes.map((k, i) => {
            const f = porDia.get(k);
            const clases = ['c-day', f?.tipo === 'completo' ? 'c-day--done' : f ? 'c-day--partial' : '', k === hoy ? 'c-day--today' : '', k === elegido ? 'c-day--sel' : ''].join(' ');
            return (
              <button key={k} type="button" className={clases} onClick={() => setElegido(k)} aria-pressed={k === elegido} aria-label={`${i + 1}${f ? `, ${f.nombre}` : planes.get(k) && k >= hoy ? `, planificado ${nombrePlan(planes.get(k)!)}` : ''}`}>
                <span>{i + 1}</span>
                {!f && k >= hoy && planes.get(k) ? <i className="c-day__plan" aria-hidden="true" /> : null}
              </button>
            );
          })}
        </div>

        <section style={{ borderTop: '1px solid var(--hairline)', paddingTop: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <span className="c-label">{largo.format(new Date(elegido + 'T12:00')).toUpperCase()}{sel?.tipo === 'parcial' ? ' · MARCADO A MANO' : sel && textoHorario(sel.inicio, sel.fin) ? ` · ${textoHorario(sel.inicio, sel.fin)}` : ''}</span>
          {sel && sel.tipo === 'completo' ? (
            <>
              <h2 className="subtitulo">{sel.nombre}</h2>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12 }}>
                <Dato valor={resumenSel?.duracion != null ? formatearDuracion(resumenSel.duracion) : '—'} etiqueta="DURACIÓN" tamaño={26} />
                <Dato valor={String(resumenSel?.series ?? 0)} etiqueta="SERIES" tamaño={26} />
                <Dato valor={`${sel.calidad ?? '—'} · ${sel.dificultad ?? '—'}`} etiqueta="CALIDAD · DIF." tamaño={26} />
              </div>
              <Link to={`/calendario/${sel.id}`} className="c-row">Ver entrenamiento<span className="c-row__meta">→</span></Link>
            </>
          ) : sel ? (
            <>
              <h2 className="subtitulo">{sel.nombre}</h2>
              <span className="c-empty__text">Marcado a mano: cuenta para la constancia y la racha, no en series, volumen ni 1RM.</span>
              <Boton variante="contorno" onClick={() => void quitarParcial(sel.id)}>QUITAR MARCA</Boton>
            </>
          ) : elegido >= hoy ? (
            <>
              {planes.get(elegido) ? (
                <>
                  <h2 className="subtitulo">{nombrePlan(planes.get(elegido)!)}</h2>
                  <span className="c-empty__text">{elegido === hoy ? 'Planificado para hoy: ya sale elegido al empezar.' : 'Planificado: ese día saldrá elegido al empezar.'}</span>
                </>
              ) : <h2 className="subtitulo">{elegido === hoy ? 'Sin entrenamiento apuntado' : 'Día por llegar'}</h2>}
              <span className="c-label">{planes.get(elegido) ? 'CAMBIAR PLAN' : 'PLANIFICAR'}</span>
              <div>
                {rutinas.map((r) => {
                  const marcado = planes.get(elegido)?.rutina_id === r.id;
                  return <button key={r.id} type="button" className="c-action" onClick={() => { vibrar(); void planificar(elegido, { rutina_id: r.id }); }}>{r.nombre}<span className="c-label" style={marcado ? { color: 'var(--accent-light)' } : undefined}>{marcado ? 'PLANIFICADO ✓' : 'ELEGIR'}</span></button>;
                })}
                {predefinidas.map((p) => {
                  const marcado = planes.get(elegido)?.predefinida === p.id;
                  return <button key={p.id} type="button" className="c-action" style={{ color: 'var(--text)' }} onClick={() => { vibrar(); void planificar(elegido, { predefinida: p.id }); }}>{p.nombre}<span className="c-label" style={marcado ? { color: 'var(--accent-light)' } : undefined}>{marcado ? 'PLANIFICADO ✓' : 'PREDEFINIDA'}</span></button>;
                })}
              </div>
              {planes.get(elegido) ? <Boton variante="contorno" onClick={() => void planificar(elegido, null)}>QUITAR PLAN</Boton> : null}
              {elegido === hoy ? (
                <>
                  <span className="c-label" style={{ marginTop: 8 }}>O MARCAR COMO ENTRENAMIENTO DE:</span>
                  <div>
                    {rutinas.map((r) => (
                      <button key={r.id} type="button" className="c-action" onClick={() => void marcarParcial(elegido, r)}>{r.nombre}<span className="c-label">MARCAR</span></button>
                    ))}
                    <button type="button" className="c-action" onClick={() => void marcarParcial(elegido, null)}>Entrenamiento libre<span className="c-label">MARCAR</span></button>
                  </div>
                </>
              ) : null}
            </>
          ) : (
            <>
              <h2 className="subtitulo">Sin entrenamiento apuntado</h2>
              <span className="c-label">MARCAR COMO ENTRENAMIENTO DE:</span>
              <div>
                {rutinas.map((r) => (
                  <button key={r.id} type="button" className="c-action" onClick={() => void marcarParcial(elegido, r)}>{r.nombre}<span className="c-label">MARCAR</span></button>
                ))}
                <button type="button" className="c-action" onClick={() => void marcarParcial(elegido, null)}>Entrenamiento libre<span className="c-label">MARCAR</span></button>
              </div>
            </>
          )}
        </section>

        <section style={{ borderTop: '1px solid var(--hairline)', paddingTop: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button type="button" onClick={() => setAnualAbierto(!anualAbierto)} aria-expanded={anualAbierto} className="cabecera__fila" style={{ background: 'none', border: 0, padding: 0, color: 'inherit', cursor: 'pointer' }}>
            <h2 className="subtitulo">Constancia {año}</h2>
            <span className="c-label">{delAño} ENTRENAMIENTOS {anualAbierto ? '−' : '+'}</span>
          </button>
          {anualAbierto ? <AñoPorMeses año={año} porDia={porDia} /> : <TiraAnual año={año} porDia={porDia} hoy={hoy} />}
          <div style={{ display: 'flex', gap: 16 }}>
            <span className="c-label"><i style={{ display: 'inline-block', width: 8, height: 8, background: 'var(--accent-light)', marginRight: 6 }} />ENTRENAMIENTO</span>
            <span className="c-label"><i style={{ display: 'inline-block', width: 8, height: 8, background: 'var(--accent)', marginRight: 6 }} />MARCADO</span>
            <span className="c-label"><i style={{ display: 'inline-block', width: 8, height: 8, background: 'var(--idle)', marginRight: 6 }} />DESCANSO</span>
          </div>
        </section>
      </div>
    </>
  );
}

type PorDia = Map<string, EntrenoFila>;
const claseDia = (f?: EntrenoFila) => (!f ? '' : f.tipo === 'completo' ? 'h-done' : 'h-part');

/** Tira compacta: una columna por semana y una fila por día (de lunes a domingo). */
function TiraAnual({ año, porDia, hoy }: { año: number; porDia: PorDia; hoy: string }) {
  const inicio = new Date(año, 0, 1);
  const hueco = (inicio.getDay() + 6) % 7;
  const total = Math.round((new Date(año + 1, 0, 1).getTime() - inicio.getTime()) / 86400000);
  const celdas: { k: string | null }[] = Array.from({ length: hueco }, () => ({ k: null }));
  for (let i = 0; i < total; i++) {
    const d = new Date(año, 0, 1 + i);
    celdas.push({ k: clave(d.getFullYear(), d.getMonth(), d.getDate()) });
  }
  return (
    <div className="c-heat" style={{ overflowX: 'auto' }} aria-label={`Días entrenados en ${año}`}>
      {celdas.map((c, i) => <i key={i} className={!c.k ? 'h-none' : c.k > hoy ? 'h-none' : claseDia(porDia.get(c.k))} />)}
    </div>
  );
}

/** Vista ampliada: doce meses en cuadrícula, cada uno con su número de entrenos. */
function AñoPorMeses({ año, porDia }: { año: number; porDia: PorDia }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 14 }}>
      {MESES.map((nombre, m) => {
        const dias = new Date(año, m + 1, 0).getDate();
        const hueco = (new Date(año, m, 1).getDay() + 6) % 7;
        const ks = Array.from({ length: dias }, (_, i) => clave(año, m, i + 1));
        const n = ks.filter((k) => porDia.get(k)?.tipo === 'completo').length;
        return (
          <div key={m} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span className="c-label">{nombre.slice(0, 3).toUpperCase()} {n}</span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 2 }}>
              {Array.from({ length: hueco }, (_, i) => <i key={`h${i}`} />)}
              {ks.map((k) => {
                const f = porDia.get(k);
                return <i key={k} style={{ aspectRatio: '1', background: !f ? 'var(--idle)' : f.tipo === 'completo' ? 'var(--accent-light)' : 'var(--accent)' }} />;
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
