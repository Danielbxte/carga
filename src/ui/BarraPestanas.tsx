import { NavLink } from 'react-router';

const pestañas = [
  { a: '/', texto: 'INICIO' },
  { a: '/calendario', texto: 'CALENDARIO' },
  { a: '/progreso', texto: 'PROGRESO' },
  { a: '/mas', texto: 'MÁS' },
];

/** TabBar: las cuatro secciones. No aparece durante el entreno. */
export function BarraPestanas() {
  return (
    <nav className="c-tabbar" aria-label="Secciones">
      {pestañas.map((p) => (
        <NavLink key={p.a} to={p.a} end={p.a === '/'} className={({ isActive }) => `c-tab${isActive ? ' c-tab--active' : ''}`}>
          {p.texto}
        </NavLink>
      ))}
    </nav>
  );
}
