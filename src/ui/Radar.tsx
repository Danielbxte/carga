/**
 * Radar de series por músculo frente al objetivo. El anillo exterior es 1,5 × el objetivo
 * y el intermedio marca el objetivo. Las etiquetas van en HTML para que no se corten.
 */
interface Punto { nombre: string; series: number; objetivo: number }

const numero = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 });
const CX = 175, CY = 160, R = 86;

export function Radar({ puntos }: { puntos: Punto[] }) {
  if (puntos.length < 3) return <span className="c-empty__text">Elige al menos tres músculos para el gráfico.</span>;
  const n = puntos.length;
  const pt = (i: number, r: number): [number, number] => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    return [CX + r * Math.cos(a), CY + r * Math.sin(a)];
  };
  const poligono = (f: (p: Punto) => number) => puntos.map((p, i) => pt(i, f(p)).map((v) => v.toFixed(1)).join(',')).join(' ');
  const anillos = [0.5, 1, 1.5].map((k) => puntos.map((_, i) => { const [x, y] = pt(i, (R * k) / 1.5); return `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`; }).join(' ') + ' Z');
  return (
    <div style={{ position: 'relative', width: '100%', maxWidth: 350, margin: '0 auto', aspectRatio: '350 / 320' }}>
      <svg viewBox="0 0 350 320" width="100%" height="100%" role="img" aria-label={`Series de la semana: ${puntos.map((p) => `${p.nombre} ${numero.format(p.series)} de ${p.objetivo}`).join(', ')}`}>
        <path d={anillos.join(' ')} fill="none" stroke="var(--hairline)" />
        <path d={puntos.map((_, i) => { const [x, y] = pt(i, R); return `M${CX} ${CY} L${x.toFixed(1)} ${y.toFixed(1)}`; }).join(' ')} stroke="var(--hairline)" />
        <polygon points={poligono(() => R / 1.5)} fill="none" stroke="var(--muted)" strokeDasharray="3 3" />
        <polygon points={poligono((p) => (Math.min(p.objetivo > 0 ? p.series / p.objetivo : 0, 1.5) * R) / 1.5)} fill="var(--accent)" fillOpacity={0.25} stroke="var(--accent)" strokeWidth={2} />
      </svg>
      {puntos.map((p, i) => {
        const [lx, ly] = pt(i, R + 24);
        const dx = lx - CX, dy = ly - CY;
        const hx = Math.abs(dx) < 10 ? '-50%' : dx > 0 ? '-10%' : '-90%';
        const hy = Math.abs(dy) < 10 ? '-50%' : dy > 0 ? '-20%' : '-80%';
        const color = p.series >= p.objetivo && p.objetivo > 0 ? 'var(--accent-light)' : p.series === 0 ? 'var(--drop)' : 'var(--muted)';
        return (
          <span key={p.nombre} aria-hidden="true" style={{ position: 'absolute', left: `${(lx / 350) * 100}%`, top: `${(ly / 320) * 100}%`, transform: `translate(${hx}, ${hy})`, display: 'flex', flexDirection: 'column', alignItems: 'center', whiteSpace: 'nowrap' }}>
            <span className="c-label" style={{ color: 'var(--ink)' }}>{corto(p.nombre)}</span>
            <span className="c-label" style={{ color }}>{numero.format(p.series)}/{p.objetivo}</span>
          </span>
        );
      })}
    </div>
  );
}

const CORTOS: Record<string, string> = {
  'Deltoides anterior': 'DELT. ANT.', 'Deltoides lateral': 'DELT. LAT.', 'Deltoides posterior': 'DELT. POST.', 'Erectores espinales': 'ERECT.',
  'Flexores de muñeca': 'FLEX. MUÑ.', 'Extensores de muñeca': 'EXT. MUÑ.', 'Recto abdominal': 'ABDOMEN', 'Serrato anterior': 'SERRATO',
  'Flexores de cadera': 'FLEX. CAD.', 'Tibial anterior': 'TIBIAL', 'Dorsal ancho': 'DORSAL', 'Redondo mayor': 'RED. MAYOR', Braquiorradial: 'BRAQUIORR.',
};
const corto = (n: string) => CORTOS[n] ?? n.toUpperCase();
