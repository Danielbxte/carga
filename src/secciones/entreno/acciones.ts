import { aKilos, hoyLocal, pesoParaCasilla, ultimaVez, type Entreno, type Unidad } from '../../dominio/index.ts';
import { borrar, cancelarAviso, CATALOGO_CARDIO, db, guardar, nuevoId, pedirSincronizacion, type Borrador, type BorradorCardio, type Predefinida, type TramoBorrador } from '../../datos/index.ts';
import { valorCardioValido } from '../../dominio/index.ts';

/**
 * Acciones del entreno. El entreno en curso vive en un borrador del móvil
 * (si cierras la app, sigue ahí); al terminar se convierte en filas y se sincroniza.
 */

type SerieBorrador = Borrador['ejercicios'][number]['series'][number];
/** Unidad elegida en el perfil (kilos si no hay perfil). */
async function unidadActual(): Promise<Unidad> {
  const p = await db.perfiles.toCollection().first();
  return p?.unidad === 'lb' ? 'lb' : 'kg';
}

/** Cardio nuevo: el último tipo que usaste (o el elegido en el buscador) y un tramo vacío. */
export const tramoVacio = (): TramoBorrador => ({ min: '', velocidad: '', inclinacion: '', nivel: '', ritmo: '', distancia: '', plantas: '' });
export function cardioInicial(entrenos: { ejercicios: { cardio?: { tipo: string | null } }[] }[], tipo?: string | null): BorradorCardio {
  let ultimo: string | null = null;
  for (let i = entrenos.length - 1; i >= 0 && !ultimo; i--) for (const h of entrenos[i].ejercicios) if (h.cardio?.tipo) { ultimo = h.cardio.tipo; break; }
  return { tipo: tipo ?? ultimo, esfuerzo: null, tramos: [tramoVacio()] };
}


const vacia = (): SerieBorrador => ({ kg: '', reps: '', rir: '', drop: false, hecha: false });

/**
 * Series con las que empieza cada ejercicio: las fijadas en la rutina; si no hay,
 * las de la última vez; si es la primera vez, 3.
 */
/** Ejercicios del borrador al empezar: series vacías, o el cardio con su tramo vacío. */
async function ejerciciosIniciales(lineas: { ejercicio_id: string; series?: number | null }[], entrenos: Entreno[]): Promise<Borrador['ejercicios']> {
  const fichas = await db.ejercicios.bulkGet(lineas.map((l) => l.ejercicio_id));
  return lineas.map((l, i) => (fichas[i]?.catalogo_id === CATALOGO_CARDIO
    ? { ejercicio_id: l.ejercicio_id, series: [], cardio: cardioInicial(entrenos) }
    : { ejercicio_id: l.ejercicio_id, series: seriesIniciales(entrenos, l.ejercicio_id, l.series) }));
}

export function seriesIniciales(entrenos: Entreno[], ejercicioId: string, planificadas?: number | null): SerieBorrador[] {
  const anterior = ultimaVez(entrenos, ejercicioId);
  const n = planificadas ?? (anterior ? anterior.series.filter((s) => !s.esDropset).length : 3);
  return Array.from({ length: Math.max(1, n) }, vacia);
}

export async function iniciarEntreno(rutinaId: string | null, entrenos: Entreno[]): Promise<void> {
  const existente = await db.borrador.get('actual');
  if (existente) return; // ya hay uno en curso: se continúa
  let nombre = 'Entrenamiento libre', codigo = '';
  let lineas: { ejercicio_id: string; series?: number | null }[] = [];
  if (rutinaId) {
    const rutina = await db.rutinas.get(rutinaId);
    if (rutina) {
      nombre = rutina.nombre;
      codigo = rutina.codigo;
      lineas = (await db.rutina_ejercicios.where('rutina_id').equals(rutinaId).toArray())
        .filter((l) => !l.borrado).sort((a, b) => a.orden - b.orden);
    }
  }
  await db.borrador.put({
    clave: 'actual', id: nuevoId(), rutina_id: rutinaId, nombre, codigo,
    inicio: Date.now(), activo: 0, usarSugerencia: {}, fin_descanso: null, unidad: await unidadActual(),
    ejercicios: await ejerciciosIniciales(lineas, entrenos),
  });
}

/** Ejercicios de tu biblioteca que corresponden a una predefinida (por su id de catálogo). */
async function lineasDePredefinida(p: Predefinida): Promise<{ ejercicio_id: string; series: number }[]> {
  const porCatalogo = new Map((await db.ejercicios.toArray()).filter((x) => !x.borrado && x.catalogo_id != null).map((x) => [x.catalogo_id!, x.id]));
  return p.ejercicios.filter((x) => porCatalogo.has(x.catalogoId)).map((x) => ({ ejercicio_id: porCatalogo.get(x.catalogoId)!, series: x.series }));
}

