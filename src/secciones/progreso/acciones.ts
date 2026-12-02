import { hoyLocal } from '../../dominio/index.ts';
import { db, guardar, nuevoId } from '../../datos/index.ts';

/** Peso de hoy: si ya lo apuntaste hoy, se sustituye. */
export async function guardarPeso(kg: number): Promise<void> {
  const fecha = hoyLocal();
  const deHoy = (await db.registros_corporales.where('[tipo+fecha]').equals(['peso', fecha]).toArray()).find((r) => !r.borrado);
  await guardar('registros_corporales', [{ id: deHoy?.id ?? nuevoId(), fecha, tipo: 'peso', valor: kg, unidad: 'kg' }]);
}
