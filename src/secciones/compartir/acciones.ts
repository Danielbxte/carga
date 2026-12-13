import { db, guardar, nuevoId, supabase, type EjercicioFila, type EjercicioMusculo } from '../../datos/index.ts';
import { siglasDe } from '../mas/acciones.ts';

/**
 * Rutinas compartidas. Al compartir se guarda en Supabase una copia de solo lectura de la rutina
 * (ejercicios, series y sus fichas, sin notas ni historial) con un código corto.
 * Quien la recibe la ve con el enlace y la guarda en sus rutinas: los ejercicios del catálogo
 * se emparejan con los suyos por el número de catálogo; los propios se le crean.
 */

type CampoFicha = 'nombre' | 'siglas' | 'grupo' | 'tipo_carga' | 'unilateral' | 'peso_corporal' | 'contar_indirectas' | 'reps_min' | 'reps_max' | 'descanso_seg' | 'rir_objetivo';
export interface EjercicioCompartido {
  catalogo_id: number | null;
  series: number | null;
  ficha: Pick<EjercicioFila, CampoFicha>;
  musculos: Pick<EjercicioMusculo, 'musculo_id' | 'rol' | 'factor' | 'seccion_id'>[];
}
export interface ContenidoCompartido { v: 1; ejercicios: EjercicioCompartido[] }
export interface RutinaCompartida { codigo: string; nombre: string; contenido: ContenidoCompartido }
export interface MiCompartida { codigo: string; copias: number; activa: boolean }

const ALFABETO = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const CAMPOS: CampoFicha[] = ['nombre', 'siglas', 'grupo', 'tipo_carga', 'unilateral', 'peso_corporal', 'contar_indirectas', 'reps_min', 'reps_max', 'descanso_seg', 'rir_objetivo'];

function codigoNuevo(): string {
  const n = crypto.getRandomValues(new Uint8Array(6));
  return [...n].map((x) => ALFABETO[x % 32]).join('');
}

/** «K7P2QX» → «K7P-2QX». */
export const codigoBonito = (c: string) => `${c.slice(0, 3)}-${c.slice(3)}`;
/** Lo que se escribe a mano: sin guion ni espacios, en mayúsculas; null si no es un código. */
export function limpiarCodigo(texto: string): string | null {
  const c = texto.toUpperCase().replace(/[^0-9A-Z]/g, '');
  return /^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$/.test(c) ? c : null;
}
export const enlaceDe = (codigo: string) => `${location.origin}${location.pathname}#/r/${codigo}`;

async function contenidoDe(rutinaId: string): Promise<ContenidoCompartido> {
  const lineas = (await db.rutina_ejercicios.where('rutina_id').equals(rutinaId).toArray()).filter((l) => !l.borrado).sort((a, b) => a.orden - b.orden);
  const fichas = await db.ejercicios.bulkGet(lineas.map((l) => l.ejercicio_id));
  const musculos = (await db.ejercicio_musculos.toArray()).filter((m) => !m.borrado);
  const ejercicios: EjercicioCompartido[] = [];
  lineas.forEach((l, i) => {
    const f = fichas[i];
    if (!f || f.borrado) return;
    const ficha = Object.fromEntries(CAMPOS.map((k) => [k, f[k] ?? null])) as EjercicioCompartido['ficha'];
    ejercicios.push({
      catalogo_id: f.catalogo_id, series: l.series ?? null, ficha,
      musculos: musculos.filter((m) => m.ejercicio_id === f.id).map(({ musculo_id, rol, factor, seccion_id }) => ({ musculo_id, rol, factor: Number(factor), seccion_id })),
    });
  });
  return { v: 1, ejercicios };
}

/** Lo que ya compartiste de esta rutina (para ver el código y las copias). */
export async function miCompartida(rutinaId: string): Promise<MiCompartida | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.from('rutinas_compartidas').select('codigo, copias, activa').eq('rutina_id', rutinaId).eq('activa', true).maybeSingle();
  if (error) throw new Error('No se pudo comprobar si ya la compartes.');
  return data as MiCompartida | null;
}

/** Comparte la rutina (o actualiza la copia si ya la compartías). Devuelve el código. */
export async function compartirRutina(rutinaId: string, nombre: string): Promise<MiCompartida> {
  if (!supabase) throw new Error('Para compartir hace falta tener la cuenta conectada.');
  const contenido = await contenidoDe(rutinaId);
  if (!contenido.ejercicios.length) throw new Error('La rutina no tiene ejercicios.');
  const ya = await miCompartida(rutinaId);
  if (ya) {
    const { error } = await supabase.from('rutinas_compartidas').update({ nombre: nombre.slice(0, 80), contenido }).eq('codigo', ya.codigo);
    if (error) throw new Error('No se pudo actualizar la rutina compartida.');
    return ya;
  }
  for (let intento = 0; intento < 5; intento++) {
    const codigo = codigoNuevo();
    const { error } = await supabase.from('rutinas_compartidas').insert({ codigo, rutina_id: rutinaId, nombre: nombre.slice(0, 80), contenido });
    if (!error) return { codigo, copias: 0, activa: true };
    if (error.code !== '23505') throw new Error('No se pudo compartir la rutina.');
  }
  throw new Error('No se pudo crear un código. Prueba otra vez.');
}

