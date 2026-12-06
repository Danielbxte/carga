import { useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { TextoAjustado, transicionDeColor, vibrar } from '../../ui/index.ts';
import { db, type Predefinida, type Rutina } from '../../datos/index.ts';

/** Qué se va a empezar: una rutina tuya, una predefinida o un entreno libre. */
export type Eleccion = { tipo: 'rutina'; id: string } | { tipo: 'predefinida'; id: string } | { tipo: 'libre' };

interface Props {
  /** Texto pequeño de arriba (último entreno o entreno en curso). */
  etiqueta: string;
  /** Hay un entreno a medias: el bloque solo sirve para volver a él. */
  enCurso: boolean;
  rutinas: Rutina[];
  /** Vacío si están ocultas en ajustes. */
  predefinidas: Predefinida[];
  /** Rutina usada en el último entreno, para proponer la siguiente. */
  ultimaRutinaId: string | null;
  /** Lo planificado para hoy en el calendario: si existe, sale elegido por defecto. */
  planHoy?: Eleccion | null;
  alSeguir: () => void | Promise<void>;
  alEmpezar: (e: Eleccion) => void | Promise<void>;
}

const SEPARADOR = '1px solid rgba(10, 10, 11, 0.22)';

/**
 * Bloque azul de inicio: arriba eliges la rutina en un desplegable (tus rutinas y, si están activadas,
 * las predefinidas) y abajo empiezas. Con un entreno en curso solo ofrece seguirlo.
 */
export function BloqueEmpezar({ etiqueta, enCurso, rutinas, predefinidas, ultimaRutinaId, planHoy, alSeguir, alEmpezar }: Props) {
  const cuentas = useLiveQuery(async () => {
    const m = new Map<string, number>();
    for (const l of await db.rutina_ejercicios.toArray()) if (!l.borrado) m.set(l.rutina_id, (m.get(l.rutina_id) ?? 0) + 1);
    return m;
  }, []);
  const [elegida, setElegida] = useState<Eleccion | null>(null);
  const [abierto, setAbierto] = useState(false);
  const bloque = useRef<HTMLDivElement>(null);
  const [seccion, setSeccion] = useState<'tuyas' | 'predefinidas' | null>('tuyas');

  const conEjercicios = rutinas.filter((r) => (cuentas?.get(r.id) ?? 0) > 0);
  // Propuesta: la rutina que va después de la última que hiciste (rotación), o la primera con ejercicios
  const propuesta = (): Eleccion => {
    if (planHoy?.tipo === 'rutina' && conEjercicios.some((r) => r.id === planHoy.id)) return planHoy;
    if (planHoy?.tipo === 'predefinida' && predefinidas.some((p) => p.id === planHoy.id)) return planHoy;
    if (!conEjercicios.length) return predefinidas[0] ? { tipo: 'predefinida', id: predefinidas[0].id } : { tipo: 'libre' };
    const i = conEjercicios.findIndex((r) => r.id === ultimaRutinaId);
    return { tipo: 'rutina', id: conEjercicios[i < 0 ? 0 : (i + 1) % conEjercicios.length].id };
  };
  let actual = elegida ?? propuesta();
  // Si la elegida ya no existe (borrada u ocultas las predefinidas), vuelve a la propuesta
  if (actual.tipo === 'rutina' && !conEjercicios.some((r) => r.id === (actual as { id: string }).id)) actual = propuesta();
  if (actual.tipo === 'predefinida' && !predefinidas.some((p) => p.id === (actual as { id: string }).id)) actual = propuesta();

  const nombre = actual.tipo === 'libre' ? 'Entrenamiento libre'
    : actual.tipo === 'rutina' ? rutinas.find((r) => r.id === actual.id)?.nombre ?? ''
      : predefinidas.find((p) => p.id === actual.id)?.nombre ?? '';

  const elegir = (e: Eleccion) => { vibrar(); setElegida(e); setAbierto(false); };
  const marcada = (e: Eleccion) => e.tipo === actual.tipo && (e.tipo === 'libre' || (actual.tipo !== 'libre' && e.id === actual.id));

  const opcion = (clave: string, texto: string, meta: string, e: Eleccion, desactivada = false) => (
    <button key={clave} type="button" disabled={desactivada} onClick={() => elegir(e)}
      style={{
        width: '100%', minHeight: 44, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10,
        background: marcada(e) ? 'rgba(10, 10, 11, 0.16)' : 'none', border: 0, borderBottom: SEPARADOR, padding: '0 8px',
        color: 'var(--on-accent)', font: '500 17px var(--font-display)', textAlign: 'left', cursor: desactivada ? 'default' : 'pointer', opacity: desactivada ? 0.45 : 1,
      }}>
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{marcada(e) ? '● ' : ''}{texto}</span>
      <span className="c-label" style={{ color: 'var(--on-accent)', opacity: 0.7, flex: 'none' }}>{meta}</span>
    </button>
  );

  const listaTuyas = rutinas.length
    ? rutinas.map((r) => {
      const n = cuentas?.get(r.id) ?? 0;
      return opcion(r.id, r.nombre, n ? `${n} EJ.` : 'VACÍA', { tipo: 'rutina', id: r.id }, n === 0);
    })
    : [<span key="sin" className="c-label" style={{ display: 'block', padding: '12px 8px', color: 'var(--on-accent)', opacity: 0.7 }}>AÚN NO TIENES RUTINAS</span>];

  const cabeceraSeccion = (s: 'tuyas' | 'predefinidas', texto: string) => (
    <button type="button" aria-expanded={seccion === s} onClick={() => setSeccion(seccion === s ? null : s)}
      style={{ width: '100%', minHeight: 40, display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'none', border: 0, borderBottom: SEPARADOR, padding: '0 8px', cursor: 'pointer' }}>
      <span className="c-label" style={{ color: 'var(--on-accent)' }}>{texto}</span>
      <span className="c-label" style={{ color: 'var(--on-accent)' }}>{seccion === s ? '−' : '+'}</span>
    </button>
  );

  const titulo = (texto: string) => (
    <TextoAjustado maximo={34} style={{ fontFamily: 'var(--font-condensed)', fontWeight: 800, lineHeight: 0.9, fontStretch: '75%', textTransform: 'uppercase', color: 'var(--on-accent)' }}>
      {texto}
    </TextoAjustado>
  );

  return (
    <div ref={bloque} style={{ background: 'var(--accent)', display: 'flex', flexDirection: 'column' }}>
      <span className="c-label" style={{ color: 'var(--on-accent)', opacity: 0.75, padding: '14px 16px 0' }}>{etiqueta}</span>

      {enCurso ? null : (
        <div style={{ padding: '12px 16px 0' }}>
          {/* Selector de rutina */}
          <button type="button" aria-expanded={abierto} onClick={() => setAbierto(!abierto)}
            style={{
              width: '100%', minHeight: 46, display: 'flex', alignItems: 'center', gap: 10, padding: '0 12px',
              background: 'rgba(10, 10, 11, 0.14)', border: '1px solid rgba(10, 10, 11, 0.35)', cursor: 'pointer', textAlign: 'left',
            }}>
            <span className="c-label" style={{ color: 'var(--on-accent)', opacity: 0.7, flex: 'none' }}>RUTINA</span>
            <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--on-accent)', font: '600 17px var(--font-display)' }}>{nombre}</span>
            <span style={{ color: 'var(--on-accent)', font: '500 14px var(--font-mono)', transform: abierto ? 'rotate(180deg)' : 'none', transition: 'transform 200ms var(--ease-ios)' }}>▾</span>
          </button>

          {abierto ? (
            <div style={{ borderLeft: '1px solid rgba(10, 10, 11, 0.35)', borderRight: '1px solid rgba(10, 10, 11, 0.35)', animation: 'c-sheet-in var(--dur-enter) var(--ease-ios) both' }}>
              {predefinidas.length ? (
                <>
                  {cabeceraSeccion('tuyas', `TUS RUTINAS (${rutinas.length})`)}
                  {seccion === 'tuyas' ? <div style={{ paddingLeft: 10 }}>{listaTuyas}</div> : null}
                  {cabeceraSeccion('predefinidas', `PREDEFINIDAS (${predefinidas.length})`)}
                  {seccion === 'predefinidas' ? (
                    <div style={{ paddingLeft: 10 }}>
                      {predefinidas.map((p) => opcion(p.id, p.nombre, `${p.ejercicios.length} EJ.`, { tipo: 'predefinida', id: p.id }))}
                    </div>
                  ) : null}
                </>
              ) : listaTuyas}
              {opcion('libre', 'Entrenamiento libre', 'SOBRE LA MARCHA', { tipo: 'libre' })}
            </div>
          ) : null}
        </div>
      )}

      <button type="button" onClick={() => { vibrar(); const ir = () => (enCurso ? alSeguir() : alEmpezar(actual)); if (bloque.current) transicionDeColor(bloque.current, ir); else void ir(); }}
        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12, padding: '16px 16px 14px', background: 'none', border: 0, cursor: 'pointer', textAlign: 'left' }}>
        {titulo(enCurso ? 'Seguir entrenamiento' : 'Empezar entrenamiento')}
        <span style={{ font: '500 28px/1 var(--font-display)', color: 'var(--on-accent)', flex: 'none' }}>→</span>
      </button>
    </div>
  );
}
