import { NavLink } from 'react-router';

const pestañas = [
  { a: '/', texto: 'INICIO' },
  { a: '/calendario', texto: 'CALENDARIO' },
  { a: '/progreso', texto: 'PROGRESO' },
  { a: '/mas', texto: 'MÁS' },
];

/**
 * TabBar: las cuatro secciones. La raya de la pestaña activa es una sola pieza que se desliza;
 * su posición la marca la variable CSS --progreso (0 a 3), que el marco actualiza al deslizar.
 */
export function BarraPestanas() {
  return (
    <nav className="c-tabbar" aria-label="Secciones">
      <span className="c-tabbar__raya" aria-hidden="true" />
      {pestañas.map((p) => (
        <NavLink key={p.a} to={p.a} end={p.a === '/'} replace className={({ isActive }) => `c-tab${isActive ? ' c-tab--active' : ''}`}>
          {p.texto}
        </NavLink>
      ))}
    </nav>
  );
}
