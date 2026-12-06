import { useState, type ReactNode } from 'react';
import { useSalida } from './HojaAcciones.tsx';

/** Botón ⓘ pequeño que abre una explicación breve. */
export function Info({ titulo, children }: { titulo: string; children: ReactNode }) {
  const [abierto, setAbierto] = useState(false);
  const { montada, saliendo } = useSalida(abierto, 200);
  return (
    <>
      <button type="button" aria-label={`Qué es ${titulo}`} onClick={(e) => { e.stopPropagation(); setAbierto(true); }}
        style={{
          width: 22, height: 22, flex: 'none', borderRadius: '50%', border: '1px solid var(--line-strong)', background: 'none', padding: 0,
          color: 'var(--muted)', font: '500 12px/20px var(--font-mono)', cursor: 'pointer', verticalAlign: 'middle',
        }}>i</button>
      {montada ? (
        <div className={`capa capa--centro c-scrim${saliendo ? ' saliendo' : ''}`} onClick={() => setAbierto(false)}>
          <div className="c-dialog" role="dialog" aria-label={titulo} onClick={(e) => e.stopPropagation()}>
            <span className="c-empty__title" style={{ fontSize: 26 }}>{titulo}</span>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, color: 'var(--text)', fontSize: 15, lineHeight: 1.45 }}>{children}</div>
            <button type="button" className="c-btn c-btn--secondary" style={{ marginTop: 4 }} onClick={() => setAbierto(false)}>Entendido</button>
          </div>
        </div>
      ) : null}
    </>
  );
}

/** Aviso común: estos valores son orientativos. */
export function AvisoOrientativo() {
  return <p className="c-label" style={{ margin: 0, color: 'var(--accent-light)', lineHeight: 1.5 }}>VALOR ORIENTATIVO · NO ES TU 1RM REAL</p>;
}