/** Empieza una rutina predefinida tal cual (no queda ligada a ninguna rutina tuya). */
export async function iniciarPredefinida(p: Predefinida, entrenos: Entreno[]): Promise<void> {
  if (await db.borrador.get('actual')) return;
  const lineas = await lineasDePredefinida(p);
  await db.borrador.put({
    clave: 'actual', id: nuevoId(), rutina_id: null, nombre: p.nombre, codigo: '',
    inicio: Date.now(), activo: 0, usarSugerencia: {}, fin_descanso: null, unidad: await unidadActual(),
    ejercicios: await ejerciciosIniciales(lineas, entrenos),
  });
}

/** Copia una predefinida a tus rutinas para poder editarla. Devuelve el id de la rutina nueva. */
export async function copiarPredefinida(p: Predefinida): Promise<string> {
  const lineas = await lineasDePredefinida(p);
  const rutinas = (await db.rutinas.toArray()).filter((r) => !r.borrado);
  const usados = new Set(rutinas.map((r) => r.codigo));
  let codigo = 'P1';
  for (let n = 1; usados.has(codigo); n++) codigo = `P${n}`;
  const id = nuevoId();
  const nombres = new Set(rutinas.map((r) => r.nombre));
  const nombre = nombres.has(p.nombre) ? `${p.nombre} (copia)` : p.nombre;
  await guardar('rutinas', [{ id, codigo, nombre, orden: rutinas.length }]);
  await guardar('rutina_ejercicios', lineas.map((l, orden) => ({ id: nuevoId(), rutina_id: id, ejercicio_id: l.ejercicio_id, orden, series: l.series })));
  return id;
}

export async function guardarBorrador(b: Borrador): Promise<void> {
  await db.borrador.put(b);
}

export async function descartarEntreno(): Promise<void> {
  void cancelarAviso().catch(() => undefined);
  await db.borrador.delete('actual');
}

/** Tramos de cardio listos para guardar: con duración válida y solo los datos válidos. */
export function tramosValidos(c: BorradorCardio) {
  const n = (v: string) => { const x = parseFloat(v.replace(',', '.')); return Number.isFinite(x) ? x : null; };
  return c.tramos.filter((t) => t.min.trim() !== '' && valorCardioValido('duracion', t.min)).map((t) => {
    const ok = (campo: 'velocidad' | 'inclinacion' | 'nivel' | 'ritmo' | 'distancia' | 'plantas') => (t[campo] !== '' && valorCardioValido(campo, t[campo]) ? n(t[campo]) : null);
    return { duracion_seg: Math.round(Number(t.min) * 60), velocidad: ok('velocidad'), inclinacion: ok('inclinacion'), nivel: ok('nivel'), ritmo: ok('ritmo'), distancia_km: ok('distancia'), plantas: ok('plantas') };
  });
}