export async function dejarDeCompartir(codigo: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('rutinas_compartidas').update({ activa: false }).eq('codigo', codigo);
  if (error) throw new Error('No se pudo dejar de compartir.');
}

/** Abre una rutina compartida por su código. null si no existe o ya no se comparte. */
export async function verCompartida(codigo: string): Promise<RutinaCompartida | null> {
  if (!supabase) throw new Error('Sin conexión con el servidor.');
  const { data, error } = await supabase.rpc('ver_rutina_compartida', { p_codigo: codigo });
  if (error) throw new Error('No se pudo abrir la rutina. Revisa la conexión.');
  if (!data) return null;
  const r = data as RutinaCompartida;
  if (r.contenido?.v !== 1 || !Array.isArray(r.contenido.ejercicios)) return null;
  return r;
}

/** Guarda una rutina compartida en tus rutinas. Devuelve el id de la rutina nueva. */
export async function guardarCompartida(r: RutinaCompartida): Promise<string> {
  const mias = (await db.ejercicios.toArray()).filter((e) => !e.borrado);
  const porCatalogo = new Map(mias.filter((e) => e.catalogo_id != null).map((e) => [e.catalogo_id!, e.id]));
  const porNombre = new Map(mias.filter((e) => e.catalogo_id == null).map((e) => [e.nombre.trim().toLowerCase(), e.id]));
  const lineas: { ejercicio_id: string; series: number | null }[] = [];
  for (const x of r.contenido.ejercicios.slice(0, 40)) {
    let id = x.catalogo_id != null ? porCatalogo.get(x.catalogo_id) : porNombre.get(String(x.ficha.nombre).trim().toLowerCase());
    if (!id) {
      // No lo tienes: se crea con la ficha de quien la compartió (sin su nota)
      id = nuevoId();
      const f = x.ficha;
      const nombre = String(f.nombre ?? 'Ejercicio').trim().slice(0, 60) || 'Ejercicio';
      await guardar('ejercicios', [{
        id, catalogo_id: x.catalogo_id, nombre, siglas: String(f.siglas || siglasDe(nombre)).toUpperCase().slice(0, 4), grupo: String(f.grupo ?? 'Pecho'),
        tipo_carga: f.tipo_carga ?? 'maquina', unilateral: !!f.unilateral, peso_corporal: !!f.peso_corporal, contar_indirectas: f.contar_indirectas !== false,
        reps_min: Math.max(1, Math.min(100, Number(f.reps_min) || 8)), reps_max: Math.max(1, Math.min(100, Number(f.reps_max) || 12)),
        descanso_seg: f.descanso_seg == null ? null : Math.max(0, Math.min(3600, Number(f.descanso_seg))), rir_objetivo: f.rir_objetivo == null ? null : Math.max(0, Math.min(10, Number(f.rir_objetivo))),
        nota: null, borrado: null,
      }]);
      const musculos = (x.musculos ?? []).filter((m) => Number.isInteger(m.musculo_id) && (m.rol === 'principal' || m.rol === 'secundario'));
      await guardar('ejercicio_musculos', musculos.map((m) => ({ ejercicio_id: id!, musculo_id: m.musculo_id, rol: m.rol, factor: Math.max(0, Math.min(1, Number(m.factor) || 0)), seccion_id: m.seccion_id ?? null, borrado: null })));
      if (x.catalogo_id != null) porCatalogo.set(x.catalogo_id, id); else porNombre.set(nombre.toLowerCase(), id);
    }
    lineas.push({ ejercicio_id: id, series: x.series == null ? null : Math.max(1, Math.min(20, Number(x.series))) });
  }
  const rutinas = (await db.rutinas.toArray()).filter((x) => !x.borrado);
  const usados = new Set(rutinas.map((x) => x.codigo));
  let codigo = 'C1';
  for (let n = 1; usados.has(codigo); n++) codigo = `C${n}`;
  const nombres = new Set(rutinas.map((x) => x.nombre));
  const nombre = nombres.has(r.nombre) ? `${r.nombre} (copia)` : r.nombre;
  const id = nuevoId();
  await guardar('rutinas', [{ id, codigo, nombre, orden: rutinas.length, borrado: null }]);
  await guardar('rutina_ejercicios', lineas.map((l, orden) => ({ id: nuevoId(), rutina_id: id, ejercicio_id: l.ejercicio_id, orden, series: l.series, borrado: null })));
  if (supabase) void supabase.rpc('contar_copia', { p_codigo: r.codigo });
  return id;
}
