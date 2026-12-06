import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { Boton, Cabecera, Dialogo, FilaMenu, Interruptor, Selector } from '../../ui/index.ts';
import { formatoReloj } from '../../ui/Descanso.tsx';
import { db, useMusculos, usePerfil, useSecciones, type TipoCarga } from '../../datos/index.ts';
import { EJERCICIOS, EJERCICIO_MUSCULOS } from '../../datos/catalogo.ts';
import { borrarEjercicio, fichaNueva, GRUPOS, guardarFicha, siglasDe, type FichaEditable, type MusculoEditable } from './acciones.ts';

const CARGAS: { valor: TipoCarga; texto: string }[] = [
  { valor: 'barra', texto: 'Barra' }, { valor: 'mancuernas', texto: 'Mancuernas' }, { valor: 'maquina', texto: 'Máquina' },
  { valor: 'polea', texto: 'Polea' }, { valor: 'multipower', texto: 'Multipower' }, { valor: 'peso_corporal', texto: 'Peso corporal' },
];
const numero = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 });

/** Ficha de un ejercicio como página (desde Más → Biblioteca). */
export function FichaPage() {
  const { id = 'nuevo' } = useParams();
  const navegar = useNavigate();
  return (
    <FichaEditor id={id} volver="BIBLIOTECA" alSalir={() => navegar(-1)}
      alBorrar={() => navegar('/mas/biblioteca', { replace: true })} alNoExiste={() => navegar('/mas/biblioteca', { replace: true })} />
  );
}

interface PropsEditor {
  id: string;
  /** Texto del enlace de volver («BIBLIOTECA», «ENTRENO»…). */
  volver: string;
  alSalir: () => void;
  /** Sin esto no se ofrece borrar (por ejemplo, durante un entreno). */
  alBorrar?: () => void;
  alNoExiste: () => void;
}

