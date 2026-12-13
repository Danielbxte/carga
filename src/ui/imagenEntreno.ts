import { BLOQUES_CUERPO, type Intensidad } from './MapaCuerpo.tsx';

/**
 * Imagen para compartir un entreno (formato historia, 1080×1920).
 * Se dibuja en un canvas a mano para no depender de nada externo: degradado de la app,
 * nombre grande, cifras con su cambio, el cuerpo de frente y de espalda, la lista de ejercicios
 * y el logo en blanco abajo a la izquierda.
 */
export interface DatosImagen {
  /** «SÁBADO 13 DIC». */
  fecha: string;
  /** «SEM 50 · 2026». */
  semana: string;
  nombre: string;
  duracion: string;
  series: number;
  reps: number;
  /** Ya en la unidad elegida. */
  tonelaje: number;
  /** «KG MOVIDOS» o «LB MOVIDAS». */
  etiquetaTonelaje: string;
  /** Diferencias frente a la sesión anterior de la misma rutina; null si no hay. */
  cambios: { series: number; reps: number; tonelaje: number } | null;
  /** «FRENTE A TU ÚLTIMA SESIÓN DE PIERNA · 6 DIC». */
  frenteA: string | null;
  intensidad: Map<number, Intensidad>;
  ejercicios: { nombre: string; series: number; /** En vez de «N series» (cardio: «25 min»). */ detalle?: string; flecha: 'sube' | 'baja' | 'igual' | 'nuevo'; record: boolean }[];
}

const ANCHO = 1080, ALTO = 1920;
const C = { ink: '#e9eefd', text: '#cfd7ea', muted: '#8a94ad', ghost: '#566079', al: '#5183f6', accent: '#0b3cb4', noche: '#00134b', ground: '#020306', idle: '#161a25', sube: '#8fb1ff' };
const COND = '"Archivo", "Arial Narrow", sans-serif';
const BODY = '"Inter Tight", "Helvetica Neue", Arial, sans-serif';
const MONO = '"JetBrains Mono", ui-monospace, monospace';
const miles = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 0 });

function cargarImagen(src: string): Promise<HTMLImageElement | null> {
  return new Promise((ok) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => ok(null);
    img.src = src;
  });
}

/** Texto con espaciado entre letras (el canvas de Safari no siempre tiene letterSpacing). */
function textoEspaciado(ctx: CanvasRenderingContext2D, texto: string, x: number, y: number, espacio: number, alinear: 'left' | 'right' = 'left') {
  const anchos = [...texto].map((c) => ctx.measureText(c).width);
  const total = anchos.reduce((a, b) => a + b, 0) + espacio * Math.max(0, anchos.length - 1);
  let cx = alinear === 'right' ? x - total : x;
  ctx.textAlign = 'left';
  [...texto].forEach((c, i) => { ctx.fillText(c, cx, y); cx += anchos[i] + espacio; });
  return total;
}

function anchoEspaciado(ctx: CanvasRenderingContext2D, texto: string, espacio: number) {
  return [...texto].reduce((a, c) => a + ctx.measureText(c).width, 0) + espacio * Math.max(0, [...texto].length - 1);
}

/** Recorta con «…» hasta que quepa. */
function recortar(ctx: CanvasRenderingContext2D, texto: string, max: number) {
  if (ctx.measureText(texto).width <= max) return texto;
  let t = texto;
  while (t.length > 1 && ctx.measureText(t + '…').width > max) t = t.slice(0, -1);
  return t.trimEnd() + '…';
}

/** Letra condensada (Archivo al 75 %). Si el navegador no sabe estrecharla, se comprime a mano. */
function condensada(ctx: CanvasRenderingContext2D, px: number): number {
  const c = ctx as CanvasRenderingContext2D & { fontStretch?: string };
  ctx.font = `800 ${px}px ${COND}`;
  if ('fontStretch' in c) { c.fontStretch = 'condensed'; return 1; }
  return 0.78;
}

function dibujarCondensado(ctx: CanvasRenderingContext2D, texto: string, x: number, y: number, px: number, alinear: 'left' | 'right' = 'left') {
  const escala = condensada(ctx, px);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(escala, 1);
  ctx.textAlign = alinear;
  ctx.fillText(texto, 0, 0);
  ctx.restore();
  const c = ctx as CanvasRenderingContext2D & { fontStretch?: string };
  const ancho = ctx.measureText(texto).width * escala;
  if ('fontStretch' in c) c.fontStretch = 'normal';
  return ancho;
}

function anchoCondensado(ctx: CanvasRenderingContext2D, texto: string, px: number) {
  const escala = condensada(ctx, px);
  const a = ctx.measureText(texto).width * escala;
  const c = ctx as CanvasRenderingContext2D & { fontStretch?: string };
  if ('fontStretch' in c) c.fontStretch = 'normal';
  return a;
}

