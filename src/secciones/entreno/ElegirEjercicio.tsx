import { useMemo, useState } from 'react';
import { useEjerciciosFilas } from '../../datos/index.ts';

/**
 * Hoja con buscador para elegir ejercicios.
 * - Varios (añadir): cada toque marca el ejercicio en azul con su número de orden (1, 2, 3…)
 *   y la lista sigue abierta; se añaden todos con el botón de abajo.
 * - Uno (cambiar por otro): el primer toque elige y cierra.
 */
interface Props {
  abierta: boolean;
  titulo: string;
  varios?: boolean;
  /** Si se indica, aparecen primero los de ese grupo. */
  grupo?: string;
  /** Ejercicios que ya están (se marcan como «YA ESTÁ»). */
  yaIncluidos?: string[];
  alElegir: (ejercicioIds: string[]) => void;
  alCerrar: () => void;
}

export function ElegirEjercicio({ abierta, titulo, varios = false, grupo, yaIncluidos = [], alElegir, alCerrar }: Props) {
  const ejercicios = useEjerciciosFilas();
  const [texto, setTexto] = useState('');
  const [elegidos, setElegidos] = useState<string[]>([]);

  const lista = useMemo(() => {
    const q = normalizar(texto);
    const filtrados = ejercicios.filter((e) => (q ? normalizar(`${e.nombre} ${e.grupo}`).includes(q) : true));
    return grupo && !q ? [...filtrados.filter((e) => e.grupo === grupo), ...filtrados.filter((e) => e.grupo !== grupo)] : filtrados;
  }, [ejercicios, texto, grupo]);

  if (!abierta) return null;

  const cerrar = () => { setTexto(''); setElegidos([]); alCerrar(); };
  const tocar = (id: string) => {
    if (!varios) { alElegir([id]); setTexto(''); return; }
    setElegidos((xs) => (xs.includes(id) ? xs.filter((x) => x !== id) : [...xs, id]));
  };
  const confirmar = () => { alElegir(elegidos); setTexto(''); setElegidos([]); };

  return (
    <div className="capa c-scrim" onClick={cerrar}>
      <div className="c-actionsheet" role="dialog" aria-label={titulo} onClick={(e) => e.stopPropagation()}
        style={{ height: '88dvh', paddingBottom: 'calc(env(safe-area-inset-bottom) + 12px)' }}>
        <span className="c-actionsheet__grip" />
        <div className="cabecera__fila" style={{ paddingBottom: 8 }}>
          <span className="c-label">{titulo}</span>
          <button type="button" className="c-label" onClick={cerrar} style={{ background: 'none', border: 0, padding: '8px 0', color: 'var(--muted)' }}>CERRAR ×</button>
        </div>
        <input className="c-field" placeholder="Buscar ejercicio o grupo" value={texto} onChange={(e) => setTexto(e.target.value)}
          style={{ textAlign: 'left', padding: '0 12px', fontWeight: 400, fontSize: 16, flex: 'none' }} />

        <div style={{ overflowY: 'auto', marginTop: 8, flex: 1, minHeight: 0 }}>
          {lista.map((e) => {
            const n = elegidos.indexOf(e.id) + 1;
            const ya = yaIncluidos.includes(e.id);
            return (
              <button key={e.id} type="button" onClick={() => tocar(e.id)} aria-pressed={n > 0}
                style={{
                  display: 'grid', gridTemplateColumns: '32px minmax(0, 1fr) auto', alignItems: 'center', gap: 10, width: '100%',
                  minHeight: 56, padding: '0 10px', border: 0, borderBottom: '1px solid var(--hairline)', textAlign: 'left', cursor: 'pointer',
                  background: n ? 'var(--accent)' : 'transparent', color: n ? 'var(--ground)' : 'var(--ink)',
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
          {lista.length === 0 ? <span className="c-empty__text" style={{ display: 'block', padding: 16 }}>Nada con «{texto}».</span> : null}
        </div>

        {varios ? (
          <button type="button" className="c-btn c-btn--accent" disabled={elegidos.length === 0} onClick={confirmar} style={{ marginTop: 10, flex: 'none' }}>
            {elegidos.length === 0 ? 'Toca los ejercicios en orden' : `Añadir ${elegidos.length} ${elegidos.length === 1 ? 'ejercicio' : 'ejercicios'}`}
          </button>
        ) : null}
      </div>
    </div>
  );
}

const normalizar = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