/** Ficha de un ejercicio: datos, músculos (principal e indirectos), progresión, descanso y nota. */
export function FichaEditor({ id, volver, alSalir, alBorrar, alNoExiste }: PropsEditor) {
  const musculos = useMusculos();
  const secciones = useSecciones();
  const perfil = usePerfil();
  const guardado = useLiveQuery(async () => {
    if (id === 'nuevo') return { ficha: null, musculos: [] };
    const ficha = await db.ejercicios.get(id);
    return { ficha: ficha && !ficha.borrado ? ficha : null, musculos: await db.ejercicio_musculos.where('ejercicio_id').equals(id).toArray() };
  }, [id]);

  const [ficha, setFicha] = useState<FichaEditable | null>(null);
  const [lista, setLista] = useState<MusculoEditable[]>([]);
  const [confirmar, setConfirmar] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [restaurando, setRestaurando] = useState(false);

  // Copia editable: se carga una vez por ejercicio
  useEffect(() => {
    if (!guardado || (ficha && ficha.id === (guardado.ficha?.id ?? ficha.id))) return;
    if (guardado.ficha) {
      const { user_id, actualizado, borrado, _pendiente, ...resto } = guardado.ficha;
      void user_id; void actualizado; void borrado; void _pendiente;
      setFicha(resto);
      setLista(guardado.musculos.filter((m) => !m.borrado).map(({ musculo_id, rol, factor, seccion_id }) => ({ musculo_id, rol, factor: Number(factor), seccion_id }))
        .sort((a, b) => (a.rol === b.rol ? 0 : a.rol === 'principal' ? -1 : 1)));
    } else {
      setFicha(fichaNueva(perfil.sug_reps_min, perfil.sug_reps_max));
      setLista([{ musculo_id: 1, rol: 'principal', factor: 1, seccion_id: null }]);
    }
  }, [guardado, ficha]);

  if (guardado === undefined || !ficha) return <div className="pantalla" aria-busy="true" />;
  if (id !== 'nuevo' && !guardado.ficha) { queueMicrotask(alNoExiste); return null; }

  const poner = <K extends keyof FichaEditable>(k: K, v: FichaEditable[K]) => setFicha({ ...ficha, [k]: v });
  const principal = lista.find((m) => m.rol === 'principal');
  const secundarios = lista.filter((m) => m.rol === 'secundario');
  const libres = musculos.filter((m) => !lista.some((x) => x.musculo_id === m.id));
  const nombreMusculo = (mid: number) => musculos.find((m) => m.id === mid)?.nombre ?? '';
  const seccionesDe = (mid: number) => secciones.filter((s) => s.musculo_id === mid).sort((a, b) => a.orden - b.orden);

  const cambiarPrincipal = (mid: number) => setLista([{ musculo_id: mid, rol: 'principal', factor: 1, seccion_id: null }, ...secundarios.filter((s) => s.musculo_id !== mid)]);
  const cambiarSecundario = (mid: number, cambios: Partial<MusculoEditable>) => setLista(lista.map((m) => (m.musculo_id === mid ? { ...m, ...cambios } : m)));

  // Ejercicios de la biblioteca base: no se borran; se pueden restaurar a como venían
  const base = ficha.catalogo_id != null;
  const fila = base ? EJERCICIOS.find((e) => e[0] === ficha.catalogo_id) : undefined;
  const original = fila ? { id: fila[0], nombre: fila[1], siglas: fila[2], grupo: fila[3], tipo_carga: fila[4], peso_corporal: fila[5] } : undefined;
  const musculosOriginales: MusculoEditable[] = original
    ? EJERCICIO_MUSCULOS.filter((m) => m[0] === original.id).map(([, musculo_id, rol, factor, seccion_id]) => ({ musculo_id, rol, factor, seccion_id }))
    : [];
  const clave = (ms: MusculoEditable[]) => ms.map((m) => `${m.musculo_id}:${m.rol}:${m.factor}:${m.seccion_id}`).sort().join('|');
  const modificado = !!original && (
    ficha.nombre !== original.nombre || ficha.grupo !== original.grupo || ficha.tipo_carga !== original.tipo_carga
    || ficha.peso_corporal !== original.peso_corporal || ficha.unilateral || !ficha.contar_indirectas
    || ficha.reps_min !== 8 || ficha.reps_max !== 14 || ficha.descanso_seg !== null || (ficha.rir_objetivo ?? null) !== null || clave(lista) !== clave(musculosOriginales));
  const restaurar = async () => {
    if (!original) return;
    const restaurada = { ...ficha, nombre: original.nombre, siglas: original.siglas, grupo: original.grupo, tipo_carga: original.tipo_carga,
      peso_corporal: original.peso_corporal, unilateral: false, contar_indirectas: true, reps_min: 8, reps_max: 14, descanso_seg: null, rir_objetivo: null };
    setFicha(restaurada);
    setLista(musculosOriginales);
    await guardarFicha(restaurada, musculosOriginales, guardado.musculos);
    setRestaurando(false);
  };

  const guardarTodo = async () => {
    if (!ficha.nombre.trim()) return setError('Ponle un nombre al ejercicio.');
    if (!principal) return setError('Elige el músculo principal.');
    if (ficha.reps_min >= ficha.reps_max) return setError('Las repeticiones mínimas tienen que ser menos que las máximas.');
    await guardarFicha(ficha, lista, guardado.musculos);
    alSalir();
  };

  const chip = (activo: boolean) => ({ className: `c-btn ${activo ? 'c-btn--accent' : 'c-btn--outline'}`, style: { minHeight: 36, padding: '0 10px', fontSize: 12 } });

  return (
    <div className="pantalla">
      <Cabecera izquierda={volver} alVolver={alSalir} derecha={id === 'nuevo' ? 'EJERCICIO NUEVO' : 'FICHA DE EJERCICIO'}>
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 80px', gap: 8 }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span className="c-label">NOMBRE</span>
            <input className="c-field" value={ficha.nombre} onChange={(e) => poner('nombre', e.target.value)} style={{ textAlign: 'left', padding: '0 12px' }} />
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span className="c-label">SIGLAS</span>
            <input className="c-field" value={ficha.siglas} placeholder={siglasDe(ficha.nombre)} maxLength={4} onChange={(e) => poner('siglas', e.target.value.toUpperCase())} />
          </label>
        </div>
      </Cabecera>

      <div className="pantalla__contenido">
        <span className="c-label">GRUPO</span>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {GRUPOS.map((g) => <button key={g} type="button" aria-pressed={ficha.grupo === g} onClick={() => poner('grupo', g)} {...chip(ficha.grupo === g)}>{g.toUpperCase()}</button>)}
        </div>
        <span className="c-label">TIPO DE CARGA</span>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {CARGAS.map((c) => <button key={c.valor} type="button" aria-pressed={ficha.tipo_carga === c.valor} onClick={() => poner('tipo_carga', c.valor)} {...chip(ficha.tipo_carga === c.valor)}>{c.texto.toUpperCase()}</button>)}
        </div>
        <div>
          <FilaMenu texto="Unilateral" detalle="EL TONELAJE CUENTA UN LADO" control={<Interruptor etiqueta="Unilateral" activo={ficha.unilateral} alCambiar={(v) => poner('unilateral', v)} />} />
          <FilaMenu texto="Peso corporal" detalle="TU PESO + LASTRE (NEGATIVO SI ES ASISTIDO)" control={<Interruptor etiqueta="Peso corporal" activo={ficha.peso_corporal} alCambiar={(v) => poner('peso_corporal', v)} />} />
        </div>

        <h2 className="subtitulo">Músculos</h2>
        <span className="c-label">PRINCIPAL · CUENTA 1 SERIE</span>
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 8 }}>
          <select className="c-field" aria-label="Músculo principal" value={principal?.musculo_id ?? ''} onChange={(e) => cambiarPrincipal(Number(e.target.value))} style={{ textAlign: 'left', padding: '0 8px' }}>
            {musculos.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}
          </select>
          {principal && seccionesDe(principal.musculo_id).length ? (
            <select className="c-field" aria-label="Sección" value={principal.seccion_id ?? ''} onChange={(e) => cambiarSecundario(principal.musculo_id, { seccion_id: e.target.value ? Number(e.target.value) : null })} style={{ textAlign: 'left', padding: '0 8px' }}>
              <option value="">Sin sección</option>
              {seccionesDe(principal.musculo_id).map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
            </select>
          ) : <span />}
        </div>
        <FilaMenu texto="Contar series indirectas" detalle={ficha.contar_indirectas ? 'SUMAN A LOS SECUNDARIOS' : 'APAGADO: SOLO SUMA AL PRINCIPAL'}
          control={<Interruptor etiqueta="Contar series indirectas" activo={ficha.contar_indirectas} alCambiar={(v) => poner('contar_indirectas', v)} />} />
        <span className="c-label">SECUNDARIOS · 0,25 POR DEFECTO</span>
        <div style={{ opacity: ficha.contar_indirectas ? 1 : 0.45 }}>
          {secundarios.map((m) => (
            <div key={m.musculo_id} className="c-row" style={{ gap: 8 }}>
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{nombreMusculo(m.musculo_id)}</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <Selector etiqueta={`factor de ${nombreMusculo(m.musculo_id)}`} valor={m.factor} paso={0.05} min={0.05} max={1} formato={(v) => numero.format(v)} alCambiar={(v) => cambiarSecundario(m.musculo_id, { factor: v })} />
                <button type="button" aria-label={`Quitar ${nombreMusculo(m.musculo_id)}`} onClick={() => setLista(lista.filter((x) => x.musculo_id !== m.musculo_id))} style={{ width: 36, height: 44, background: 'none', border: 0, color: 'var(--muted)', fontSize: 18 }}>×</button>
              </span>
            </div>
          ))}
        </div>
        {libres.length ? (
          <select className="c-field" aria-label="Añadir músculo secundario" value="" onChange={(e) => e.target.value && setLista([...lista, { musculo_id: Number(e.target.value), rol: 'secundario', factor: 0.25, seccion_id: null }])} style={{ textAlign: 'left', padding: '0 8px', fontWeight: 400 }}>
            <option value="">+ Añadir músculo secundario</option>
            {libres.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}
          </select>
        ) : null}

        <h2 className="subtitulo">Progresión</h2>
        <div>
          <FilaMenu texto="Repeticiones mínimas" control={<Selector etiqueta="repeticiones mínimas" valor={ficha.reps_min} min={1} max={ficha.reps_max - 1} alCambiar={(v) => poner('reps_min', v)} />} />
          <FilaMenu texto="Repeticiones máximas" control={<Selector etiqueta="repeticiones máximas" valor={ficha.reps_max} min={ficha.reps_min + 1} max={50} alCambiar={(v) => poner('reps_max', v)} />} />
          <FilaMenu texto="Descanso" detalle={ficha.descanso_seg === null ? 'EL GENERAL' : 'PROPIO · TOCA − HASTA 0:30 Y OTRA VEZ PARA EL GENERAL'}
            control={<Selector etiqueta="descanso" valor={ficha.descanso_seg ?? perfil.descanso_seg} paso={15} min={15} max={600} formato={formatoReloj}
              alCambiar={(v) => poner('descanso_seg', v < 30 ? null : v)} />} />
          <FilaMenu texto="RIR objetivo" detalle={ficha.rir_objetivo == null ? `EL GENERAL (${perfil.rir_objetivo})` : 'PROPIO · TOCA − BAJO 0 PARA EL GENERAL'}
            control={<Selector etiqueta="RIR objetivo" valor={ficha.rir_objetivo ?? -1} min={-1} max={5} formato={formatoRir}
              alCambiar={(v) => poner('rir_objetivo', v < 0 ? null : v)} />} />
        </div>

        <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span className="c-label">NOTA DEL EJERCICIO</span>
          <textarea className="c-field" rows={3} value={ficha.nota ?? ''} placeholder="Ajustes de la máquina, agarre…" onChange={(e) => poner('nota', e.target.value)} style={{ textAlign: 'left', padding: 12, height: 'auto', fontWeight: 400, resize: 'vertical' }} />
        </label>

        {modificado ? <Boton variante="contorno" onClick={() => setRestaurando(true)}>↺ RESTAURAR ORIGINAL</Boton> : null}
        <div style={{ display: 'grid', gridTemplateColumns: id === 'nuevo' || !alBorrar || base ? '1fr' : 'auto minmax(0, 1fr)', gap: 8 }}>
          {id !== 'nuevo' && alBorrar && !base ? <Boton variante="contorno" style={{ color: 'var(--drop)', borderColor: 'var(--hairline)' }} onClick={() => setConfirmar(true)}>BORRAR</Boton> : null}
          <Boton variante="principal" onClick={() => void guardarTodo()}>Guardar</Boton>
        </div>
        <span className="c-label">AL GUARDAR SE RECALCULA EL VOLUMEN DE LOS ENTRENOS ANTIGUOS.</span>
      </div>

      <Dialogo peligro={false} abierto={error !== null} titulo="Falta algo" texto={error ?? ''} confirmar="Vale" alConfirmar={() => setError(null)} alCancelar={() => setError(null)} />
      <Dialogo peligro={false} abierto={restaurando} titulo="¿Restaurar el original?" texto="Vuelven nombre, músculos, factores, repeticiones, descanso y tipo de carga a como venían en la biblioteca. Tu nota no se toca." confirmar="Restaurar"
        alCancelar={() => setRestaurando(false)} alConfirmar={() => void restaurar()} />
      <Dialogo abierto={confirmar} titulo={`¿Borrar ${ficha.nombre.toLowerCase()}?`} texto="Desaparece de la biblioteca y de tus rutinas. Los entrenamientos ya hechos con él se conservan." confirmar="Borrar"
        alCancelar={() => setConfirmar(false)} alConfirmar={async () => { await borrarEjercicio(ficha.id); alBorrar?.(); }} />
    </div>
  );
}

/** RIR en el selector: −1 significa «el general». */
const formatoRir = (v: number) => (v < 0 ? 'GRAL.' : String(v));
