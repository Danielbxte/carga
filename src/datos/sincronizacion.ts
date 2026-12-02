import type { Table } from 'dexie';
import { db, TABLAS_SYNC, type NombreTabla } from './db.ts';
import { supabase } from './supabase.ts';

/**
 * Sincronización con Supabase («primero el móvil»):
 * 1. Subir: cada fila con _pendiente = 1 se envía con upsert, en orden de dependencias.
 *    No se manda `actualizado`: lo pone el servidor, así todos los relojes coinciden.
 * 2. Bajar: se piden las filas con `actualizado` posterior a la última bajada de esa tabla.
 *    Si una fila local está pendiente de subir, gana la local hasta que se suba.
 */

export type EstadoSync =
  | { tipo: 'al-dia'; ultima: number | null }
  | { tipo: 'sin-conexion'; pendientes: number }
  | { tipo: 'sincronizando'; pendientes: number }
  | { tipo: 'error'; mensaje: string; pendientes: number };

let estado: EstadoSync = { tipo: 'al-dia', ultima: null };
const oyentes = new Set<(e: EstadoSync) => void>();

export function estadoSync(): EstadoSync {
  return estado;
}

export function escucharSync(f: (e: EstadoSync) => void): () => void {
  oyentes.add(f);
  return () => oyentes.delete(f);
}

function fijarEstado(e: EstadoSync) {
  estado = e;
  oyentes.forEach((f) => f(e));
}

function tabla(nombre: NombreTabla): Table<Record<string, unknown>, unknown> {
  return db.table(nombre);
}

export async function contarPendientes(): Promise<number> {
  let total = 0;
  for (const t of TABLAS_SYNC) total += await tabla(t.nombre).where('_pendiente').equals(1).count();
  return total;
}

async function subir(): Promise<void> {
  for (const t of TABLAS_SYNC) {
    const filas = await tabla(t.nombre).where('_pendiente').equals(1).toArray();
    for (let i = 0; i < filas.length; i += 200) {
      const lote = filas.slice(i, i + 200);
      const envio = lote.map(({ _pendiente, actualizado, ...resto }) => resto);
      // defaultToNull: false → si a una fila le falta una columna (p. ej. `creado` en las creadas en el móvil),
      // el servidor usa su valor por defecto en vez de NULL.
      const { error } = await supabase!.from(t.nombre).upsert(envio, { onConflict: t.conflicto, defaultToNull: false });
      if (error) throw new Error(`${t.nombre}: ${error.message}`);
      // Se marca como subida solo si nadie la ha vuelto a cambiar mientras tanto.
      await db.transaction('rw', tabla(t.nombre), async () => {
        for (const original of lote) {
          const clave = tabla(t.nombre).schema.primKey.keyPath;
          const id = Array.isArray(clave) ? clave.map((k) => original[k]) : original[clave as string];
          const actual = await tabla(t.nombre).get(id as never);
          if (actual && actual.actualizado === original.actualizado) await tabla(t.nombre).update(id as never, { _pendiente: 0 });
        }
      });
    }
  }
}

async function bajar(): Promise<void> {
  for (const t of TABLAS_SYNC) {
    const claveMeta = `bajada:${t.nombre}`;
    const desde = (await db.meta.get(claveMeta))?.valor ?? '1970-01-01T00:00:00Z';
    let ultima = desde;
    for (;;) {
      const { data, error } = await supabase!.from(t.nombre).select('*').gt('actualizado', ultima).order('actualizado').limit(1000);
      if (error) throw new Error(`${t.nombre}: ${error.message}`);
      if (!data || data.length === 0) break;
      await db.transaction('rw', tabla(t.nombre), async () => {
        const clave = tabla(t.nombre).schema.primKey.keyPath;
        for (const fila of data as Record<string, unknown>[]) {
          const id = Array.isArray(clave) ? clave.map((k) => fila[k]) : fila[clave as string];
          const local = await tabla(t.nombre).get(id as never);
          if (local?._pendiente === 1) continue;
          await tabla(t.nombre).put({ ...fila, _pendiente: 0 });
        }
      });
      ultima = (data[data.length - 1] as { actualizado: string }).actualizado;
      if (data.length < 1000) break;
    }
    await db.meta.put({ clave: claveMeta, valor: ultima });
  }
}

/** Catálogo común (músculos y secciones): se baja una vez. */
export async function bajarCatalogo(): Promise<void> {
  if (!supabase || (await db.musculos.count()) > 0) return;
  const [m, s] = await Promise.all([supabase.from('musculos').select('*'), supabase.from('secciones').select('*')]);
  if (m.error || s.error) throw new Error('No se pudo bajar el catálogo');
  await db.transaction('rw', db.musculos, db.secciones, async () => {
    await db.musculos.bulkPut(m.data);
    await db.secciones.bulkPut(s.data);
  });
}

let enCurso: Promise<void> | null = null;

/** Sincroniza ahora (si ya hay una en marcha, espera a esa). */
export function sincronizar(): Promise<void> {
  if (!supabase) return Promise.resolve();
  if (enCurso) return enCurso;
  enCurso = (async () => {
    const pendientes = await contarPendientes();
    if (!navigator.onLine) return fijarEstado({ tipo: 'sin-conexion', pendientes });
    const { data } = await supabase!.auth.getSession();
    if (!data.session) return;
    fijarEstado({ tipo: 'sincronizando', pendientes });
    try {
      await bajarCatalogo();
      await subir();
      await bajar();
      fijarEstado({ tipo: 'al-dia', ultima: Date.now() });
    } catch (e) {
      fijarEstado({ tipo: 'error', mensaje: e instanceof Error ? e.message : String(e), pendientes: await contarPendientes() });
    }
  })().finally(() => { enCurso = null; });
  return enCurso;
}

let temporizador: ReturnType<typeof setTimeout> | undefined;

/** Pide una sincronización en unos segundos (agrupa cambios seguidos en una sola subida). */
export function pedirSincronizacion(retraso = 3000): void {
  clearTimeout(temporizador);
  temporizador = setTimeout(() => void sincronizar(), retraso);
}

/** Arranca la sincronización automática: al abrir, al volver la conexión, al volver a la app y cada minuto. */
export function arrancarSincronizacion(): () => void {
  const alVolver = () => { if (document.visibilityState === 'visible') void sincronizar(); };
  const alConectar = () => void sincronizar();
  const alDesconectar = async () => fijarEstado({ tipo: 'sin-conexion', pendientes: await contarPendientes() });
  window.addEventListener('online', alConectar);
  window.addEventListener('offline', alDesconectar);
  document.addEventListener('visibilitychange', alVolver);
  const intervalo = setInterval(() => void sincronizar(), 60_000);
  void sincronizar();
  return () => {
    window.removeEventListener('online', alConectar);
    window.removeEventListener('offline', alDesconectar);
    document.removeEventListener('visibilitychange', alVolver);
    clearInterval(intervalo);
  };
}
