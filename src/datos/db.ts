import Dexie, { type EntityTable } from 'dexie';
import type {
  Borrador, EjercicioFila, EjercicioMusculo, EntrenoEjercicio, EntrenoFila, Musculo, ObjetivoMusculo,
  Perfil, Plan, RegistroCorporal, Rutina, RutinaEjercicio, Seccion, SerieFila, TramoCardioFila,
} from './filas.ts';

/** Base de datos del móvil (IndexedDB). Copia de lo tuyo en Supabase + el entreno en curso. */
export class CargaDB extends Dexie {
  musculos!: EntityTable<Musculo, 'id'>;
  secciones!: EntityTable<Seccion, 'id'>;
  perfiles!: EntityTable<Perfil, 'user_id'>;
  objetivos_musculo!: Dexie.Table<ObjetivoMusculo, [string, number]>;
  ejercicios!: EntityTable<EjercicioFila, 'id'>;
  ejercicio_musculos!: Dexie.Table<EjercicioMusculo, [string, number]>;
  rutinas!: EntityTable<Rutina, 'id'>;
  rutina_ejercicios!: EntityTable<RutinaEjercicio, 'id'>;
  entrenos!: EntityTable<EntrenoFila, 'id'>;
  entreno_ejercicios!: EntityTable<EntrenoEjercicio, 'id'>;
  series!: EntityTable<SerieFila, 'id'>;
  tramos_cardio!: EntityTable<TramoCardioFila, 'id'>;
  registros_corporales!: EntityTable<RegistroCorporal, 'id'>;
  planes!: EntityTable<Plan, 'id'>;
  borrador!: EntityTable<Borrador, 'clave'>;
  meta!: EntityTable<{ clave: string; valor: string }, 'clave'>;

  constructor() {
    super('carga');
    this.version(1).stores({
      musculos: 'id',
      secciones: 'id, musculo_id',
      perfiles: 'user_id, _pendiente',
      objetivos_musculo: '[user_id+musculo_id], _pendiente',
      ejercicios: 'id, nombre, grupo, _pendiente',
      ejercicio_musculos: '[ejercicio_id+musculo_id], ejercicio_id, _pendiente',
      rutinas: 'id, orden, _pendiente',
      rutina_ejercicios: 'id, rutina_id, _pendiente',
      entrenos: 'id, fecha, rutina_id, _pendiente',
      entreno_ejercicios: 'id, entreno_id, ejercicio_id, _pendiente',
      series: 'id, entreno_ejercicio_id, _pendiente',
      registros_corporales: 'id, [tipo+fecha], _pendiente',
      borrador: 'clave',
      meta: 'clave',
    });
    // v2: planes del calendario
    this.version(2).stores({ planes: 'id, fecha, _pendiente' });
    // v3: tramos de cardio
    this.version(3).stores({ tramos_cardio: 'id, entreno_ejercicio_id, _pendiente' });
  }
}

export const db = new CargaDB();

/** Tablas que se sincronizan, en orden de dependencias (padres antes que hijos). */
export const TABLAS_SYNC = [
  { nombre: 'perfiles', conflicto: 'user_id' },
  { nombre: 'objetivos_musculo', conflicto: 'user_id,musculo_id' },
  { nombre: 'ejercicios', conflicto: 'id' },
  { nombre: 'ejercicio_musculos', conflicto: 'ejercicio_id,musculo_id' },
  { nombre: 'rutinas', conflicto: 'id' },
  { nombre: 'rutina_ejercicios', conflicto: 'id' },
  { nombre: 'planes', conflicto: 'id' },
  { nombre: 'entrenos', conflicto: 'id' },
  { nombre: 'entreno_ejercicios', conflicto: 'id' },
  { nombre: 'series', conflicto: 'id' },
  { nombre: 'tramos_cardio', conflicto: 'id' },
  { nombre: 'registros_corporales', conflicto: 'id' },
] as const;

export type NombreTabla = (typeof TABLAS_SYNC)[number]['nombre'];
