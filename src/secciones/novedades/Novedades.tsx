import type { ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { Cabecera, Titulo } from '../../ui/index.ts';
import { VERSIONES, marcarNovedadesVistas, type Icono, type Miniatura, type Novedad, type Version } from './versiones.ts';

const ICONOS: Record<Icono, ReactNode> = {
  cardio: <path d="M3 12h4l2-5 4 10 2-5h6" />,
  compartir: <path d="M12 15V3M7 8l5-5 5 5M5 13v8h14v-8" />,
  enlace: <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />,
  campana: <path d="M6 17V11a6 6 0 0 1 12 0v6l2 2H4l2-2M10 21h4" />,
  balanza: <path d="M4 7h16M7 7l-3 8h6zM17 7l-3 8h6zM12 4v16M8 20h8" />,
  estrella: <path d="M12 3l2.6 5.6L20 9.3l-4 4 1 5.7-5-2.8-5 2.8 1-5.7-4-4 5.4-.7z" />,
  grafica: <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
  peso: <><path d="M12 5v14M5 9h14" /><circle cx="12" cy="4" r="1.5" /></>,
  calendario: <><rect x="3" y="5" width="18" height="16" /><path d="M3 10h18M8 3v4M16 3v4" /></>,
  lineas: <path d="M4 6h16M4 12h10M4 18h7" />,
  check: <path d="M5 12l4 4 10-10" />,
};

function MiniaturaDe({ tipo }: { tipo: Miniatura }) {
  if (tipo === 'compartir') return <img className="nov__img" src={`${import.meta.env.BASE_URL}novedades-compartir.png`} alt="Ejemplo de imagen para compartir" width={120} height={213} />;
  if (tipo === 'cardio') return (
    <div className="nov__mini">
      <table className="nov__tramos">
        <thead><tr><th>CINTA</th><th>MIN</th><th>KM/H</th><th>INCL.</th></tr></thead>
        <tbody>
          <tr><td>01</td><td>5</td><td>5,0</td><td>2 %</td></tr>
          <tr><td>02</td><td>15</td><td>6,0</td><td>10 %</td></tr>
          <tr><td>03</td><td>5</td><td>4,5</td><td>0 %</td></tr>
        </tbody>
      </table>
    </div>
  );
  if (tipo === 'resumen') return (
    <div className="nov__mini nov__cifras">
      <div><b>1:08</b><span>DURACIÓN</span><i>&nbsp;</i></div>
      <div><b>19</b><span>SERIES</span><i className="c-up">▲ +2</i></div>
      <div><b>145</b><span>REPS</span><i className="resumen__baja">▼ −4</i></div>
      <div><b>13.310</b><span>KG</span><i className="c-up">▲ +640</i></div>
    </div>
  );
  return (
    <div className="nov__mini nov__lastre">
      <div><span>LASTRE</span><b>10</b><i>+78,4 KG CORPORAL</i></div>
      <div><span>REP.</span><b>8</b></div>
      <div><span>RIR</span><b>2</b></div>
    </div>
  );
}

function Fila({ n }: { n: Novedad }) {
  return (
    <div className="nov__fila">
      <span className="nov__ico"><svg viewBox="0 0 24 24" aria-hidden="true">{ICONOS[n.icono]}</svg></span>
      <div>
        <div className="nov__t">{n.titulo}</div>
        <div className="nov__d">{n.texto}</div>
        {n.miniatura ? <MiniaturaDe tipo={n.miniatura} /> : null}
      </div>
    </div>
  );
}

function Bloque({ titulo, color, lista }: { titulo: string; color: string; lista: Novedad[] }) {
  if (!lista.length) return null;
  return (
    <section className="nov__bloque">
      <span className="c-label nov__bloque-eti"><i style={{ background: color }} />{titulo} · {lista.length}</span>
      {lista.map((n) => <Fila key={n.titulo} n={n} />)}
    </section>
  );
}

function ContenidoVersion({ v, grande = true }: { v: Version; grande?: boolean }) {
  return (
    <>
      <h1 className={grande ? 'nov__titulo' : 'nov__titulo nov__titulo--peq'}>Carga v{v.version}</h1>
      <p className="nov__lema">{v.lema}</p>
      <Bloque titulo="NUEVO" color="var(--accent-light)" lista={v.nuevo} />
      <Bloque titulo="MEJORADO" color="var(--ink)" lista={v.mejorado} />
      <Bloque titulo="ARREGLADO" color="var(--ghost, #566079)" lista={v.arreglado} />
    </>
  );
}

/** Hoja que sale una vez después de actualizar. */
export function HojaNovedades({ alCerrar }: { alCerrar: () => void }) {
  const navegar = useNavigate();
  const v = VERSIONES[0];
  const cerrar = () => { marcarNovedadesVistas(); alCerrar(); };
  return (
    <div className="capa c-scrim nov__capa" onClick={cerrar}>
      <div className="nov__hoja" role="dialog" aria-modal="true" aria-label={`Novedades de Carga v${v.version}`} onClick={(e) => e.stopPropagation()}>
        <div className="nov__asa" />
        <div className="cabecera__fila"><span className="c-label">//// NOVEDADES</span><span className="c-label">{v.fecha.toUpperCase()}</span></div>
        <ContenidoVersion v={v} />
        <button type="button" className="c-btn c-btn--primary nov__boton" onClick={cerrar}>Entendido</button>
        <button type="button" className="c-label nov__todas" onClick={() => { cerrar(); navegar('/mas/novedades'); }}>VER TODAS LAS VERSIONES</button>
      </div>
    </div>
  );
}

/** Más › Carga v1.x: todas las versiones. */
export function NovedadesPage() {
  return (
    <>
      <Cabecera izquierda="MÁS" volverA="/mas" derecha={`${VERSIONES.length} VERSIONES`}><Titulo>Novedades</Titulo></Cabecera>
      <div className="pantalla__contenido">
        {VERSIONES.map((v) => (
          <article key={v.version} className="nov__version">
            <span className="c-label">{v.fecha.toUpperCase()}</span>
            <ContenidoVersion v={v} grande={false} />
          </article>
        ))}
      </div>
    </>
  );
}
