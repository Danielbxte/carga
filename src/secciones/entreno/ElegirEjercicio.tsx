import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { buscarTiposCardio, indexar, puntuar, tiposCardio, type Indice } from '../../dominio/index.ts';
import { CATALOGO_CARDIO, db, useEjerciciosFilas, useMusculos, usePerfil, type Musculo, type TipoCarga } from '../../datos/index.ts';
import { useSalida } from '../../ui/index.ts';
import { fichaNueva, GRUPOS, guardarFicha } from '../mas/acciones.ts';

/**
 * Hoja para elegir ejercicios.
 * - Busca en español o inglés, por músculo o grupo, y tolera palabras mal escritas.
 * - Varios (añadir): cada toque marca el ejercicio en azul con su número de orden y la lista
 *   sigue abierta; se añaden todos con el botón de abajo.
 * - Uno (cambiar por otro): el primer toque elige y cierra.
 * - Si no encuentras el ejercicio, lo creas desde aquí.
 */
interface Props {
  abierta: boolean;
  titulo: string;
  varios?: boolean;
  /** Si se indica, aparecen primero los de ese grupo. */
  grupo?: string;
  /** Ejercicios que ya están (se marcan como «YA ESTÁ»). */
  yaIncluidos?: string[];
  /** cardioTipo: si se eligió «Cardio (tipo)» desde el buscador. */
  alElegir: (ejercicioIds: string[], cardioTipo?: string | null) => void;
  alCerrar: () => void;
}

const CARGAS: { valor: TipoCarga; texto: string }[] = [
  { valor: 'maquina', texto: 'Máquina' }, { valor: 'polea', texto: 'Polea' }, { valor: 'mancuernas', texto: 'Mancuernas' },
  { valor: 'barra', texto: 'Barra' }, { valor: 'multipower', texto: 'Multipower' }, { valor: 'peso_corporal', texto: 'Peso corporal' },
];
const CARGA_TEXTO: Record<string, string> = { maquina: 'maquina machine', polea: 'polea cable', mancuernas: 'mancuernas dumbbell', barra: 'barra barbell', multipower: 'multipower smith', peso_corporal: 'peso corporal bodyweight' };

