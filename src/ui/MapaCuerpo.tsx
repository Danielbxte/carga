import type { EstadoObjetivo } from '../dominio/index.ts';

/**
 * BodyMap: figura geométrica de frente y espalda, un bloque por músculo.
 * `estados` va por id de músculo (los mismos que la base de datos).
 */
type Bloque = [x: number, y: number, ancho: number, alto: number, musculoId: number];

const FRENTE: Bloque[] = [
  [30, 42, 18, 18, 2], [92, 42, 18, 18, 2], // deltoides anterior
  [50, 42, 19, 26, 1], [71, 42, 19, 26, 1], // pectoral
  [54, 70, 32, 40, 16], // recto abdominal
  [26, 62, 16, 34, 10], [98, 62, 16, 34, 10], // bíceps
  [22, 98, 14, 38, 14], [104, 98, 14, 38, 14], // antebrazo (flexores)
  [48, 128, 20, 56, 20], [72, 128, 20, 56, 20], // cuádriceps
  [50, 188, 16, 50, 25], [74, 188, 16, 50, 25], // tibial
];
const ESPALDA: Bloque[] = [
  [56, 32, 28, 14, 7], // trapecio
  [30, 42, 18, 18, 4], [92, 42, 18, 18, 4], // deltoides posterior
  [50, 48, 40, 22, 8], // romboides
  [50, 72, 40, 38, 5], // dorsal
  [26, 62, 16, 34, 13], [98, 62, 16, 34, 13], // tríceps
  [22, 98, 14, 38, 15], [104, 98, 14, 38, 15], // antebrazo (extensores)
  [50, 112, 40, 24, 22], // glúteos
  [48, 138, 20, 46, 21], [72, 138, 20, 46, 21], // isquios
  [50, 188, 16, 50, 24], [74, 188, 16, 50, 24], // gemelos
];

const clase = (e?: EstadoObjetivo) => (e === 'cumplido' ? 'm-goal' : e === 'en-curso' ? 'm-prog' : 'm-idle');

function Figura({ bloques, estados, nombre }: { bloques: Bloque[]; estados: Map<number, EstadoObjetivo>; nombre: string }) {
  return (
    <div className="c-map__fig">
      <svg width="140" height="250" viewBox="0 0 140 250" role="img" aria-label={`Cuerpo de ${nombre.toLowerCase()} con las series de la semana`}>
        <circle cx="70" cy="18" r="13" className="m-idle" />
        {bloques.map(([x, y, w, h, m], i) => <rect key={i} x={x} y={y} width={w} height={h} className={clase(estados.get(m))} />)}
      </svg>
      <span className="c-label">{nombre}</span>
    </div>
  );
}

export function MapaCuerpo({ estados }: { estados: Map<number, EstadoObjetivo> }) {
  return (
    <>
      <div className="c-map">
        <Figura bloques={FRENTE} estados={estados} nombre="FRENTE" />
        <Figura bloques={ESPALDA} estados={estados} nombre="ESPALDA" />
      </div>
      <div className="c-legend c-label">
        <span><i style={{ background: 'var(--accent)' }} />OBJETIVO</span>
        <span><i style={{ background: 'var(--accent-deep)' }} />EN CURSO</span>
        <span><i style={{ background: 'var(--idle)', outline: '1px solid var(--line-strong)' }} />SIN SERIES</span>
      </div>
    </>
  );
}
