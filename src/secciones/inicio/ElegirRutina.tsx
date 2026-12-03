import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Predefinida, type Rutina } from '../../datos/index.ts';

/** Hoja para elegir qué entreno empezar: tus rutinas o uno libre. */
interface Props {
  abierta: boolean;
  rutinas: Rutina[];
  alElegir: (rutinaId: string | null) => void;
  /** Vacío si están ocultas en ajustes. */
  predefinidas: Predefinida[];
  alElegirPredefinida: (p: Predefinida) => void;
  alCrear: () => void;
  alCerrar: () => void;
}

export function ElegirRutina({ abierta, rutinas, alElegir, predefinidas, alElegirPredefinida, alCrear, alCerrar }: Props) {
  const cuentas = useLiveQuery(async () => {
    const m = new Map<string, number>();
    for (const l of await db.rutina_ejercicios.toArray()) if (!l.borrado) m.set(l.rutina_id, (m.get(l.rutina_id) ?? 0) + 1);
    return m;
  }, []);
  if (!abierta) return null;
  return (
    <div className="capa c-scrim" onClick={alCerrar}>
      <div className="c-actionsheet" role="dialog" aria-label="Elegir entrenamiento" onClick={(e) => e.stopPropagation()}
        style={{ maxHeight: '80dvh', paddingBottom: 'calc(env(safe-area-inset-bottom) + 12px)' }}>
        <span className="c-actionsheet__grip" />
        <span className="c-label" style={{ paddingBottom: 6 }}>¿QUÉ TOCA HOY?</span>
        <div style={{ overflowY: 'auto', minHeight: 0 }}>
          {rutinas.map((r) => {
            const n = cuentas?.get(r.id) ?? 0;
            return (
              <button key={r.id} type="button" className="c-action" disabled={n === 0} onClick={() => alElegir(r.id)} style={{ opacity: n === 0 ? 0.45 : 1 }}>
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.nombre}</span>
                <span className="c-label">{n ? `${n} ${n === 1 ? 'EJERCICIO' : 'EJERCICIOS'} →` : 'VACÍA'}</span>
              </button>
            );
          })}
          {predefinidas.length ? (
            <>
              <span className="c-label" style={{ display: 'block', padding: '14px 0 4px' }}>PREDEFINIDAS</span>
              {predefinidas.map((p) => (
                <button key={p.id} type="button" className="c-action" onClick={() => alElegirPredefinida(p)}>
                  {p.nombre}<span className="c-label">{p.ejercicios.length} EJERCICIOS →</span>
                </button>
              ))}
              <span style={{ display: 'block', height: 10 }} />
            </>
          ) : null}
          <button type="button" className="c-action" onClick={() => alElegir(null)}>
            Entrenamiento libre<span className="c-label">AÑADES SOBRE LA MARCHA →</span>
          </button>
          <button type="button" className="c-action" onClick={alCrear} style={{ color: 'var(--accent-light)' }}>
            + Nueva rutina<span className="c-label" />
          </button>
        </div>
        <button type="button" className="c-btn c-btn--secondary" style={{ marginTop: 10 }} onClick={alCerrar}>Cancelar</button>
      </div>
    </div>
  );
}
