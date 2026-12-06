import {
  borrar, db, guardar, nuevoId, TABLAS_SYNC, usuarioActual,
  type EjercicioFila, type EjercicioMusculo, type ObjetivoMusculo,
} from '../../datos/index.ts';

/** Acciones de «Más»: ficha de ejercicio, objetivos de series y tus datos (CSV y copias). */

export const GRUPOS = ['Pecho', 'Espalda', 'Hombros', 'Brazos', 'Antebrazos', 'Piernas', 'Core', 'Cuello'];

export type FichaEditable = Omit<EjercicioFila, 'user_id' | 'actualizado' | 'borrado' | '_pendiente'>;
export interface MusculoEditable { musculo_id: number; rol: 'principal' | 'secundario'; factor: number; seccion_id: number | null }

export function fichaNueva(repsMin = 8, repsMax = 14): FichaEditable {
  return {
    id: nuevoId(), catalogo_id: null, nombre: '', siglas: '', grupo: 'Pecho', tipo_carga: 'maquina',
    unilateral: false, peso_corporal: false, contar_indirectas: true, reps_min: repsMin, reps_max: repsMax, descanso_seg: null, rir_objetivo: null, nota: null,
  };
}

/** Siglas automáticas: primera letra de cada palabra con significado (máx. 4). */
export function siglasDe(nombre: string): string {
  const vacias = new Set(['de', 'del', 'la', 'el', 'en', 'con', 'a', 'al', 'y', 'desde']);
  return nombre.replace(/[()]/g, ' ').split(/\s+/).filter((p) => p && !vacias.has(p.toLowerCase()))
    .map((p) => p[0]!.toUpperCase()).join('').slice(0, 4);
}

/**
 * Guarda la ficha y sus músculos. Los músculos que ya no están se marcan como borrados,
 * así el volumen de los entrenos antiguos se recalcula con la ficha nueva.
 */
export async function guardarFicha(ficha: FichaEditable, musculos: MusculoEditable[], antes: EjercicioMusculo[]): Promise<void> {
  const nombre = ficha.nombre.trim();
  const limpia = { ...ficha, nombre, siglas: (ficha.siglas.trim() || siglasDe(nombre)).toUpperCase().slice(0, 4), nota: ficha.nota?.trim() || null };
  await guardar('ejercicios', [limpia]);
  await guardar('ejercicio_musculos', musculos.map((m) => ({ ejercicio_id: ficha.id, ...m, borrado: null })));
  const quitados = antes.filter((a) => !a.borrado && !musculos.some((m) => m.musculo_id === a.musculo_id));
  if (quitados.length) await borrar('ejercicio_musculos', quitados.map((q) => [q.ejercicio_id, q.musculo_id]));
}

export async function borrarEjercicio(id: string): Promise<void> {
  // Sus músculos se conservan: los entrenos antiguos siguen contando su volumen
  const lineas = (await db.rutina_ejercicios.toArray()).filter((l) => l.ejercicio_id === id && !l.borrado);
  await borrar('rutina_ejercicios', lineas.map((l) => l.id));
  await borrar('ejercicios', [id]);
}

/** Guarda solo la nota (se edita también desde el entreno). */
export async function guardarNota(ficha: EjercicioFila, nota: string): Promise<void> {
  await guardar('ejercicios', [{ ...ficha, nota: nota.trim() || null }]);
}

// ── Objetivos ───────────────────────────────────────────────

export async function fijarObjetivo(musculoId: number, series: number): Promise<void> {
  await guardar('objetivos_musculo', [{ musculo_id: musculoId, series, borrado: null }]);
}

export async function quitarObjetivo(musculoId: number): Promise<void> {
  await borrar('objetivos_musculo', [[usuarioActual(), musculoId]]);
}

export async function quitarTodosLosObjetivos(objetivos: ObjetivoMusculo[]): Promise<void> {
  await borrar('objetivos_musculo', objetivos.filter((o) => !o.borrado).map((o) => [o.user_id, o.musculo_id]));
}

// ── Tus datos ───────────────────────────────────────────────

