import { useMemo, useRef, useState } from 'react';
import { Boton, Dialogo, Interruptor, Segmentado, useRecordado, useSalida, vibrar } from '../../ui/index.ts';
import {
  CONFIG_MEDIDAS_INICIAL, CONSEJOS_MEDIR, MEDIDAS_BASE, camposDe, diasEntre, formatear, hoyLocal, idPropia, nombreDeTipo, sumarDias,
  valorMedidaValido, type CampoMedida, type ConfigMedidas, type DefMedida,
} from '../../dominio/index.ts';
import { cambiarPerfil, useMedidas, usePerfil, usePesos } from '../../datos/index.ts';
import { guardarMedicion } from './acciones.ts';
import { GraficaTemporal } from './ProgresoPage.tsx';

type Periodo = '1m' | '3m' | '6m' | 'todo';
const DIAS: Record<Exclude<Periodo, 'todo'>, number> = { '1m': 30, '3m': 91, '6m': 182 };
const signo = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${formatear(Math.abs(Math.round(n * 10) / 10))}`;
const corta = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' });
const fechaCorta = (iso: string) => corta.format(new Date(iso + 'T12:00')).replace('.', '').toUpperCase();

/** Pestaña «Medidas» de Progreso: apuntar medidas del cuerpo y ver cómo cambian, junto al peso. */
export function Medidas() {
  const perfil = usePerfil();
  const medidas = useMedidas();
  const pesos = usePesos();
  const config: ConfigMedidas = perfil.medidas ?? CONFIG_MEDIDAS_INICIAL;
  const campos = camposDe(config);
  const hoy = hoyLocal();
  const [abierta, setAbierta] = useRecordado<string | null>('medidas.abierta', null);
  const [periodo, setPeriodo] = useRecordado<Periodo>('medidas.periodo', '3m');
  const [nueva, setNueva] = useState(false);
  const [guia, setGuia] = useState<string | null | false>(false);
  const [editar, setEditar] = useState(false);

  const ultimaFecha = [...medidas.values()].flat().map((r) => r.fecha).sort().at(-1) ?? null;
  const dias = ultimaFecha ? diasEntre(ultimaFecha, hoy) : null;

  // Resumen de los últimos 3 meses: peso y las medidas que más dicen, juntas
  const resumen = useMemo(() => {
    const desde = sumarDias(hoy, -91);
    const cambio = (lista: { fecha: string; valor: number | string }[]) => {
      const en = lista.filter((r) => r.fecha >= desde);
      return en.length > 1 ? Number(en.at(-1)!.valor) - Number(en[0].valor) : null;
    };
    const trozos: string[] = [];
    const p = cambio(pesos);
    if (p !== null) trozos.push(`PESO ${signo(p)} KG`);
    for (const t of ['cintura', 'brazo', 'brazo_der', 'muslo', 'muslo_der']) {
      const c = cambio(medidas.get(t) ?? []);
      if (c !== null && !trozos.some((x) => x.startsWith(nombreDeTipo(t, config).split(' ')[0].toUpperCase()))) trozos.push(`${nombreDeTipo(t, config).toUpperCase()} ${signo(c)} CM`);
    }
    return trozos;
  }, [pesos, medidas, hoy, config]);

  return (
    <>
      <Boton variante="principal" onClick={() => setNueva(true)}>Nueva medición</Boton>
      <div className="cabecera__fila">
        <span className="c-label">{ultimaFecha ? `ÚLTIMA MEDICIÓN · ${dias === 0 ? 'HOY' : fechaCorta(ultimaFecha)}` : 'AÚN NO TE HAS MEDIDO'}</span>
        <button type="button" className="c-label" onClick={() => setEditar(true)} style={{ background: 'none', border: 0, padding: '10px 0', color: 'var(--accent-light)', cursor: 'pointer' }}>EDITAR MEDIDAS</button>
      </div>
      {dias !== null && dias > 14 ? (
        <span className="c-label" style={{ color: 'var(--ink)', border: '1px solid var(--line-strong)', padding: '8px 10px' }}>HACE {dias} DÍAS DE TU ÚLTIMA MEDICIÓN</span>
      ) : null}
      {resumen.length > 1 ? (
        <div style={{ borderTop: '1px solid var(--hairline)', borderBottom: '1px solid var(--hairline)', padding: '10px 0', display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span className="c-label">ÚLTIMOS 3 MESES</span>
          <span style={{ color: 'var(--ink)', fontSize: 15 }}>{resumen.join(' · ').toLowerCase().replace(/^./, (c) => c.toUpperCase())}</span>
        </div>
      ) : null}

      <div>
        {campos.map((c) => {
          const lista = medidas.get(c.tipo) ?? [];
          const ultima = lista.at(-1);
          const anterior = lista.at(-2);
          const d = ultima && anterior ? Number(ultima.valor) - Number(anterior.valor) : null;
          const abiertaEsta = abierta === c.tipo;
          const desde = periodo === 'todo' ? lista[0]?.fecha ?? hoy : sumarDias(hoy, -DIAS[periodo]);
          const enPeriodo = lista.filter((r) => r.fecha >= desde);
          return (
            <div key={c.tipo} style={{ borderBottom: '1px solid var(--hairline)' }}>
              <button type="button" className="c-row" aria-expanded={abiertaEsta} disabled={lista.length === 0}
                onClick={() => setAbierta(abiertaEsta ? null : c.tipo)}
                style={{ width: '100%', border: 0, borderBottom: 0, background: abiertaEsta ? 'var(--panel)' : 'transparent', padding: '0 8px', font: 'inherit', fontSize: 16, fontWeight: 500, textAlign: 'left', gap: 10, cursor: lista.length ? 'pointer' : 'default' }}>
                <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: lista.length ? undefined : 'var(--muted)' }}>{c.nombre}</span>
                <span style={{ display: 'flex', gap: 8, flex: 'none', alignItems: 'baseline', whiteSpace: 'nowrap' }}>
                  <span style={{ font: '400 12px var(--font-mono)', color: 'var(--text)' }}>{ultima ? `${formatear(Number(ultima.valor))} ${c.unidad.toUpperCase()}` : '—'}</span>
                  <span className={d && d > 0 ? 'c-up' : d && d < 0 ? 'c-down' : ''} style={{ font: '400 11px var(--font-mono)', minWidth: 44, textAlign: 'right' }}>{d === null ? '' : signo(d)}</span>
                </span>
              </button>
              {abiertaEsta ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '10px 0 14px', animation: 'c-sheet-in var(--dur-enter) var(--ease-ios) both' }}>
                  <Segmentado etiqueta="Periodo" valor={periodo} alCambiar={setPeriodo} opciones={[{ valor: '1m', texto: '1 M' }, { valor: '3m', texto: '3 M' }, { valor: '6m', texto: '6 M' }, { valor: 'todo', texto: 'TODO' }]} />
                  {enPeriodo.length > 1 ? (
                    <>
                      <span className="c-label">{signo(Number(enPeriodo.at(-1)!.valor) - Number(enPeriodo[0].valor))} {c.unidad.toUpperCase()} EN {enPeriodo.length} MEDICIONES</span>
                      <GraficaTemporal puntos={enPeriodo.map((r) => ({ fecha: r.fecha, valor: Number(r.valor) }))} desde={desde} hasta={hoy} />
                    </>
                  ) : <span className="c-empty__text">Con dos mediciones en este periodo verás aquí su evolución.</span>}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      <NuevaMedicion abierta={nueva} campos={campos} medidas={medidas} alCerrar={() => setNueva(false)} alGuia={(id) => setGuia(id)} />
      <Guia abierta={guia !== false} enfoque={guia || null} alCerrar={() => setGuia(false)} />
      <EditarMedidas abierta={editar} config={config} alCambiar={(c) => void cambiarPerfil(perfil, { medidas: c })} alCerrar={() => setEditar(false)} />
    </>
  );
}

/** Hoja para apuntar una medición: todos los campos seguidos, con el valor anterior en gris. */
function NuevaMedicion({ abierta, campos, medidas, alCerrar, alGuia }: {
  abierta: boolean; campos: CampoMedida[]; medidas: Map<string, { valor: number | string }[]>; alCerrar: () => void; alGuia: (id: string | null) => void;
}) {
  const [valores, setValores] = useState<Record<string, string>>({});
  const [aviso, setAviso] = useState<'vacias' | 'ninguna' | null>(null);
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const { montada, saliendo } = useSalida(abierta);
  if (!montada) return null;

  const rellenos = campos.filter((c) => Number.isFinite(parseFloat((valores[c.tipo] ?? '').replace(',', '.'))));
  const fueraDeRango = rellenos.filter((c) => !valorMedidaValido(c.unidad, valores[c.tipo]));
  const vacias = campos.filter((c) => !rellenos.includes(c));
  const cerrar = () => { setValores({}); setAviso(null); alCerrar(); };
  const guardarYa = async () => {
    await guardarMedicion(hoyLocal(), rellenos.map((c) => ({ tipo: c.tipo, valor: Math.round(parseFloat(valores[c.tipo].replace(',', '.')) * 10) / 10, unidad: c.unidad })));
    vibrar();
    cerrar();
  };
  const intentar = () => {
    if (rellenos.length === 0) { setAviso('ninguna'); return; }
    if (fueraDeRango.length) { vibrar(); return; }
    if (vacias.length) { setAviso('vacias'); return; }
    void guardarYa();
  };

  return (
    <div className={`capa c-scrim${saliendo ? ' saliendo' : ''}`} onClick={saliendo ? undefined : cerrar}>
      <div className="c-actionsheet" role="dialog" aria-label="Nueva medición" onClick={(e) => e.stopPropagation()}
        style={{ height: '92dvh', paddingBottom: 'calc(env(safe-area-inset-bottom) + 12px)' }}>
        <span className="c-actionsheet__grip" />
        <div className="cabecera__fila" style={{ paddingBottom: 6 }}>
          <h2 className="subtitulo" style={{ fontSize: 28 }}>Nueva medición</h2>
          <button type="button" className="c-label" onClick={() => alGuia(null)} style={{ background: 'none', border: '1px solid var(--line-strong)', padding: '8px 10px', color: 'var(--ink)', cursor: 'pointer' }}>CÓMO MEDIRTE</button>
        </div>
        <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>
          {campos.map((c, i) => {
            const previa = (medidas.get(c.tipo) ?? []).at(-1);
            return (
              <label key={c.tipo} style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 30px 110px', gap: 8, alignItems: 'center', padding: '8px 0', borderBottom: '1px solid var(--hairline)' }}>
                <span style={{ color: 'var(--ink)', fontSize: 16 }}>{c.nombre} <span className="c-label">{c.unidad.toUpperCase()}</span></span>
                {c.def ? (
                  <button type="button" aria-label={`Cómo medir ${c.nombre.toLowerCase()}`} onClick={(e) => { e.preventDefault(); alGuia(c.def!.id); }}
                    style={{ width: 26, height: 26, borderRadius: '50%', border: '1px solid var(--line-strong)', background: 'none', color: 'var(--muted)', font: '500 12px var(--font-mono)', cursor: 'pointer', padding: 0 }}>?</button>
                ) : <span />}
                <input ref={(el) => { refs.current[i] = el; }} className={`c-field${fueraDeRango.includes(c) ? ' c-field--mal' : ''}`} inputMode="decimal" enterKeyHint={i === campos.length - 1 ? 'done' : 'next'}
                  placeholder={previa ? formatear(Number(previa.valor)) : '—'} value={valores[c.tipo] ?? ''}
                  onChange={(e) => setValores({ ...valores, [c.tipo]: e.target.value })}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); const sig = refs.current[i + 1]; if (sig) sig.focus(); else (e.target as HTMLInputElement).blur(); } }} />
              </label>
            );
          })}
        </div>
        <Boton variante="principal" style={{ marginTop: 10, flex: 'none' }} onClick={intentar}>Guardar</Boton>
      </div>

      <Dialogo peligro={false} abierto={aviso === 'ninguna'} titulo="No hay nada que guardar" texto="Rellena al menos una medida." confirmar="Vale" alConfirmar={() => setAviso(null)} alCancelar={() => setAviso(null)} />
      {aviso === 'vacias' ? (
        <div className="capa capa--centro c-scrim" onClick={(e) => { e.stopPropagation(); setAviso(null); }}>
          <div className="c-dialog" role="alertdialog" aria-label="Medidas vacías" onClick={(e) => e.stopPropagation()}>
            <span className="c-empty__title" style={{ fontSize: 26 }}>Has dejado {vacias.length} {vacias.length === 1 ? 'medida vacía' : 'medidas vacías'}</span>
            <span className="c-empty__text">{vacias.map((v) => v.nombre.toLowerCase()).join(', ').replace(/, ([^,]*)$/, ' y $1')}.</span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8, marginTop: 4 }}>
              <button type="button" className="c-btn c-btn--secondary" onClick={() => { setAviso(null); refs.current[campos.indexOf(vacias[0])]?.focus(); }}>Seguir rellenando</button>
              <button type="button" className="c-btn c-btn--accent" style={{ fontFamily: 'var(--font-display)', fontSize: 17, fontWeight: 500 }} onClick={() => { setAviso(null); void guardarYa(); }}>Guardar así</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** Silueta sencilla con una franja azul donde va la cinta. */
function Silueta({ def }: { def: DefMedida }) {
  const z = def.zona;
  if (!z) return <div style={{ width: 54, height: 96, flex: 'none' }} />;
  const H = 96, y = z.y * H;
  const banda = {
    tronco: { x: 16, w: 22 }, cuello: { x: 23, w: 8 }, brazo: { x: 6, w: 9 }, antebrazo: { x: 4, w: 9 }, muslo: { x: 16, w: 10 }, gemelo: { x: 16, w: 9 },
  }[z.parte];
  return (
    <svg viewBox={`0 0 54 ${H}`} width={54} height={H} aria-hidden="true" style={{ flex: 'none' }}>
      <circle cx={27} cy={7} r={6} fill="var(--idle)" />
      <rect x={24} y={13} width={6} height={4} fill="var(--idle)" />
      <rect x={16} y={17} width={22} height={34} fill="var(--idle)" />
      <rect x={7} y={18} width={8} height={18} fill="var(--idle)" /><rect x={39} y={18} width={8} height={18} fill="var(--idle)" />
      <rect x={5} y={37} width={8} height={16} fill="var(--idle)" /><rect x={41} y={37} width={8} height={16} fill="var(--idle)" />
      <rect x={16} y={52} width={10} height={22} fill="var(--idle)" /><rect x={28} y={52} width={10} height={22} fill="var(--idle)" />
      <rect x={17} y={75} width={8} height={19} fill="var(--idle)" /><rect x={29} y={75} width={8} height={19} fill="var(--idle)" />
      <rect x={banda.x - 2} y={y - 2} width={banda.w + 4} height={4} fill="var(--accent-light)" />
    </svg>
  );
}

/** Guía «Cómo medirte»: consejos generales y cada medida con su silueta. */
function Guia({ abierta, enfoque, alCerrar }: { abierta: boolean; enfoque: string | null; alCerrar: () => void }) {
  const { montada, saliendo } = useSalida(abierta);
  if (!montada) return null;
  const lista = enfoque ? MEDIDAS_BASE.filter((m) => m.id === enfoque) : MEDIDAS_BASE;
  return (
    <div className={`capa c-scrim${saliendo ? ' saliendo' : ''}`} style={{ zIndex: 60 }} onClick={saliendo ? undefined : alCerrar}>
      <div className="c-actionsheet" role="dialog" aria-label="Cómo medirte" onClick={(e) => e.stopPropagation()}
        style={{ maxHeight: '88dvh', paddingBottom: 'calc(env(safe-area-inset-bottom) + 12px)' }}>
        <span className="c-actionsheet__grip" />
        <h2 className="subtitulo" style={{ fontSize: 28, paddingBottom: 8 }}>{enfoque ? lista[0]?.nombre : 'Cómo medirte'}</h2>
        <div style={{ overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 12 }}>
          {!enfoque ? (
            <ul style={{ margin: 0, paddingLeft: 18, color: 'var(--text)', fontSize: 15, lineHeight: 1.45, display: 'flex', flexDirection: 'column', gap: 4 }}>
              {CONSEJOS_MEDIR.map((c) => <li key={c}>{c}</li>)}
            </ul>
          ) : null}
          {lista.map((m) => (
            <div key={m.id} style={{ display: 'flex', gap: 14, alignItems: 'center', borderTop: '1px solid var(--hairline)', paddingTop: 10 }}>
              <Silueta def={m} />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {!enfoque ? <span style={{ color: 'var(--ink)', fontWeight: 500 }}>{m.nombre}</span> : null}
                <span style={{ color: 'var(--text)', fontSize: 15, lineHeight: 1.45 }}>{m.guia}</span>
              </div>
            </div>
          ))}
        </div>
        <button type="button" className="c-btn c-btn--secondary" style={{ marginTop: 10, flex: 'none' }} onClick={alCerrar}>Entendido</button>
      </div>
    </div>
  );
}

/** Hoja para elegir qué medidas usar, añadir las tuyas y medir los dos lados. */
function EditarMedidas({ abierta, config, alCambiar, alCerrar }: { abierta: boolean; config: ConfigMedidas; alCambiar: (c: ConfigMedidas) => void; alCerrar: () => void }) {
  const [nombre, setNombre] = useState('');
  const { montada, saliendo } = useSalida(abierta);
  if (!montada) return null;
  const alternar = (id: string, si: boolean) => {
    const orden = [...MEDIDAS_BASE.map((m) => m.id), ...config.propias.map((p) => p.id)];
    const activas = si ? orden.filter((x) => x === id || config.activas.includes(x)) : config.activas.filter((x) => x !== id);
    alCambiar({ ...config, activas });
  };
  const añadir = () => {
    const n = nombre.trim();
    if (!n) return;
    const id = idPropia(n);
    if (config.propias.some((p) => p.id === id) || MEDIDAS_BASE.some((m) => m.nombre.toLowerCase() === n.toLowerCase())) { setNombre(''); return; }
    alCambiar({ ...config, propias: [...config.propias, { id, nombre: n }], activas: [...config.activas, id] });
    setNombre('');
  };
  return (
    <div className={`capa c-scrim${saliendo ? ' saliendo' : ''}`} onClick={saliendo ? undefined : alCerrar}>
      <div className="c-actionsheet" role="dialog" aria-label="Editar medidas" onClick={(e) => e.stopPropagation()}
        style={{ maxHeight: '88dvh', paddingBottom: 'calc(env(safe-area-inset-bottom) + 12px)' }}>
        <span className="c-actionsheet__grip" />
        <h2 className="subtitulo" style={{ fontSize: 28, paddingBottom: 8 }}>Tus medidas</h2>
        <div style={{ overflowY: 'auto' }}>
          {MEDIDAS_BASE.map((m) => (
            <div key={m.id} className="c-row" style={{ gap: 16 }}>
              <span>{m.nombre}</span>
              <Interruptor etiqueta={m.nombre} activo={config.activas.includes(m.id)} alCambiar={(v) => alternar(m.id, v)} />
            </div>
          ))}
          {config.propias.map((p) => (
            <div key={p.id} className="c-row" style={{ gap: 16 }}>
              <span>{p.nombre} <span className="c-label">TUYA</span></span>
              <Interruptor etiqueta={p.nombre} activo={config.activas.includes(p.id)} alCambiar={(v) => alternar(p.id, v)} />
            </div>
          ))}
          <div className="c-row" style={{ gap: 16, padding: '10px 0' }}>
            <span style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>Medir los dos lados<span className="c-row__meta">BRAZO, ANTEBRAZO, MUSLO Y GEMELO</span></span>
            <Interruptor etiqueta="Medir los dos lados" activo={config.dosLados} alCambiar={(v) => alCambiar({ ...config, dosLados: v })} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', gap: 8, paddingTop: 12 }}>
            <input className="c-field" placeholder="Añadir medida, p. ej. Muñeca" value={nombre} onChange={(e) => setNombre(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') añadir(); }} style={{ textAlign: 'left', padding: '0 12px', fontWeight: 400, fontSize: 16 }} />
            <Boton variante="contorno" onClick={añadir}>Añadir</Boton>
          </div>
        </div>
        <button type="button" className="c-btn c-btn--secondary" style={{ marginTop: 12, flex: 'none' }} onClick={alCerrar}>Hecho</button>
      </div>
    </div>
  );
}
