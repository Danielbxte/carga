/**
 * Cardio: un solo ejercicio en el que eliges el tipo y apuntas tramos.
 * Cada tramo lleva su duración y 2–3 datos según el tipo. No cuenta en tonelaje ni en series por músculo.
 */
export type CampoCardio = 'velocidad' | 'inclinacion' | 'nivel' | 'ritmo' | 'distancia' | 'plantas';

export interface TipoCardio {
  id: string;
  nombre: string;
  /** Otros nombres con los que se busca (también en inglés). */
  alias?: string[];
  campos: CampoCardio[];
  propio?: boolean;
}

export interface Tramo {
  /** Segundos. */
  duracion: number;
  velocidad?: number | null;
  inclinacion?: number | null;
  nivel?: number | null;
  ritmo?: number | null;
  /** Kilómetros. */
  distancia?: number | null;
  plantas?: number | null;
}

export const CAMPOS_CARDIO: Record<CampoCardio, { etiqueta: string; corta: string; unidad: string; min: number; max: number; decimales: number }> = {
  velocidad: { etiqueta: 'Velocidad', corta: 'KM/H', unidad: 'km/h', min: 0, max: 30, decimales: 1 },
  inclinacion: { etiqueta: 'Inclinación', corta: 'INCL. %', unidad: '%', min: -5, max: 25, decimales: 1 },
  nivel: { etiqueta: 'Nivel', corta: 'NIVEL', unidad: '', min: 1, max: 30, decimales: 0 },
  ritmo: { etiqueta: 'Ritmo', corta: 'RPM', unidad: 'rpm', min: 0, max: 250, decimales: 0 },
  distancia: { etiqueta: 'Distancia', corta: 'KM', unidad: 'km', min: 0, max: 100, decimales: 2 },
  plantas: { etiqueta: 'Plantas', corta: 'PLANTAS', unidad: '', min: 0, max: 2000, decimales: 0 },
};
export const ORDEN_CAMPOS: CampoCardio[] = ['velocidad', 'inclinacion', 'nivel', 'ritmo', 'distancia', 'plantas'];

/** Duración de un tramo: de 1 minuto a 5 horas. */
export const LIMITES_TRAMO = { min: 1, max: 300 };

export const TIPOS_CARDIO: TipoCardio[] = [
  { id: 'cinta-andar', nombre: 'Andar en cinta', alias: ['cinta', 'treadmill', 'walk', 'walking', 'caminar'], campos: ['velocidad', 'inclinacion'] },
  { id: 'cinta-correr', nombre: 'Correr en cinta', alias: ['cinta', 'treadmill', 'run', 'running'], campos: ['velocidad', 'inclinacion'] },
  { id: 'eliptica', nombre: 'Elíptica', alias: ['eliptica', 'elliptical', 'cross trainer'], campos: ['nivel', 'ritmo'] },
  { id: 'bici', nombre: 'Bici estática', alias: ['bici', 'bicicleta', 'bike', 'spinning', 'cycling', 'ciclismo'], campos: ['nivel', 'ritmo'] },
  { id: 'escaleras', nombre: 'Escaleras', alias: ['stairmaster', 'stair', 'stairs', 'escalera'], campos: ['nivel', 'plantas'] },
  { id: 'remo', nombre: 'Remo', alias: ['rowing', 'row', 'remoergómetro', 'ergometro'], campos: ['distancia', 'nivel'] },
  { id: 'andar-fuera', nombre: 'Andar fuera', alias: ['caminar', 'paseo', 'walk', 'walking', 'outdoor'], campos: ['distancia'] },
  { id: 'correr-fuera', nombre: 'Correr fuera', alias: ['correr', 'running', 'run', 'jogging', 'outdoor'], campos: ['distancia'] },
  { id: 'comba', nombre: 'Comba', alias: ['cuerda', 'jump rope', 'rope', 'saltar'], campos: [] },
  { id: 'hiit', nombre: 'HIIT', alias: ['intervalos', 'interval', 'tabata'], campos: [] },
];