function descargar(nombre: string, contenido: string, tipo: string) {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  const a = document.createElement('a');
  a.href = url; a.download = nombre;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const hoy = () => new Date().toISOString().slice(0, 10);
const celda = (v: unknown) => {
  const t = v === null || v === undefined ? '' : typeof v === 'number' ? String(v).replace('.', ',') : String(v);
  return /[";\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};

/** Una fila por serie, separada por «;» y con coma decimal: se abre bien en Excel en español. */
export async function exportarCSV(): Promise<string> {
  const vivo = <T extends { borrado?: string | null }>(f: T) => !f.borrado;
  const [entrenos, hechos, series, ejercicios, rutinas] = await Promise.all([
    db.entrenos.toArray(), db.entreno_ejercicios.toArray(), db.series.toArray(), db.ejercicios.toArray(), db.rutinas.toArray(),
  ]);
  const entrenoPor = new Map(entrenos.filter(vivo).map((e) => [e.id, e]));
  const hechoPor = new Map(hechos.filter(vivo).map((h) => [h.id, h]));
  const ejercicioPor = new Map(ejercicios.map((e) => [e.id, e]));
  const rutinaPor = new Map(rutinas.map((r) => [r.id, r]));
  const filas = [['fecha', 'rutina', 'entrenamiento', 'orden', 'ejercicio', 'serie', 'tipo', 'kg', 'reps', 'rir', 'peso_corporal', 'calidad', 'dificultad']];
  const lista = series.filter(vivo).map((s) => {
    const h = hechoPor.get(s.entreno_ejercicio_id);
    const e = h ? entrenoPor.get(h.entreno_id) : undefined;
    return { s, h, e };
  }).filter((x) => x.h && x.e)
    .sort((a, b) => a.e!.fecha.localeCompare(b.e!.fecha) || (a.e!.inicio ?? '').localeCompare(b.e!.inicio ?? '') || a.h!.orden - b.h!.orden || a.s.orden - b.s.orden);
  for (const { s, h, e } of lista) {
    filas.push([e!.fecha, rutinaPor.get(e!.rutina_id ?? '')?.nombre ?? '', e!.nombre, String(h!.orden + 1), ejercicioPor.get(h!.ejercicio_id)?.nombre ?? '',
      String(s.orden + 1), s.serie_padre_id ? 'dropset' : 'serie', s.kg as never, s.reps as never, s.rir as never, s.peso_corporal_kg as never, e!.calidad as never, e!.dificultad as never]);
  }
  const nombre = `carga-${hoy()}.csv`;
  descargar(nombre, '﻿' + filas.map((f) => f.map(celda).join(';')).join('\r\n'), 'text/csv;charset=utf-8');
  return nombre;
}

/** Copia completa de tus tablas en un archivo JSON. */
export async function hacerCopia(): Promise<string> {
  const datos: Record<string, unknown[]> = {};
  for (const { nombre } of TABLAS_SYNC) datos[nombre] = (await db.table(nombre).toArray()).map(({ _pendiente, ...f }) => { void _pendiente; return f; });
  const nombre = `carga-copia-${hoy()}.json`;
  descargar(nombre, JSON.stringify({ app: 'carga', version: 1, fecha: new Date().toISOString(), datos }), 'application/json');
  await db.meta.put({ clave: 'ultima_copia', valor: new Date().toISOString() });
  return nombre;
}

/** Restaura una copia: sustituye o añade filas (no borra las que no están en la copia). */
export async function restaurarCopia(archivo: File): Promise<number> {
  const json = JSON.parse(await archivo.text()) as { app?: string; datos?: Record<string, Record<string, unknown>[]> };
  if (json.app !== 'carga' || !json.datos) throw new Error('El archivo no es una copia de Carga.');
  let total = 0;
  for (const { nombre } of TABLAS_SYNC) {
    const filas = json.datos[nombre] ?? [];
    // Se quitan user_id y actualizado: guardar() los pone de tu cuenta y de ahora, para que se suban
    await guardar(nombre, filas.map(({ user_id, actualizado, ...f }) => { void user_id; void actualizado; return f; }));
    total += filas.length;
  }
  return total;
}