export function ElegirEjercicio({ abierta, titulo, varios = false, grupo, yaIncluidos = [], alElegir, alCerrar }: Props) {
  const ejercicios = useEjerciciosFilas();
  const musculos = useMusculos();
  const relaciones = useLiveQuery(async () => (await db.ejercicio_musculos.toArray()).filter((r) => !r.borrado), []) ?? [];
  const [texto, setTexto] = useState('');
  const [filtro, setFiltro] = useState<string | null>(null);
  const [elegidos, setElegidos] = useState<string[]>([]);
  const [creando, setCreando] = useState(false);
  const [cardioTipo, setCardioTipo] = useState<string | null>(null);
  const perfil = usePerfil();
  const cardio = ejercicios.find((e) => e.catalogo_id === CATALOGO_CARDIO);
  // Escribir «elíptica», «cinta», «bike»… ofrece «Cardio (tipo)» arriba de la lista
  const tiposEncontrados = cardio && texto.trim() ? buscarTiposCardio(texto, tiposCardio(perfil.cardio_tipos)) : [];

  /** Por ejercicio: palabras de su nombre, traducción, grupo, carga y músculos (con su grupo). */
  const indices = useMemo(() => {
    const musculo = new Map<number, Musculo>(musculos.map((m) => [m.id, m]));
    const porEjercicio = new Map<string, { nombres: string[]; grupos: Set<string> }>();
    for (const r of relaciones) {
      const m = musculo.get(r.musculo_id);
      if (!m) continue;
      const x = porEjercicio.get(r.ejercicio_id) ?? { nombres: [], grupos: new Set<string>() };
      x.nombres.push(m.nombre);
      x.grupos.add(m.grupo);
      porEjercicio.set(r.ejercicio_id, x);
    }
    return new Map<string, { indice: Indice; grupos: Set<string> }>(ejercicios.map((e) => {
      const x = porEjercicio.get(e.id);
      return [e.id, {
        indice: indexar(e.nombre, [e.grupo, CARGA_TEXTO[e.tipo_carga] ?? '', ...(x?.nombres ?? []), ...(x?.grupos ?? [])]),
        grupos: new Set([e.grupo, ...(x?.grupos ?? [])]),
      }];
    }));
  }, [ejercicios, musculos, relaciones]);

  const { lista, parecidos } = useMemo(() => {
    const delGrupo = ejercicios.filter((e) => !filtro || indices.get(e.id)?.grupos.has(filtro));
    if (!texto.trim()) {
      const ordenados = grupo ? [...delGrupo.filter((e) => e.grupo === grupo), ...delGrupo.filter((e) => e.grupo !== grupo)] : delGrupo;
      return { lista: ordenados, parecidos: false };
    }
    const puntuar_ = (parcial: boolean) => delGrupo
      .map((e) => ({ e, p: indices.has(e.id) ? puntuar(texto, indices.get(e.id)!.indice, parcial) : 0 }))
      .filter((x) => x.p > 0).sort((a, b) => b.p - a.p).map((x) => x.e);
    const exactos = puntuar_(false);
    return exactos.length ? { lista: exactos, parecidos: false } : { lista: puntuar_(true).slice(0, 12), parecidos: true };
  }, [ejercicios, indices, texto, filtro, grupo]);

  const { montada, saliendo } = useSalida(abierta);
  if (!montada) return null;

  const limpiar = () => { setTexto(''); setElegidos([]); setFiltro(null); setCreando(false); setCardioTipo(null); };
  const cerrar = () => { limpiar(); alCerrar(); };
  const tocar = (id: string) => {
    if (!varios) { const t = cardioTipo; limpiar(); alElegir([id], t); return; }
    setElegidos((xs) => (xs.includes(id) ? xs.filter((x) => x !== id) : [...xs, id]));
  };
  const confirmar = () => { const ids = elegidos, t = cardioTipo; limpiar(); alElegir(ids, t); };
  const tocarCardio = (tipo: string) => {
    if (!cardio) return;
    if (!varios) { limpiar(); alElegir([cardio.id], tipo); return; }
    if (elegidos.includes(cardio.id) && cardioTipo === tipo) { setElegidos((xs) => xs.filter((x) => x !== cardio.id)); setCardioTipo(null); return; }
    setCardioTipo(tipo);
    setElegidos((xs) => (xs.includes(cardio.id) ? xs : [...xs, cardio.id]));
  };
  const alCrear = (id: string) => { setCreando(false); setTexto(''); tocar(id); };

  return (
    <div className={`capa c-scrim${saliendo ? ' saliendo' : ''}`} onClick={saliendo ? undefined : cerrar}>
      <div className="c-actionsheet" role="dialog" aria-label={titulo} onClick={(e) => e.stopPropagation()}
        style={{ height: '90dvh', paddingBottom: 'calc(env(safe-area-inset-bottom) + 12px)' }}>
        <span className="c-actionsheet__grip" />
        <div className="cabecera__fila" style={{ paddingBottom: 8 }}>
          <span className="c-label">{titulo}</span>
          <button type="button" className="c-label" onClick={cerrar} style={{ background: 'none', border: 0, padding: '8px 0', color: 'var(--muted)' }}>CERRAR ×</button>
        </div>

        {creando ? (
          <CrearRapido nombreInicial={texto} alCrear={alCrear} alCancelar={() => setCreando(false)} />
        ) : (
          <>
            <input className="c-field" type="search" placeholder="Busca: press banca, bench, pecho, jalon…" value={texto} onChange={(e) => setTexto(e.target.value)}
              style={{ textAlign: 'left', padding: '0 12px', fontWeight: 400, fontSize: 16, flex: 'none' }} />
            <div style={{ display: 'flex', gap: 6, overflowX: 'auto', padding: '8px 0 2px', flex: 'none' }}>
              {[null, ...GRUPOS].map((g) => (
                <button key={g ?? 'todos'} type="button" aria-pressed={filtro === g} onClick={() => setFiltro(g)}
                  className={`c-btn ${filtro === g ? 'c-btn--accent' : 'c-btn--outline'}`} style={{ minHeight: 34, padding: '0 10px', fontSize: 12, flex: 'none' }}>
                  {(g ?? 'Todos').toUpperCase()}
                </button>
              ))}
            </div>

            <div style={{ overflowY: 'auto', marginTop: 6, flex: 1, minHeight: 0 }}>
              {parecidos && !tiposEncontrados.length ? <span className="c-label" style={{ display: 'block', padding: '8px 0' }}>NADA EXACTO CON «{texto.toUpperCase()}» · QUIZÁ ES ALGUNO DE ESTOS:</span> : null}
              {tiposEncontrados.map((t) => {
                const n = cardio && cardioTipo === t.id ? elegidos.indexOf(cardio.id) + 1 : 0;
                return (
                  <button key={`cardio-${t.id}`} type="button" onClick={() => tocarCardio(t.id)} aria-pressed={n > 0} className="elegir__fila" data-elegido={n > 0 || undefined}>
                    <span className="elegir__num">{n || (varios ? '' : '→')}</span>
                    <span className="elegir__nombre">Cardio <small>({t.nombre.toLowerCase()})</small></span>
                    <span className="c-label">CARDIO</span>
                  </button>
                );
              })}
              {(parecidos && tiposEncontrados.length ? [] : lista).map((e) => {
                const n = elegidos.indexOf(e.id) + 1;
                const ya = yaIncluidos.includes(e.id);
                return (
                  <button key={e.id} type="button" onClick={() => tocar(e.id)} aria-pressed={n > 0}
                    style={{
                      display: 'grid', gridTemplateColumns: '32px minmax(0, 1fr) auto', alignItems: 'center', gap: 10, width: '100%',
                      minHeight: 56, padding: '0 10px', border: 0, borderBottom: '1px solid var(--hairline)', textAlign: 'left', cursor: 'pointer',
                      background: n ? 'var(--accent)' : 'transparent', color: n ? 'var(--on-accent)' : 'var(--ink)',
                      transition: 'background-color 160ms var(--ease-ios)',
                    }}>
                    <span style={{
                      width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center',
                      border: n ? 0 : '1px solid var(--line-strong)', background: n ? 'var(--ground)' : 'transparent',
                      color: n ? 'var(--accent-light)' : 'var(--muted)', font: '500 15px var(--font-display)',
                    }}>{n || (varios ? '' : '→')}</span>
                    <span style={{ font: '500 17px var(--font-display)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{e.nombre}</span>
                    <span className="c-label" style={{ color: n ? 'var(--ground)' : undefined }}>{ya ? 'YA ESTÁ' : e.grupo.toUpperCase()}</span>
                  </button>
                );
              })}
              {texto.trim() ? (
                <button type="button" onClick={() => setCreando(true)}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', minHeight: 56, padding: '0 10px', border: 0, borderBottom: '1px solid var(--hairline)', background: 'transparent', color: 'var(--accent-light)', font: '500 17px var(--font-display)', cursor: 'pointer', textAlign: 'left' }}>
                  <span>+ Crear «{texto.trim()}»</span><span className="c-label" style={{ color: 'var(--accent-light)' }}>EJERCICIO NUEVO</span>
                </button>
              ) : null}
            </div>

            {varios ? (
              <button type="button" className="c-btn c-btn--accent" disabled={elegidos.length === 0} onClick={confirmar} style={{ marginTop: 10, flex: 'none' }}>
                {elegidos.length === 0 ? 'Toca los ejercicios en orden' : `Añadir ${elegidos.length} ${elegidos.length === 1 ? 'ejercicio' : 'ejercicios'}`}
              </button>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}

/** Alta rápida: nombre, músculo principal y tipo de carga. El resto se completa luego en su ficha. */
function CrearRapido({ nombreInicial, alCrear, alCancelar }: { nombreInicial: string; alCrear: (id: string) => void; alCancelar: () => void }) {
  const musculos = useMusculos();
  const perfil = usePerfil();
  const existentes = useEjerciciosFilas();
  const [nombre, setNombre] = useState(nombreInicial.trim().replace(/^./, (c) => c.toUpperCase()));
  const [musculoId, setMusculoId] = useState<number | null>(null);
  const [carga, setCarga] = useState<TipoCarga>('maquina');
  const [guardando, setGuardando] = useState(false);
  const repetido = existentes.some((e) => e.nombre.trim().toLowerCase() === nombre.trim().toLowerCase());
  const listo = nombre.trim().length > 1 && musculoId !== null && !repetido;

  const crear = async () => {
    if (!listo || guardando) return;
    setGuardando(true);
    const m = musculos.find((x) => x.id === musculoId)!;
    const ficha = { ...fichaNueva(perfil.sug_reps_min, perfil.sug_reps_max), nombre: nombre.trim(), grupo: m.grupo, tipo_carga: carga, peso_corporal: carga === 'peso_corporal' };
    await guardarFicha(ficha, [{ musculo_id: m.id, rol: 'principal', factor: 1, seccion_id: null }], []);
    alCrear(ficha.id);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, overflowY: 'auto', flex: 1, minHeight: 0 }}>
      <h2 className="subtitulo">Ejercicio nuevo</h2>
      <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <span className="c-label">NOMBRE</span>
        <input className="c-field" autoFocus value={nombre} onChange={(e) => setNombre(e.target.value)} style={{ textAlign: 'left', padding: '0 12px' }} />
      </label>
      <span className="c-label">MÚSCULO PRINCIPAL</span>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {musculos.map((m) => (
          <button key={m.id} type="button" aria-pressed={musculoId === m.id} onClick={() => setMusculoId(m.id)}
            className={`c-btn ${musculoId === m.id ? 'c-btn--accent' : 'c-btn--outline'}`} style={{ minHeight: 34, padding: '0 10px', fontSize: 12 }}>
            {m.nombre.toUpperCase()}
          </button>
        ))}
      </div>
      <span className="c-label">TIPO DE CARGA</span>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {CARGAS.map((c) => (
          <button key={c.valor} type="button" aria-pressed={carga === c.valor} onClick={() => setCarga(c.valor)}
            className={`c-btn ${carga === c.valor ? 'c-btn--accent' : 'c-btn--outline'}`} style={{ minHeight: 34, padding: '0 10px', fontSize: 12 }}>
            {c.texto.toUpperCase()}
          </button>
        ))}
      </div>
      <span className="c-label">MÚSCULOS SECUNDARIOS, REPS Y DESCANSO SE AJUSTAN LUEGO EN SU FICHA (MÁS → BIBLIOTECA).</span>
      <div style={{ display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', gap: 8, marginTop: 'auto' }}>
        <button type="button" className="c-btn c-btn--outline" onClick={alCancelar}>Volver</button>
        <button type="button" className="c-btn c-btn--accent" disabled={!listo || guardando} onClick={() => void crear()}>
          {repetido ? 'Ya existe uno con ese nombre' : musculoId === null ? 'Elige el músculo principal' : 'Crear y añadir'}
        </button>
      </div>
    </div>
  );
}
