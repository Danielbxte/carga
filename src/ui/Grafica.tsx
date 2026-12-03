/** Chart: línea por bloques de 7 días, con línea de objetivo opcional. */
interface Props {
  valores: number[];
  etiquetas?: [string, string];
  objetivo?: number;
  decimales?: number;
  descripcion: string;
  ancho?: number;
  alto?: number;
}

const numero = (d: number) => new Intl.NumberFormat('es-ES', { maximumFractionDigits: d });

export function Grafica({ valores, etiquetas, objetivo, decimales = 0, descripcion, ancho = 350, alto = 170 }: Props) {
  if (valores.length === 0) return null;
  const base = alto - 30;
  let bajo = Math.min(...valores, objetivo ?? Infinity);
  let alto2 = Math.max(...valores, objetivo ?? -Infinity);
  if (bajo === alto2) { bajo -= 1; alto2 += 1; }
  const margen = (alto2 - bajo) * 0.15;
  // Si nada es negativo, el eje no baja de 0
  const minimo = Math.min(...valores, objetivo ?? Infinity);
  bajo = minimo >= 0 ? Math.max(0, bajo - margen) : bajo - margen;
  alto2 += margen;
  const x = (i: number) => 34 + (i * (ancho - 40)) / Math.max(1, valores.length - 1);
  const y = (v: number) => base - ((v - bajo) / (alto2 - bajo)) * (base - 16);
  const linea = valores.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
  const f = numero(decimales).format;
  const ultimo = valores.length - 1;
  return (
    <svg className="c-chart" width="100%" viewBox={`0 0 ${ancho} ${alto}`} role="img" aria-label={descripcion}>
      {[16, (16 + base) / 2, base].map((yy) => <line key={yy} className="ch-grid" x1={34} x2={ancho - 4} y1={yy} y2={yy} />)}
      <text x={0} y={20}>{f(alto2)}</text>
      <text x={0} y={(16 + base) / 2 + 4}>{f((alto2 + bajo) / 2)}</text>
      <text x={0} y={base + 4}>{f(bajo)}</text>
      {objetivo !== undefined ? <line className="ch-goal" x1={34} x2={ancho - 4} y1={y(objetivo)} y2={y(objetivo)} /> : null}
      <path className="ch-area" d={`${linea} L${x(ultimo).toFixed(1)} ${base} L34 ${base} Z`} />
      <path className="ch-line" d={linea} />
      {valores.length <= 26
        ? valores.map((v, i) => <circle key={i} className={i === ultimo ? 'ch-last' : 'ch-dot'} cx={x(i)} cy={y(v)} r={i === ultimo ? 4.5 : 2.5} />)
        : <circle className="ch-last" cx={x(ultimo)} cy={y(valores[ultimo])} r={4.5} />}
      {etiquetas ? (<><text x={34} y={alto - 6}>{etiquetas[0]}</text><text x={ancho - 4} y={alto - 6} textAnchor="end">{etiquetas[1]}</text></>) : null}
    </svg>
  );
}
