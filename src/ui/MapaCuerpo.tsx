import type { EstadoObjetivo } from '../dominio/index.ts';

/**
 * BodyMap: figura geométrica de frente y espalda, un bloque por músculo.
 * `estados` va por id de músculo (los mismos que la base de datos).
 */
type Bloque = [x: number, y: number, ancho: number, alto: number, musculoId: number];

const FRENTE: Bloque[] = [
  [26, 42, 20, 18, 2], [94, 42, 20, 18, 2], // deltoides anterior
  [50, 42, 19, 26, 1], [71, 42, 19, 26, 1], // pectoral
  [54, 70, 32, 40, 16], // recto abdominal
  [28, 62, 16, 34, 10], [96, 62, 16, 34, 10], // bíceps
  [29, 98, 14, 38, 14], [97, 98, 14, 38, 14], // antebrazo (flexores)
  [48, 128, 20, 56, 20], [72, 128, 20, 56, 20], // cuádriceps
  [50, 188, 16, 50, 25], [74, 188, 16, 50, 25], // tibial
];
const ESPALDA: Bloque[] = [
  [56, 32, 28, 14, 7], // trapecio
  [26, 42, 20, 18, 4], [94, 42, 20, 18, 4], // deltoides posterior
  [50, 48, 40, 22, 8], // romboides
  [50, 72, 40, 38, 5], // dorsal
  [28, 62, 16, 34, 13], [96, 62, 16, 34, 13], // tríceps
  [29, 98, 14, 38, 15], [97, 98, 14, 38, 15], // antebrazo (extensores)
  [50, 112, 40, 24, 22], // glúteos
  [48, 138, 20, 46, 21], [72, 138, 20, 46, 21], // isquios
  [50, 188, 16, 50, 24], [74, 188, 16, 50, 24], // gemelos
];

/** Intensidad por músculo: «fuerte» = objetivo cumplido o trabajo directo; «suave» = en curso o indirecto. */
export type Intensidad = 'fuerte' | 'suave';

export function intensidadDeEstados(estados: Map<number, EstadoObjetivo>): Map<number, Intensidad> {
  const m = new Map<number, Intensidad>();
  for (const [id, e] of estados) if (e === 'cumplido') m.set(id, 'fuerte'); else if (e === 'en-curso') m.set(id, 'suave');
  return m;
}

const clase = (i?: Intensidad) => (i === 'fuerte' ? 'm-goal' : i === 'suave' ? 'm-prog' : 'm-idle');

interface PropsFigura {
  bloques: Bloque[];
  /** Ancho en píxeles (el alto va en proporción). Por defecto 140. */
  ancho?: number;
  intensidad: Map<number, Intensidad>;
  nombre: string;
  seleccionado?: number | null;
  alTocar?: (musculoId: number) => void;
}

function Figura({ bloques, intensidad, nombre, seleccionado, alTocar, ancho = 140 }: PropsFigura) {
  return (
    <div className="c-map__fig">
      <svg width={ancho} height={Math.round((ancho * 250) / 140)} viewBox="0 0 140 250" role="img" aria-label={`Cuerpo de ${nombre.toLowerCase()}`}>
        <circle cx="70" cy="18" r="13" className="m-idle" />
        {bloques.map(([x, y, w, h, m], i) => (
          <rect key={i} x={x} y={y} width={w} height={h} className={clase(intensidad.get(m))}
            stroke={seleccionado === m ? 'var(--ink)' : 'none'} strokeWidth={seleccionado === m ? 2 : 0}
            style={alTocar ? { cursor: 'pointer' } : undefined}
            onClick={alTocar ? (ev) => { ev.stopPropagation(); alTocar(m); } : undefined} />
        ))}
      </svg>
      <span className="c-label">{nombre}</span>
    </div>
  );
}

interface Props {
  intensidad: Map<number, Intensidad>;
  /** Textos de la leyenda para «fuerte» y «suave». */
  leyenda?: [string, string];
  seleccionado?: number | null;
  alTocar?: (musculoId: number) => void;
}

export function MapaCuerpo({ intensidad, leyenda = ['OBJETIVO', 'EN CURSO'], seleccionado, alTocar }: Props) {
  return (
    <>
      <div className="c-map">
        <Figura bloques={FRENTE} intensidad={intensidad} nombre="FRENTE" seleccionado={seleccionado} alTocar={alTocar} />
        <Figura bloques={ESPALDA} intensidad={intensidad} nombre="ESPALDA" seleccionado={seleccionado} alTocar={alTocar} />
      </div>
      <div className="c-legend c-label">
        <span><i style={{ background: 'var(--accent-light)' }} />{leyenda[0]}</span>
        <span><i style={{ background: 'var(--accent)' }} />{leyenda[1]}</span>
        <span><i style={{ background: 'var(--idle)', outline: '1px solid var(--line-strong)' }} />SIN SERIES</span>
      </div>
    </>
  );
}

/** Bloques de cada lado del cuerpo (también los usa la imagen para compartir). */
export const BLOQUES_CUERPO = { frente: FRENTE, espalda: ESPALDA };

/** Un solo lado del cuerpo, del tamaño que se pida (el resumen los pone uno encima del otro). */
export function FiguraCuerpo({ lado, intensidad, ancho, seleccionado, alTocar }: { lado: 'frente' | 'espalda'; intensidad: Map<number, Intensidad>; ancho?: number; seleccionado?: number | null; alTocar?: (musculoId: number) => void }) {
  return (
    <div className="c-map c-map--uno">
      <Figura bloques={lado === 'frente' ? FRENTE : ESPALDA} nombre={lado === 'frente' ? 'FRENTE' : 'ESPALDA'} intensidad={intensidad} ancho={ancho} seleccionado={seleccionado} alTocar={alTocar} />
    </div>
  );
}
