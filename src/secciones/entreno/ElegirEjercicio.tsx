import { useMemo, useState } from 'react';
import { useEjerciciosFilas } from '../../datos/index.ts';

/** Hoja con buscador para añadir o cambiar un ejercicio. */
interface Props {
  abierta: boolean;
  titulo: string;
  /** Si se indica, sugiere primero los de ese grupo (para «cambiar por otro»). */
  grupo?: string;
  alElegir: (ejercicioId: string) => void;
  alCerrar: () => void;
}

export function ElegirEjercicio({ abierta, titulo, grupo, alElegir, alCerrar }: Props) {
  const ejercicios = useEjerciciosFilas();
  const [texto, setTexto] = useState('');
  const lista = useMemo(() => {
    const q = normalizar(texto);
    const filtrados = ejercicios.filter((e) => (q ? normalizar(`${e.nombre} ${e.grupo}`).includes(q) : true));
    return grupo && !q ? [...filtrados.filter((e) => e.grupo === grupo), ...filtrados.filter((e) => e.grupo !== grupo)] : filtrados;
  }, [ejercicios, texto, grupo]);
  if (!abierta) return null;
  return (
    <div className="capa c-scrim" onClick={alCerrar}>
      <div className="c-actionsheet" role="dialog" aria-label={titulo} onClick={(e) => e.stopPropagation()} style={{ maxHeight: '80dvh' }}>
        <span className="c-actionsheet__grip" />
        <span className="c-label" style={{ paddingBottom: 8 }}>{titulo}</span>
        <input className="c-field" autoFocus placeholder="Buscar ejercicio o grupo" value={texto} onChange={(e) => setTexto(e.target.value)} style={{ textAlign: 'left', padding: '0 12px', fontWeight: 400, fontSize: 16 }} />
        <div style={{ overflowY: 'auto', marginTop: 8 }}>
          {lista.slice(0, 80).map((e) => (
            <button key={e.id} type="button" className="c-action" onClick={() => { alElegir(e.id); setTexto(''); }}>
              {e.nombre}<span className="c-label">{e.grupo.toUpperCase()}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

const normalizar = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