/** Los tipos de siempre más los tuyos. */
export function tiposCardio(propios: TipoCardio[] | null | undefined): TipoCardio[] {
  return [...TIPOS_CARDIO, ...(propios ?? []).map((t) => ({ ...t, propio: true }))];
}

const sinTildes = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** Tipos de cardio que encajan con lo escrito en el buscador (por nombre o alias, en español o inglés). */
export function buscarTiposCardio(texto: string, tipos: TipoCardio[]): TipoCardio[] {
  const q = sinTildes(texto);
  if (q.length < 3) return [];
  return tipos.filter((t) => [t.nombre, ...(t.alias ?? [])].some((n) => sinTildes(n).includes(q) || (q.length >= 4 && q.includes(sinTildes(n)))));
}

/** ¿Vale este valor para el campo? (vacío vale: es opcional) */
export function valorCardioValido(campo: CampoCardio | 'duracion', texto: string): boolean {
  const t = texto.trim().replace(',', '.');
  if (t === '') return true;
  if (!/^-?\d+(\.\d+)?$/.test(t)) return false;
  const n = Number(t);
  if (campo === 'duracion') return Number.isInteger(n) && n >= LIMITES_TRAMO.min && n <= LIMITES_TRAMO.max;
  const l = CAMPOS_CARDIO[campo];
  if (l.decimales === 0 && !Number.isInteger(n)) return false;
  return n >= l.min && n <= l.max;
}

/** Filtro al escribir (cifras y decimales que caben). */
export function cardioSePuedeEscribir(campo: CampoCardio | 'duracion', texto: string): boolean {
  if (campo === 'duracion') return /^\d{0,3}$/.test(texto);
  if (campo === 'inclinacion') return /^-?\d{0,2}([.,]\d?)?$/.test(texto);
  const l = CAMPOS_CARDIO[campo];
  if (l.decimales === 0) return new RegExp(`^\\d{0,${String(l.max).length}}$`).test(texto);
  return new RegExp(`^\\d{0,${String(l.max).length}}([.,]\\d{0,${l.decimales}})?$`).test(texto);
}

/** Distancia de un tramo: la apuntada, o velocidad × tiempo si hay velocidad. */
export function distanciaDeTramo(t: Tramo): number | null {
  if (t.distancia != null) return t.distancia;
  if (t.velocidad != null && t.velocidad > 0) return Math.round(t.velocidad * (t.duracion / 3600) * 100) / 100;
  return null;
}

export interface TotalCardio { minutos: number; km: number | null }

export function totalCardio(tramos: Tramo[]): TotalCardio {
  let seg = 0, km = 0, hayKm = false;
  for (const t of tramos) {
    seg += t.duracion;
    const d = distanciaDeTramo(t);
    if (d != null) { km += d; hayKm = true; }
  }
  return { minutos: Math.round(seg / 60), km: hayKm ? Math.round(km * 100) / 100 : null };
}

const f1 = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 });
/** «6 KM/H · 10 %», «NIVEL 8 · 70 RPM»… (los datos apuntados de un tramo). */
export function textoTramo(t: Tramo): string {
  const partes: string[] = [];
  if (t.velocidad != null) partes.push(`${f1.format(t.velocidad)}\u00a0KM/H`);
  if (t.inclinacion != null) partes.push(`${f1.format(t.inclinacion)}\u00a0%`);
  if (t.nivel != null) partes.push(`NIVEL\u00a0${t.nivel}`);
  if (t.ritmo != null) partes.push(`${t.ritmo}\u00a0RPM`);
  if (t.distancia != null) partes.push(`${f1.format(t.distancia)}\u00a0KM`);
  if (t.plantas != null) partes.push(`${t.plantas}\u00a0PLANTAS`);
  return partes.join(' · ');
}
