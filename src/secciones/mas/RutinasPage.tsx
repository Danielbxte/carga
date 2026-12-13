import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Boton, Cabecera, FilaRutina, Titulo, Vacio } from '../../ui/index.ts';
import { PREDEFINIDAS, useBorrador, useEntrenos, usePerfil, useRutinas, type Predefinida } from '../../datos/index.ts';
import { crearRutina } from '../inicio/acciones.ts';
import { copiarPredefinida, iniciarPredefinida } from '../entreno/acciones.ts';
import { VistaPredefinida } from '../inicio/VistaPredefinida.tsx';

/** Rutinas (desde Más): tus rutinas para crearlas y editarlas, y las predefinidas para copiarlas o empezarlas. */
export function RutinasPage() {
  const navegar = useNavigate();
  const rutinas = useRutinas();
  const perfil = usePerfil();
  const entrenos = useEntrenos();
  const borrador = useBorrador();
  const [predefinida, setPredefinida] = useState<Predefinida | null>(null);
  const predefinidas = perfil.mostrar_predefinidas === false ? [] : PREDEFINIDAS;

  const nueva = async () => navegar(`/rutina/${await crearRutina()}`);
  const empezar = async (p: Predefinida) => { if (entrenos && !borrador) await iniciarPredefinida(p, entrenos); navegar('/entreno'); };

  return (
    <div className="pantalla">
      <Cabecera izquierda="MÁS" volverA="/mas"
        derecha={<span style={{ display: 'flex', gap: 18 }}>
          <button type="button" className="c-label" onClick={() => navegar('/mas/importar')} style={{ background: 'none', border: 0, padding: '12px 0', color: 'var(--ground)', cursor: 'pointer' }}>IMPORTAR</button>
          <button type="button" className="c-label" onClick={() => void nueva()} style={{ background: 'none', border: 0, padding: '12px 0', color: 'var(--ground)', cursor: 'pointer' }}>+ NUEVA</button>
        </span>}>
        <Titulo>Rutinas</Titulo>
      </Cabecera>
      <div className="pantalla__contenido">
        <section>
          <span className="c-label" style={{ display: 'block', paddingBottom: 4 }}>TUS RUTINAS</span>
          {rutinas.length === 0 ? (
            <Vacio seccion="RUTINAS" titulo="Aún no tienes rutinas" texto="Crea una con sus ejercicios; las series y pesos se recuerdan solos de una vez a otra."
              accion={<Boton variante="principal" onClick={() => void nueva()}>Crear rutina</Boton>} />
          ) : (
            rutinas.map((r) => <FilaRutina key={r.id} nombre={r.nombre} a={`/rutina/${r.id}`} />)
          )}
        </section>

        {predefinidas.length ? (
          <section>
            <span className="c-label" style={{ display: 'block', paddingBottom: 4 }}>PREDEFINIDAS · TÓCALA PARA COPIARLA O EMPEZARLA</span>
            {predefinidas.map((p) => (
              <button key={p.id} type="button" className="c-routine" onClick={() => setPredefinida(p)}
                style={{ width: '100%', background: 'none', border: 0, borderBottom: '1px solid var(--hairline)', cursor: 'pointer', textAlign: 'left' }}>
                <span className="c-routine__name" style={{ color: 'var(--muted)' }}>{p.nombre}</span>
                <span className="c-label">{p.ejercicios.length} EJ. →</span>
              </button>
            ))}
          </section>
        ) : null}
      </div>

      <VistaPredefinida rutina={predefinida} alCerrar={() => setPredefinida(null)}
        alEmpezar={() => { const p = predefinida; setPredefinida(null); if (p) void empezar(p); }}
        alCopiar={async () => { const p = predefinida; setPredefinida(null); if (p) navegar(`/rutina/${await copiarPredefinida(p)}`); }} />
    </div>
  );
}
