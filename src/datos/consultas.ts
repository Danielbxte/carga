import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db.ts';
import { aBiblioteca, aEntrenos } from './mapeo.ts';
import { PERFIL_INICIAL } from './escritura.ts';
import type { Perfil, Plan, RegistroCorporal } from './filas.ts';
import { aUnidad, etiquetaUnidad, pesoEn, type Unidad } from '../dominio/index.ts';

/**
 * Lecturas para las pantallas. Son «en vivo»: si algo cambia en el móvil
 * (porque apuntas o porque llega de la sincronización), la pantalla se actualiza sola.
 */

const vivo = <T extends { borrado?: string | null }>(f: T) => !f.borrado;

export function usePerfil(): Perfil {
  // Se mezcla con los valores iniciales para que los ajustes nuevos tengan valor en perfiles antiguos
  const fila = useLiveQuery(() => db.perfiles.toCollection().first(), []);
  return useMemo(() => ({ ...PERFIL_INICIAL, user_id: '', actualizado: '', ...fila }) as Perfil, [fila]);
}

export function useMusculos() {
  return useLiveQuery(() => db.musculos.orderBy('id').toArray(), []) ?? [];
}

export function useSecciones() {
  return useLiveQuery(() => db.secciones.toArray(), []) ?? [];
}

export function useObjetivosPersonalizados(): Map<number, number> {
  const filas = useLiveQuery(() => db.objetivos_musculo.toArray(), []) ?? [];
  return new Map(filas.filter(vivo).map((o) => [o.musculo_id, Number(o.series)]));
}

export function useRutinas() {
  return useLiveQuery(async () => (await db.rutinas.orderBy('orden').toArray()).filter(vivo), []) ?? [];
}

export function useRutina(id: string | undefined) {
  return useLiveQuery(async () => {
    if (!id) return null;
    const rutina = await db.rutinas.get(id);
    if (!rutina || rutina.borrado) return null;
    const lineas = (await db.rutina_ejercicios.where('rutina_id').equals(id).toArray()).filter(vivo).sort((a, b) => a.orden - b.orden);
    return { rutina, lineas };
  }, [id]);
}

/** Biblioteca del dominio (ejercicios con sus músculos). */
export function useBiblioteca() {
  return useLiveQuery(async () => aBiblioteca(await db.ejercicios.toArray(), await db.ejercicio_musculos.toArray()), []);
}

export function useEjerciciosFilas() {
  return useLiveQuery(async () => (await db.ejercicios.orderBy('nombre').toArray()).filter(vivo), []) ?? [];
}

/** Todos los entrenos (completos y parciales) en formato del dominio. */
export function useEntrenos() {
  return useLiveQuery(async () => aEntrenos(await db.entrenos.toArray(), await db.entreno_ejercicios.toArray(), await db.series.toArray(), await db.tramos_cardio.toArray()), []);
}

export function useEntrenosFilas() {
  return useLiveQuery(async () => (await db.entrenos.orderBy('fecha').toArray()).filter(vivo), []) ?? [];
}

/** Registros de peso corporal, del más antiguo al más reciente. */
export function usePesos() {
  return useLiveQuery(async () => (await db.registros_corporales.where('[tipo+fecha]').between(['peso', ''], ['peso', '￿']).toArray()).filter(vivo), []) ?? [];
}

export function useBorrador() {
  // null = no hay entreno en curso; undefined = aún cargando
  return useLiveQuery(async () => (await db.borrador.get('actual')) ?? null, []);
}

/** Planes del calendario que siguen en pie (fecha → plan). */
export function usePlanes(): Map<string, Plan> {
  const filas = useLiveQuery(async () => (await db.planes.toArray()).filter(vivo), []);
  return useMemo(() => new Map((filas ?? []).map((p) => [p.fecha, p])), [filas]);
}

/** Medidas del cuerpo (todo lo que no es peso), por tipo y de la más antigua a la más reciente. */
export function useMedidas(): Map<string, RegistroCorporal[]> {
  const filas = useLiveQuery(async () => (await db.registros_corporales.toArray()).filter((r) => vivo(r) && r.tipo !== 'peso'), []);
  return useMemo(() => {
    const m = new Map<string, RegistroCorporal[]>();
    for (const r of [...(filas ?? [])].sort((a, b) => a.fecha.localeCompare(b.fecha))) m.set(r.tipo, [...(m.get(r.tipo) ?? []), r]);
    return m;
  }, [filas]);
}

/** Kilos o libras, según Ajustes, con los ayudantes para enseñar pesos guardados en kilos. */
export function useUnidad() {
  const u: Unidad = usePerfil().unidad === 'lb' ? 'lb' : 'kg';
  return useMemo(() => ({
    u,
    /** «KG» o «LB». */
    et: etiquetaUnidad(u),
    /** «kg» o «lb». */
    min: u,
    /** Número en la unidad elegida (para gráficas y cuentas). */
    n: (kg: number) => aUnidad(kg, u),
    /** Texto con coma decimal (1 decimal en libras, hasta 2 en kilos). */
    p: (kg: number, dec?: 0 | 1 | 2) => pesoEn(kg, u, dec),
  }), [u]);
}
