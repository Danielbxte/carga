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
  // Eje con valores redondos (1, 2, 2,5, 5 o 10 por potencia de diez), sin bajar de 0 si nada es negativo
  let bajo = Math.min(...valores, objetivo ?? Infinity);
  let alto2 = Math.max(...valores, objetivo ?? -Infinity);
  if (bajo === alto2) { bajo -= 1; alto2 += 1; }
  const crudo = (alto2 - bajo) / 3;
  const potencia = 10 ** Math.floor(Math.log10(crudo));
  const paso = [1, 2, 2.5, 5, 10].map((m) => m * potencia).find((p) => p >= crudo) ?? 10 * potencia;
  bajo = Math.floor(bajo / paso) * paso;
  if (Math.min(...valores) >= 0) bajo = Math.max(0, bajo);
  alto2 = Math.ceil(alto2 / paso) * paso;
  if (alto2 === bajo) alto2 = bajo + paso;
  const marcas: number[] = [];
  for (let v = bajo; v <= alto2 + paso / 1000; v += paso) marcas.push(Math.round(v * 1000) / 1000);
  const x = (i: number) => 34 + (i * (ancho - 40)) / Math.max(1, valores.length - 1);
  const y = (v: number) => base - ((v - bajo) / (alto2 - bajo)) * (base - 16);
  const linea = valores.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
  const f = numero(paso < 1 ? Math.max(decimales, 1) : 0).format;
  const ultimo = valores.length - 1;
  return (
    <svg className="c-chart" width="100%" viewBox={`0 0 ${ancho} ${alto}`} role="img" aria-label={descripcion}>
      {marcas.map((m) => <line key={`l${m}`} className="ch-grid" x1={34} x2={ancho - 4} y1={y(m)} y2={y(m)} />)}
      {marcas.map((m) => <text key={`t${m}`} x={0} y={y(m) + 4}>{f(m)}</text>)}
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
