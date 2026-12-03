import { hoyLocal } from '../../dominio/index.ts';
import { borrar, db, guardar, nuevoId } from '../../datos/index.ts';

/**
 * Peso de hoy: si ya lo apuntaste hoy, se sustituye. Se reutiliza la fila del día aunque
 * se hubiera borrado, porque en la base de datos solo puede haber un peso por día.
 */
export async function guardarPeso(kg: number): Promise<void> {
  const fecha = hoyLocal();
  const delDia = await db.registros_corporales.where('[tipo+fecha]').equals(['peso', fecha]).toArray();
  const fila = delDia.find((r) => !r.borrado) ?? delDia[0];
  await guardar('registros_corporales', [{ id: fila?.id ?? nuevoId(), fecha, tipo: 'peso', valor: kg, unidad: 'kg', borrado: null }]);
}

export async function borrarPeso(id: string): Promise<void> {
  await borrar('registros_corporales', [id]);
}
