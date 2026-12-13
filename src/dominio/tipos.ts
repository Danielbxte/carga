/**
 * Tipos del dominio de Carga.
 * Son independientes de la base de datos y de las pantallas: describen
 * lo que la app sabe de un entreno y nada más.
 */

/** Fecha sin hora en formato ISO: "2026-12-02". */
export type FechaISO = string;

export type Rol = 'principal' | 'secundario';

export interface MusculoDeEjercicio {
  musculoId: number;
  rol: Rol;
  /** 1 para el principal; 0,25 por defecto para los secundarios. */
  factor: number;
  seccionId?: number | null;
}

export interface Ejercicio {
  id: string;
  nombre: string;
  /** La carga de la serie es tu peso del día más el lastre. */
  pesoCorporal: boolean;
  /** Si es false, solo suma al músculo principal. */
  contarIndirectas: boolean;
  repsMin: number;
  repsMax: number;
  musculos: MusculoDeEjercicio[];
  /** El ejercicio «Cardio»: se apunta en tramos, no en series. */
  esCardio?: boolean;
}

export interface Serie {
  /** Carga en kg, o lastre si el ejercicio es de peso corporal (negativo = asistido). */
  kg: number;
  reps: number;
  /** null solo en los dropsets. */
  rir: number | null;
  /** Tu peso ese día; solo en ejercicios de peso corporal. */
  pesoCorporalKg?: number | null;
  esDropset?: boolean;
}

export interface EjercicioHecho {
  ejercicioId: string;
  series: Serie[];
  /** Solo en el cardio: el tipo (id), el esfuerzo 1–10 y los tramos. */
  cardio?: { tipo: string | null; esfuerzo: number | null; tramos: import('./cardio.ts').Tramo[] };
}

export interface Entreno {
  id: string;
  fecha: FechaISO;
  tipo: 'completo' | 'parcial';
  /** Marca de tiempo en milisegundos. */
  inicio?: number | null;
  fin?: number | null;
  ejercicios: EjercicioHecho[];
}

export interface Volumen {
  series: number;
  reps: number;
  tonelaje: number;
}

/** Diccionario de ejercicios por id, para buscar rápido. */
export type Biblioteca = Map<string, Ejercicio>;
