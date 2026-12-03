import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { Cabecera, Titulo } from '../../ui/index.ts';
import { useEjerciciosFilas, useMusculos } from '../../datos/index.ts';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../datos/index.ts';
import { GRUPOS } from './acciones.ts';

const normalizar = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();

/** Biblioteca: buscador, filtro por grupo y lista de tus ejercicios. */
export function BibliotecaPage() {
  const ejercicios = useEjerciciosFilas();
  const musculos = useMusculos();
  const relaciones = useLiveQuery(async () => (await db.ejercicio_musculos.toArray()).filter((r) => !r.borrado), []) ?? [];
  const [grupo, setGrupo] = useState<string | null>(null);
  const [texto, setTexto] = useState('');

  const filas = useMemo(() => {
    const nombre = new Map<number, string>(musculos.map((m) => [m.id, m.nombre]));
    const porEjercicio = new Map<string, { principal: string; secundarios: string[] }>();
    for (const r of relaciones) {
      const x = porEjercicio.get(r.ejercicio_id) ?? { principal: '', secundarios: [] };
      if (r.rol === 'principal') x.principal = nombre.get(r.musculo_id) ?? '';
      else x.secundarios.push(nombre.get(r.musculo_id) ?? '');
      porEjercicio.set(r.ejercicio_id, x);
    }
    const q = normalizar(texto);
    return ejercicios
      .filter((e) => !grupo || e.grupo === grupo)
      .map((e) => ({ e, m: porEjercicio.get(e.id) }))
      .filter(({ e, m }) => !q || normalizar(`${e.nombre} ${m?.principal ?? ''} ${m?.secundarios.join(' ') ?? ''}`).includes(q));
  }, [ejercicios, musculos, relaciones, grupo, texto]);

  return (
    <div className="pantalla">
      <Cabecera izquierda="MÁS" volverA="/mas" derecha={<Link to="/mas/ejercicio/nuevo" className="c-label" style={{ color: 'var(--ground)', textDecoration: 'none', padding: '12px 0' }}>+ NUEVO</Link>}>
        <Titulo>Biblioteca</Titulo>
        <input className="c-field" placeholder="Buscar ejercicio o músculo" value={texto} onChange={(e) => setTexto(e.target.value)} style={{ textAlign: 'left', padding: '0 12px', fontWeight: 400 }} />
      </Cabecera>
      <div className="pantalla__contenido">
        <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 2 }}>
          {[null, ...GRUPOS].map((g) => (
            <button key={g ?? 'todos'} type="button" className={`c-btn ${grupo === g ? 'c-btn--accent' : 'c-btn--outline'}`} aria-pressed={grupo === g}
              onClick={() => setGrupo(g)} style={{ minHeight: 36, padding: '0 10px', fontSize: 12, flex: 'none' }}>{(g ?? 'Todos').toUpperCase()}</button>
          ))}
        </div>
        <span className="c-label">{filas.length} EJERCICIOS</span>
        <div>
          {filas.map(({ e, m }) => (
            <Link key={e.id} to={`/mas/ejercicio/${e.id}`} className="c-row" style={{ alignItems: 'flex-start', padding: '10px 0' }}>
              <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                <span>{e.nombre}</span>
                <span className="c-row__meta" style={{ textAlign: 'left' }}>{m?.principal.toUpperCase() ?? '—'}{m?.secundarios.length ? ` · ${m.secundarios.join(', ').toUpperCase()}` : ''}</span>
              </span>
              <span className="c-label" style={{ flex: 'none', color: e.catalogo_id == null ? 'var(--accent-light)' : undefined }}>{e.catalogo_id == null ? 'PROPIO · ' : ''}{e.grupo.toUpperCase()} →</span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
