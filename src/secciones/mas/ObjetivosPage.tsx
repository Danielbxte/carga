import { useLiveQuery } from 'dexie-react-hooks';
import { Boton, Cabecera, Selector, Titulo } from '../../ui/index.ts';
import { cambiarPerfil, db, useMusculos, useObjetivosPersonalizados, usePerfil } from '../../datos/index.ts';
import { fijarObjetivo, quitarObjetivo, quitarTodosLosObjetivos } from './acciones.ts';

/** Objetivo de series semanales: uno general y, si quieres, uno propio por músculo. */
export function ObjetivosPage() {
  const perfil = usePerfil();
  const musculos = useMusculos();
  const personalizados = useObjetivosPersonalizados();
  const filas = useLiveQuery(() => db.objetivos_musculo.toArray(), []) ?? [];
  const general = perfil.objetivo_series;

  return (
    <div className="pantalla">
      <Cabecera izquierda="MÁS" volverA="/mas" derecha="SERIES SEMANALES"><Titulo>Objetivo de series</Titulo></Cabecera>
      <div className="pantalla__contenido">
        <div className="c-row" style={{ borderTop: '1px solid var(--hairline)' }}>
          <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span>Objetivo general</span>
            <span className="c-row__meta">PARA TODOS LOS MÚSCULOS SIN PERSONALIZAR</span>
          </span>
          <Selector etiqueta="objetivo general" valor={general} min={0} max={30} alCambiar={(v) => void cambiarPerfil(perfil, { objetivo_series: v })} />
        </div>
        <Boton variante="contorno" disabled={personalizados.size === 0} onClick={() => void quitarTodosLosObjetivos(filas)}>
          {personalizados.size ? `APLICAR ${general} A TODOS (QUITA ${personalizados.size} PERSONALIZADOS)` : 'TODOS SIGUEN EL GENERAL'}
        </Boton>

        <span className="c-label">POR MÚSCULO · TOCA ↺ PARA VOLVER AL GENERAL</span>
        <div>
          {musculos.map((m) => {
            const propio = personalizados.get(m.id);
            return (
              <div key={m.id} className="c-row" style={{ gap: 8 }}>
                <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                  <span>{m.nombre}</span>
                  <span className="c-row__meta" style={{ color: propio !== undefined ? 'var(--accent-light)' : undefined }}>{propio !== undefined ? 'PERSONALIZADO' : 'GENERAL'}</span>
                </span>
                <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  {propio !== undefined ? <button type="button" aria-label={`Volver al general en ${m.nombre}`} onClick={() => void quitarObjetivo(m.id)} style={{ width: 36, height: 44, background: 'none', border: 0, color: 'var(--muted)', fontSize: 18 }}>↺</button> : null}
                  <Selector etiqueta={`objetivo de ${m.nombre}`} valor={propio ?? general} min={0} max={30} alCambiar={(v) => void fijarObjetivo(m.id, v)} />
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