function cuerpo(ctx: CanvasRenderingContext2D, lado: 'frente' | 'espalda', intensidad: Map<number, Intensidad>, x: number, y: number, ancho: number) {
  const k = ancho / 140;
  ctx.fillStyle = C.idle;
  ctx.beginPath(); ctx.arc(x + 70 * k, y + 18 * k, 13 * k, 0, Math.PI * 2); ctx.fill();
  for (const [bx, by, w, h, m] of BLOQUES_CUERPO[lado]) {
    const i = intensidad.get(m);
    ctx.fillStyle = i === 'fuerte' ? C.al : i === 'suave' ? C.accent : C.idle;
    ctx.fillRect(x + bx * k, y + by * k, w * k, h * k);
  }
}

const signo = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '');

export async function dibujarImagenEntreno(d: DatosImagen): Promise<Blob> {
  try {
    await Promise.all([
      document.fonts.load(`800 100px "Archivo"`), document.fonts.load(`condensed 800 100px "Archivo"`),
      document.fonts.load(`500 40px "Inter Tight"`), document.fonts.load(`400 30px "JetBrains Mono"`),
    ]);
  } catch { /* sin fuentes se dibuja con las del sistema */ }
  const logo = await cargarImagen(`${import.meta.env.BASE_URL}logo-blanco.png`);

  const lienzo = document.createElement('canvas');
  lienzo.width = ANCHO; lienzo.height = ALTO;
  const ctx = lienzo.getContext('2d')!;
  ctx.textBaseline = 'alphabetic';

  const fondo = ctx.createLinearGradient(0, 0, 0, ALTO);
  fondo.addColorStop(0, '#e9eefd'); fondo.addColorStop(0.18, '#5183f6'); fondo.addColorStop(0.38, '#0b3cb4');
  fondo.addColorStop(0.58, '#00134b'); fondo.addColorStop(0.76, '#020306'); fondo.addColorStop(1, '#020306');
  ctx.fillStyle = fondo; ctx.fillRect(0, 0, ANCHO, ALTO);

  const X = 72, DER = ANCHO - 72, UTIL = DER - X;

  // Arriba: marca y semana
  ctx.font = `400 30px ${MONO}`; ctx.fillStyle = C.noche;
  textoEspaciado(ctx, '//// CARGA', X, 108, 3);
  textoEspaciado(ctx, d.semana, DER, 108, 3, 'right');

  // Fecha y nombre
  ctx.font = `400 31px ${MONO}`; ctx.fillStyle = C.noche;
  textoEspaciado(ctx, d.fecha, X, 206, 3.2);
  let tam = 240;
  const nombre = d.nombre.toUpperCase();
  while (tam > 110 && anchoCondensado(ctx, nombre, tam) > UTIL) tam -= 6;
  ctx.fillStyle = C.ink;
  let n = nombre;
  if (anchoCondensado(ctx, n, tam) > UTIL) { while (n.length > 1 && anchoCondensado(ctx, n + '…', tam) > UTIL) n = n.slice(0, -1); n += '…'; }
  const baseNombre = 206 + 18 + tam * 0.74;
  dibujarCondensado(ctx, n, X - tam * 0.02, baseNombre, tam);

  // Cifras
  let y = baseNombre + 54;
  ctx.fillStyle = 'rgba(233,238,253,0.25)'; ctx.fillRect(X, y, UTIL, 3);
  y += 30;
  const cifras: { valor: string; etiqueta: string; cambio: number | null; formato?: (n: number) => string }[] = [
    { valor: d.duracion, etiqueta: 'DURACIÓN', cambio: null },
    { valor: String(d.series), etiqueta: 'SERIES', cambio: d.cambios?.series ?? null },
    { valor: String(d.reps), etiqueta: 'REPS', cambio: d.cambios?.reps ?? null },
    { valor: miles.format(Math.round(d.tonelaje)), etiqueta: d.etiquetaTonelaje, cambio: d.cambios ? Math.round(d.cambios.tonelaje) : null, formato: (v) => miles.format(Math.abs(v)) },
  ];
  // Columnas repartidas como «space-between»
  ctx.font = `400 25px ${MONO}`;
  const anchos = cifras.map((c) => Math.max(anchoCondensado(ctx, c.valor, 90), (ctx.font = `400 25px ${MONO}`, anchoEspaciado(ctx, c.etiqueta, 2.5))));
  const hueco = (UTIL - anchos.reduce((a, b) => a + b, 0)) / (cifras.length - 1);
  let cx = X;
  cifras.forEach((c, i) => {
    ctx.fillStyle = C.ink; dibujarCondensado(ctx, c.valor, cx, y + 66, 90);
    ctx.font = `400 25px ${MONO}`; ctx.fillStyle = 'rgba(207,215,234,0.85)'; textoEspaciado(ctx, c.etiqueta, cx, y + 104, 2.5);
    if (c.cambio !== null && d.cambios) {
      const t = c.cambio === 0 ? '=' : `${c.cambio > 0 ? '▲' : '▼'} ${signo(c.cambio)}${(c.formato ?? ((v: number) => String(Math.abs(v))))(c.cambio)}`;
      ctx.font = `400 28px ${MONO}`; ctx.fillStyle = c.cambio > 0 ? C.sube : c.cambio < 0 ? C.muted : C.ghost;
      ctx.fillText(t, cx, y + 146);
    }
    cx += anchos[i] + hueco;
  });
  y += 146;
  if (d.frenteA) { y += 42; ctx.font = `400 25px ${MONO}`; ctx.fillStyle = C.muted; textoEspaciado(ctx, d.frenteA, X, y, 2.5); }

  // Cuerpo (frente encima de espalda) y lista de ejercicios
  y += 40;
  const anchoCol = 252, anchoFig = 216, altoFig = Math.round((anchoFig * 250) / 140);
  const xFig = X + (anchoCol - anchoFig) / 2;
  cuerpo(ctx, 'frente', d.intensidad, xFig, y, anchoFig);
  ctx.font = `400 25px ${MONO}`; ctx.fillStyle = C.muted;
  const centro = X + anchoCol / 2;
  let a = anchoEspaciado(ctx, 'FRENTE', 3); textoEspaciado(ctx, 'FRENTE', centro - a / 2, y + altoFig + 34, 3);
  const y2 = y + altoFig + 66;
  cuerpo(ctx, 'espalda', d.intensidad, xFig, y2, anchoFig);
  ctx.font = `400 25px ${MONO}`; ctx.fillStyle = C.muted;
  a = anchoEspaciado(ctx, 'ESPALDA', 3); textoEspaciado(ctx, 'ESPALDA', centro - a / 2, y2 + altoFig + 34, 3);

  const xl = X + anchoCol + 42, anchoLista = DER - xl;
  const alto = 64;
  let yl = y;
  for (const e of d.ejercicios.slice(0, 14)) {
    const base = yl + 44;
    // derecha: «4 series» y la flecha
    const flecha = e.flecha === 'sube' ? '▲' : e.flecha === 'baja' ? '▼' : e.flecha === 'igual' ? '=' : 'NUEVO';
    ctx.font = `400 ${e.flecha === 'nuevo' ? 22 : 28}px ${MONO}`;
    const anchoFlecha = e.flecha === 'nuevo' ? ctx.measureText(flecha).width : 36;
    ctx.fillStyle = e.flecha === 'sube' ? C.sube : e.flecha === 'baja' ? C.muted : e.flecha === 'nuevo' ? C.al : C.ghost;
    ctx.textAlign = 'right'; ctx.fillText(flecha, DER, base); ctx.textAlign = 'left';
    ctx.font = `400 28.5px ${MONO}`; ctx.fillStyle = C.text;
    const textoSeries = e.detalle ?? `${e.series} ${e.series === 1 ? 'serie' : 'series'}`;
    const anchoSeries = ctx.measureText(textoSeries).width;
    ctx.fillText(textoSeries, DER - anchoFlecha - 16 - anchoSeries, base);
    // izquierda: nombre (y RÉCORD)
    const maxNombre = anchoLista - anchoFlecha - 16 - anchoSeries - 18;
    ctx.font = `400 24px ${MONO}`;
    const anchoRecord = e.record ? ctx.measureText('RÉCORD').width + 24 + 15 : 0;
    ctx.font = `500 34.5px ${BODY}`; ctx.fillStyle = C.ink;
    const nom = recortar(ctx, e.nombre, maxNombre - anchoRecord);
    ctx.fillText(nom, xl, base);
    if (e.record) {
      const rx = xl + ctx.measureText(nom).width + 15;
      ctx.font = `400 24px ${MONO}`;
      const rw = ctx.measureText('RÉCORD').width + 24;
      ctx.fillStyle = C.al; ctx.fillRect(rx, base - 27, rw, 34);
      ctx.fillStyle = C.ground; ctx.fillText('RÉCORD', rx + 12, base - 1);
    }
    ctx.fillStyle = 'rgba(233,238,253,0.10)'; ctx.fillRect(xl, yl + alto - 2, anchoLista, 2);
    yl += alto;
  }
  if (d.ejercicios.length > 14) {
    ctx.font = `400 25px ${MONO}`; ctx.fillStyle = C.muted;
    ctx.fillText(`+${d.ejercicios.length - 14} MÁS`, xl, yl + 40);
  }

  // Logo en blanco, abajo a la izquierda
  if (logo) {
    const h = 96, w = (logo.width / logo.height) * h;
    ctx.drawImage(logo, X, ALTO - 66 - h, w, h);
  }

  return new Promise((ok, mal) => lienzo.toBlob((b) => (b ? ok(b) : mal(new Error('No se pudo crear la imagen.'))), 'image/png'));
}

/** Abre el menú de compartir del iPhone con la imagen; si no se puede, la descarga. */
export async function compartirImagen(blob: Blob, nombreArchivo: string, titulo: string): Promise<'compartida' | 'descargada' | 'cancelada'> {
  const archivo = new File([blob], nombreArchivo, { type: 'image/png' });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.share && nav.canShare?.({ files: [archivo] })) {
    try { await nav.share({ files: [archivo], title: titulo }); return 'compartida'; }
    catch (e) { if (e instanceof DOMException && e.name === 'AbortError') return 'cancelada'; }
  }
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement('a');
  enlace.href = url; enlace.download = nombreArchivo;
  document.body.appendChild(enlace); enlace.click(); enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'descargada';
}