const numero = (v: string) => {
  const n = parseFloat(v.replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};

/** Convierte el borrador en entreno guardado. Solo se guardan las series hechas. Devuelve el id. */
export async function terminarEntreno(b: Borrador, pesoCorporal: number | null): Promise<string> {
  const ejercicios = await db.ejercicios.bulkGet(b.ejercicios.map((e) => e.ejercicio_id));
  const filasEjercicio: object[] = [];
  const filasSerie: object[] = [];
  const filasTramo: object[] = [];
  b.ejercicios.forEach((e, i) => {
    if (e.cardio && ejercicios[i]?.catalogo_id === CATALOGO_CARDIO) {
      // Cardio: solo los tramos con una duración válida
      const tramos = tramosValidos(e.cardio);
      if (!tramos.length) return;
      const hechoId = nuevoId();
      filasEjercicio.push({ id: hechoId, entreno_id: b.id, ejercicio_id: e.ejercicio_id, orden: i, cardio_tipo: e.cardio.tipo, esfuerzo: e.cardio.esfuerzo });
      tramos.forEach((t, orden) => filasTramo.push({ id: nuevoId(), entreno_ejercicio_id: hechoId, orden, ...t, borrado: null }));
      return;
    }
    const pc = ejercicios[i]?.peso_corporal ? pesoCorporal : null;
    const hechoId = nuevoId();
    let padre: string | null = null;
    let orden = 0;
    for (const s of e.series) {
      const kgEscrito = numero(s.kg), reps = numero(s.reps), rir = numero(s.rir);
      if (!s.hecha || kgEscrito === null || reps === null) continue;
      const kg = aKilos(kgEscrito, b.unidad ?? 'kg');
      if (s.drop && !padre) continue; // un dropset necesita una serie antes
      const id = nuevoId();
      filasSerie.push({ id, entreno_ejercicio_id: hechoId, orden: orden++, kg, reps: Math.round(reps), rir: s.drop ? null : rir === null ? null : Math.round(rir), peso_corporal_kg: pc, serie_padre_id: s.drop ? padre : null });
      if (!s.drop) padre = id;
    }
    if (orden > 0) filasEjercicio.push({ id: hechoId, entreno_id: b.id, ejercicio_id: e.ejercicio_id, orden: i });
  });
  void cancelarAviso().catch(() => undefined);
  const fin = new Date();
  await db.transaction('rw', [db.entrenos, db.entreno_ejercicios, db.series, db.tramos_cardio, db.borrador], async () => {
    // borrado: null por si es un entrenamiento reabierto desde el resumen
    await guardar('entrenos', [{ id: b.id, rutina_id: b.rutina_id, nombre: b.nombre, fecha: hoyLocal(new Date(b.inicio)), inicio: new Date(b.inicio).toISOString(), fin: fin.toISOString(), tipo: 'completo', calidad: null, dificultad: null, borrado: null }]);
    await guardar('entreno_ejercicios', filasEjercicio);
    await guardar('series', filasSerie);
    await guardar('tramos_cardio', filasTramo);
    await db.borrador.delete('actual');
  });
  // Copia exacta del borrador, para poder volver al entrenamiento desde el resumen
  await db.meta.put({ clave: 'ultimo_borrador', valor: JSON.stringify(b) });
  pedirSincronizacion(500);
  return b.id;
}

/** Valoración del resumen final (1–10). */
export async function valorarEntreno(id: string, valores: { calidad?: number | null; dificultad?: number | null; sueno?: number | null; alimentacion?: number | null }): Promise<void> {
  const e = await db.entrenos.get(id);
  if (!e) return;
  await guardar('entrenos', [{ ...e, ...valores }]);
  pedirSincronizacion(500);
}

/**
 * «Volver al entrenamiento» desde el resumen: deshace lo guardado y recupera el borrador
 * tal como estaba (con las series sin completar). Si no hay copia, lo rehace con lo guardado.
 */
export async function reabrirEntreno(id: string): Promise<void> {
  const entreno = await db.entrenos.get(id);
  if (!entreno || (await db.borrador.get('actual'))) return;
  const hechos = (await db.entreno_ejercicios.where('entreno_id').equals(id).toArray()).filter((h) => !h.borrado).sort((a, b) => a.orden - b.orden);
  const series = (await db.series.where('entreno_ejercicio_id').anyOf(hechos.map((h) => h.id)).toArray()).filter((x) => !x.borrado);
  const tramos = (await db.tramos_cardio.where('entreno_ejercicio_id').anyOf(hechos.map((h) => h.id)).toArray()).filter((x) => !x.borrado);

  let borrador: Borrador | null = null;
  const copia = await db.meta.get('ultimo_borrador');
  if (copia) {
    const b = JSON.parse(copia.valor) as Borrador;
    if (b.id === id) borrador = { ...b, fin_descanso: null };
  }
  if (!borrador) {
    const texto = (n: number | null) => (n === null ? '' : String(n).replace('.', ','));
    const unidad = await unidadActual();
    borrador = {
      clave: 'actual', id, rutina_id: entreno.rutina_id, nombre: entreno.nombre, codigo: '',
      inicio: entreno.inicio ? Date.parse(entreno.inicio) : Date.now(), activo: 0, usarSugerencia: {}, fin_descanso: null, unidad,
      ejercicios: hechos.map((h) => ({
        ejercicio_id: h.ejercicio_id,
        series: series.filter((x) => x.entreno_ejercicio_id === h.id).sort((a, b) => a.orden - b.orden)
          .map((x) => ({ kg: pesoParaCasilla(Number(x.kg), unidad), reps: String(x.reps), rir: texto(x.rir), drop: x.serie_padre_id != null, hecha: true })),
        ...(h.cardio_tipo || tramos.some((t) => t.entreno_ejercicio_id === h.id) ? {
          cardio: {
            tipo: h.cardio_tipo ?? null, esfuerzo: h.esfuerzo ?? null,
            tramos: tramos.filter((t) => t.entreno_ejercicio_id === h.id).sort((a, b) => a.orden - b.orden).map((t) => ({
              min: String(Math.round(t.duracion_seg / 60)), velocidad: texto(t.velocidad), inclinacion: texto(t.inclinacion), nivel: texto(t.nivel),
              ritmo: texto(t.ritmo), distancia: texto(t.distancia_km), plantas: texto(t.plantas),
            })),
          },
        } : {}),
      })),
    };
  }
  await db.transaction('rw', [db.entrenos, db.entreno_ejercicios, db.series, db.tramos_cardio, db.borrador], async () => {
    await borrar('series', series.map((x) => x.id));
    await borrar('tramos_cardio', tramos.map((x) => x.id));
    await borrar('entreno_ejercicios', hechos.map((h) => h.id));
    await borrar('entrenos', [id]);
    await db.borrador.put(borrador!);
  });
  pedirSincronizacion(500);
}
