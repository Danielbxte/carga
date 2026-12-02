import { useEffect, type ReactNode } from 'react';

/** ActionSheet: menú ⋮ que sube desde abajo sobre un velo. */
export interface Accion {
  texto: string;
  signo?: string;
  peligro?: boolean;
  /** En gris y sin poder pulsarse (con el motivo en `signo`). */
  desactivada?: boolean;
  alPulsar: () => void;
}

interface Props {
  abierta: boolean;
  titulo: string;
  acciones: Accion[];
  alCerrar: () => void;
}

export function HojaAcciones({ abierta, titulo, acciones, alCerrar }: Props) {
  useCerrarConEscape(abierta, alCerrar);
  if (!abierta) return null;
  return (
    <div className="capa c-scrim" onClick={alCerrar}>
      <div className="c-actionsheet" role="dialog" aria-label={titulo} onClick={(e) => e.stopPropagation()}>
        <span className="c-actionsheet__grip" />
        <span className="c-label" style={{ paddingBottom: 6 }}>{titulo}</span>
        {acciones.map((a) => (
          <button key={a.texto} type="button" className={`c-action${a.peligro ? ' c-action--danger' : ''}`} onClick={a.alPulsar}
            disabled={a.desactivada} style={a.desactivada ? { color: 'var(--muted)', opacity: 0.5, cursor: 'default' } : undefined}>
            {a.texto}
            <span className="c-label" style={{ color: a.peligro ? 'var(--drop)' : undefined }}>{a.signo ?? ''}</span>
          </button>
        ))}
        <button type="button" className="c-btn c-btn--secondary" style={{ marginTop: 10 }} onClick={alCerrar}>Cancelar</button>
      </div>
    </div>
  );
}

/** Diálogo de confirmación para acciones destructivas. */
interface PropsDialogo {
  abierto: boolean;
  titulo: string;
  texto: string;
  confirmar: string;
  alConfirmar: () => void;
  alCancelar: () => void;
  children?: ReactNode;
}

export function Dialogo({ abierto, titulo, texto, confirmar, alConfirmar, alCancelar }: PropsDialogo) {
  useCerrarConEscape(abierto, alCancelar);
  if (!abierto) return null;
  return (
    <div className="capa capa--centro c-scrim">
      <div className="c-dialog" role="alertdialog" aria-label={titulo}>
        <span className="c-empty__title" style={{ fontSize: 28 }}>{titulo}</span>
        <span className="c-empty__text">{texto}</span>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8, marginTop: 4 }}>
          <button type="button" className="c-btn c-btn--secondary" onClick={alCancelar}>Cancelar</button>
          <button type="button" className="c-btn c-btn--outline" style={{ color: 'var(--drop)', borderColor: 'var(--drop)' }} onClick={alConfirmar}>{confirmar}</button>
        </div>
      </div>
    </div>
  );
}

function useCerrarConEscape(activo: boolean, alCerrar: () => void) {
  useEffect(() => {
    if (!activo) return;
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape') alCerrar(); };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [activo, alCerrar]);
}
