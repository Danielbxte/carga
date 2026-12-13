import { borrar, db, guardar, nuevoId, type Borrador, type Rutina, type RutinaEjercicio } from '../../datos/index.ts';

/** Acciones de las rutinas: crear, renombrar, ordenar, borrar y editar sus ejercicios. */

const vivo = <T extends { borrado?: string | null }>(f: T) => !f.borrado;

/** Siguiente código libre: A1, B1… Z1, y después A2, B2… */
function siguienteCodigo(usados: Set<string>): string {
  for (let n = 1; n < 10; n++) {
    for (const letra of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') if (!usados.has(`${letra}${n}`)) return `${letra}${n}`;
  }
  return 'X';
}

export async function crearRutina(): Promise<string> {
  const rutinas = (await db.rutinas.toArray()).filter(vivo);
  const id = nuevoId();
  await guardar('rutinas', [{ id, codigo: siguienteCodigo(new Set(rutinas.map((r) => r.codigo))), nombre: 'Nueva rutina', orden: rutinas.length }]);
  return id;
}

export async function cambiarRutina(rutina: Rutina, cambios: Partial<Pick<Rutina, 'nombre' | 'codigo'>>): Promise<void> {
  const nombre = (cambios.nombre ?? rutina.nombre).trim() || rutina.nombre;
  const codigo = (cambios.codigo ?? rutina.codigo).trim().toUpperCase().slice(0, 4) || rutina.codigo;
  if (nombre === rutina.nombre && codigo === rutina.codigo) return;
  await guardar('rutinas', [{ ...rutina, nombre, codigo }]);
}

export async function ordenarRutinas(rutinas: Rutina[]): Promise<void> {
  await guardar('rutinas', rutinas.map((r, orden) => ({ ...r, orden })));
}

export async function borrarRutina(id: string): Promise<void> {
  const lineas = await db.rutina_ejercicios.where('rutina_id').equals(id).toArray();
  await borrar('rutina_ejercicios', lineas.map((l) => l.id));
  await borrar('rutinas', [id]);
}

/** Añade los ejercicios al final de la rutina, en el orden en que se eligieron. */
export async function añadirALaRutina(rutinaId: string, ejercicioIds: string[], lineas: RutinaEjercicio[]): Promise<void> {
  await guardar('rutina_ejercicios', ejercicioIds.map((ejercicio_id, i) => ({ id: nuevoId(), rutina_id: rutinaId, ejercicio_id, orden: lineas.length + i, series: null })));
}

/** Series planificadas para un ejercicio de la rutina (null = las de la última vez). */
export async function cambiarSeries(linea: RutinaEjercicio, series: number | null): Promise<void> {
  const { _pendiente, actualizado, user_id, ...resto } = linea;
  void _pendiente; void actualizado; void user_id;
  await guardar('rutina_ejercicios', [{ ...resto, series }]);
}

export async function quitarDeLaRutina(linea: RutinaEjercicio): Promise<void> {
  await borrar('rutina_ejercicios', [linea.id]);
}

export async function ordenarLineas(lineas: RutinaEjercicio[]): Promise<void> {
  await guardar('rutina_ejercicios', lineas.map((l, orden) => ({ ...l, orden })));
}

/** Un ejercicio del entreno: cuántas series hiciste y cuántas tenías puestas (sin contar dropsets). */
export interface LineaEntreno { ejercicio_id: string; hechas: number; total: number }

const esNumero = (v: string) => Number.isFinite(parseFloat(v.replace(',', '.')));

/**
 * Ejercicios del entreno tal y como estaban al terminar, incluidos los que se quedaron sin series hechas.
 * Sale de la copia del último borrador; si ya no está (hiciste otro después), de lo guardado.
 */
export async function lineasDeEntreno(entrenoId: string): Promise<LineaEntreno[]> {
  const copia = await db.meta.get('ultimo_borrador');
  if (copia) {
    const b = JSON.parse(copia.valor) as Borrador;
    if (b.id === entrenoId) {
      return b.ejercicios.map((e) => {
        // El cardio cuenta como una «serie»: hecho si tiene algún tramo con duración
        if (e.cardio) return { ejercicio_id: e.ejercicio_id, total: 1, hechas: e.cardio.tramos.some((t) => /^\d+$/.test(t.min) && Number(t.min) >= 1) ? 1 : 0 };
        const normales = e.series.filter((x) => !x.drop);
        return { ejercicio_id: e.ejercicio_id, total: normales.length, hechas: normales.filter((x) => x.hecha && esNumero(x.kg) && esNumero(x.reps)).length };
      });
    }
  }
  const ejercicios = (await db.entreno_ejercicios.where('entreno_id').equals(entrenoId).toArray()).filter(vivo).sort((a, b) => a.orden - b.orden);
  const series = (await db.series.where('entreno_ejercicio_id').anyOf(ejercicios.map((e) => e.id)).toArray()).filter((x) => vivo(x) && !x.serie_padre_id);
  const tramos = (await db.tramos_cardio.where('entreno_ejercicio_id').anyOf(ejercicios.map((e) => e.id)).toArray()).filter(vivo);
  return ejercicios.map((e) => {
    const n = series.filter((x) => x.entreno_ejercicio_id === e.id).length || (tramos.some((t) => t.entreno_ejercicio_id === e.id) ? 1 : 0);
    return { ejercicio_id: e.ejercicio_id, hechas: n, total: n };
  });
}

/** Lo que quedó sin hacer: ejercicios sin ninguna serie hecha y series sin anotar en los demás. */
export function pendientesDe(lineas: LineaEntreno[]): { vacios: number; sinAnotar: number } {
  return {
    vacios: lineas.filter((l) => l.hechas === 0).length,
    sinAnotar: lineas.filter((l) => l.hechas > 0).reduce((a, l) => a + l.total - l.hechas, 0),
  };
}

/**
 * Guarda un entreno libre como rutina tuya, en el mismo orden. Con `incluir`, también los ejercicios sin series
 * hechas y las series sin anotar; si no, solo lo hecho. El entreno queda enlazado a la rutina. Devuelve el id.
 */
export async function rutinaDesdeEntreno(entrenoId: string, nombre: string, incluir: boolean): Promise<string> {
  const entreno = await db.entrenos.get(entrenoId);
  if (!entreno) throw new Error('No se encontró el entrenamiento.');
  const lineas = (await lineasDeEntreno(entrenoId)).filter((l) => incluir || l.hechas > 0);
  const rutinas = (await db.rutinas.toArray()).filter(vivo);
  const id = nuevoId();
  await guardar('rutinas', [{ id, codigo: siguienteCodigo(new Set(rutinas.map((r) => r.codigo))), nombre: nombre.trim() || entreno.nombre, orden: rutinas.length }]);
  await guardar('rutina_ejercicios', lineas.map((l, orden) => ({
    id: nuevoId(), rutina_id: id, ejercicio_id: l.ejercicio_id, orden, series: Math.max(1, incluir ? l.total : l.hechas),
  })));
  await guardar('entrenos', [{ ...entreno, rutina_id: id }]);
  return id;
}

interface PlanRutina { finales: { ejercicio_id: string; series: number | null; existente?: RutinaEjercicio }[]; quitadas: RutinaEjercicio[]; textos: string[] }

/**
 * Cómo quedaría la rutina si se actualiza con lo que hiciste en el entreno.
 * - Con `incluir`: también ejercicios nuevos sin series hechas, y las series fijadas pasan a las que tenías puestas.
 * - Sin `incluir`: solo se añade lo hecho y las series fijadas solo suben (lo que no te dio tiempo a hacer no se quita).
 * Los ejercicios que quitaste del entreno salen de la rutina; los de «mismas que la última vez» siguen así.
 */
async function planActualizacion(entrenoId: string, rutinaId: string, incluir: boolean): Promise<PlanRutina> {
  const lineas = await lineasDeEntreno(entrenoId);
  const actuales: RutinaEjercicio[] = (await db.rutina_ejercicios.where('rutina_id').equals(rutinaId).toArray()).filter(vivo).sort((a, b) => a.orden - b.orden);
  const nombres = new Map((await db.ejercicios.toArray()).map((e) => [e.id, e.nombre]));
  const nombre = (id: string) => nombres.get(id) ?? 'Ejercicio';
  const porEjercicio = new Map(actuales.map((l) => [l.ejercicio_id, l]));
  const enEntreno = new Set(lineas.map((l) => l.ejercicio_id));
  const textos: string[] = [];
  const finales: PlanRutina['finales'] = [];
  for (const l of lineas) {
    const existente = porEjercicio.get(l.ejercicio_id);
    if (!existente) {
      if (!incluir && l.hechas === 0) continue;
      const n = Math.max(1, incluir ? l.total : l.hechas);
      finales.push({ ejercicio_id: l.ejercicio_id, series: n });
      textos.push(`+ ${nombre(l.ejercicio_id)} · ${n} ${n === 1 ? 'serie' : 'series'}`);
      continue;
    }
    let series = existente.series ?? null;
    if (series != null) {
      const nueva = incluir ? l.total : Math.max(series, l.hechas);
      if (nueva > 0 && nueva !== series) { textos.push(`${nombre(l.ejercicio_id)}: ${series} → ${nueva} series`); series = nueva; }
    }
    finales.push({ ejercicio_id: l.ejercicio_id, series, existente });
  }
  const quitadas = actuales.filter((l) => !enEntreno.has(l.ejercicio_id));
  for (const q of quitadas) textos.push(`− ${nombre(q.ejercicio_id)}`);
  const ordenAntes = actuales.filter((l) => enEntreno.has(l.ejercicio_id)).map((l) => l.ejercicio_id).join();
  const ordenDespues = finales.filter((f) => f.existente).map((f) => f.ejercicio_id).join();
  if (ordenAntes !== ordenDespues) textos.push('Orden de los ejercicios cambiado');
  return { finales, quitadas, textos };
}

/** Cambios que tendría la rutina (para enseñarlos antes de actualizar). Vacío si no cambia nada. */
export async function cambiosDeRutina(entrenoId: string, rutinaId: string): Promise<string[]> {
  return (await planActualizacion(entrenoId, rutinaId, true)).textos;
}

/** Deja la rutina como el entreno que acabas de hacer. */
export async function actualizarRutina(entrenoId: string, rutinaId: string, incluir: boolean): Promise<void> {
  const { finales, quitadas } = await planActualizacion(entrenoId, rutinaId, incluir);
  await guardar('rutina_ejercicios', finales.map((f, orden) => (f.existente
    ? { ...f.existente, orden, series: f.series }
    : { id: nuevoId(), rutina_id: rutinaId, ejercicio_id: f.ejercicio_id, orden, series: f.series })));
  if (quitadas.length) await borrar('rutina_ejercicios', quitadas.map((q) => q.id));
}

/**
 * Ejercicios del último entreno hecho con esta rutina (o guardado como ella) que no están en la rutina:
 * sirve para recuperarlos si se quedaron fuera. Vacío si no hay ninguno.
 */
export async function ejerciciosRecuperables(rutinaId: string): Promise<LineaEntreno[]> {
  const copia = await db.meta.get('ultimo_borrador');
  if (!copia) return [];
  const b = JSON.parse(copia.valor) as Borrador;
  if ((await db.meta.get('recuperar_descartado'))?.valor === b.id) return [];
  const entreno = await db.entrenos.get(b.id);
  if (!entreno || entreno.borrado || entreno.rutina_id !== rutinaId) return [];
  const actuales = new Set((await db.rutina_ejercicios.where('rutina_id').equals(rutinaId).toArray()).filter(vivo).map((l) => l.ejercicio_id));
  return (await lineasDeEntreno(b.id)).filter((l) => !actuales.has(l.ejercicio_id));
}

/** Añade al final de la rutina los ejercicios recuperados, con las series que tenías puestas. */
export async function recuperarEjercicios(rutinaId: string, lineas: LineaEntreno[]): Promise<void> {
  const n = (await db.rutina_ejercicios.where('rutina_id').equals(rutinaId).toArray()).filter(vivo).length;
  await guardar('rutina_ejercicios', lineas.map((l, i) => ({ id: nuevoId(), rutina_id: rutinaId, ejercicio_id: l.ejercicio_id, orden: n + i, series: Math.max(1, l.total) })));
}

/** «Ahora no»: no vuelve a ofrecer recuperar los ejercicios de ese último entreno. */
export async function descartarRecuperables(): Promise<void> {
  const copia = await db.meta.get('ultimo_borrador');
  if (copia) await db.meta.put({ clave: 'recuperar_descartado', valor: (JSON.parse(copia.valor) as Borrador).id });
}
