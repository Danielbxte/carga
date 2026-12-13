/**
 * Forma de las filas, igual que en Supabase (snake_case), para que la
 * sincronización copie sin transformar. `_pendiente` solo existe en el móvil:
 * 1 = cambiado aquí y aún sin subir.
 */
export interface Sincronizable {
  user_id: string;
  actualizado: string;
  borrado?: string | null;
  _pendiente?: 0 | 1;
}

export interface Musculo { id: number; nombre: string; grupo: string; orden: number }
export interface Seccion { id: number; musculo_id: number; nombre: string; orden: number }

export interface Perfil extends Sincronizable {
  descanso_seg: number;
  rir_objetivo: number;
  sugerencias: boolean;
  aviso_estancamiento: boolean;
  pantalla_encendida: boolean;
  objetivo_series: number;
  musculos_radar: number[];
  /** Entrenamientos por semana que te propones (la racha pide este número − 2, mínimo 1). */
  objetivo_semanal: number;
  /** Rango de repeticiones con el que nacen los ejercicios nuevos. */
  sug_reps_min: number;
  sug_reps_max: number;
  /** Proponer subir carga cuando llega al tope la primera serie o todas. */
  sug_subir: 'primera' | 'todas';
  /** Series por debajo del mínimo para proponer bajar carga (0 = todas). */
  sug_bajar: number;
  /** Sesiones sin mejorar antes de avisar de estancamiento. */
  estanc_sesiones: number;
  estanc_metrica: 'rm' | 'carga' | 'tonelaje';
  /** Mejora mínima (%) para que cuente como mejora. */
  estanc_minimo: number;
  /** Músculos que no quieres ver (siguen contando series por dentro). */
  musculos_ocultos: number[];
  mostrar_predefinidas: boolean;
  /** Kilos o libras al enseñar y escribir pesos (se guarda siempre en kilos). */
  unidad: 'kg' | 'lb';
  /** Tipos de cardio propios. */
  cardio_tipos?: { id: string; nombre: string; campos: ('velocidad' | 'inclinacion' | 'nivel' | 'ritmo' | 'distancia' | 'plantas')[] }[] | null;
  /** Qué medidas del cuerpo usas (null = las de siempre). */
  medidas?: { activas: string[]; propias: { id: string; nombre: string }[]; dosLados: boolean } | null;
}

export interface ObjetivoMusculo extends Sincronizable { musculo_id: number; series: number }

export type TipoCarga = 'barra' | 'mancuernas' | 'maquina' | 'polea' | 'multipower' | 'peso_corporal';

export interface EjercicioFila extends Sincronizable {
  id: string;
  catalogo_id: number | null;
  nombre: string;
  siglas: string;
  grupo: string;
  tipo_carga: TipoCarga;
  unilateral: boolean;
  peso_corporal: boolean;
  contar_indirectas: boolean;
  reps_min: number;
  reps_max: number;
  descanso_seg: number | null;
  /** RIR objetivo propio; null = el general del perfil. */
  rir_objetivo?: number | null;
  nota: string | null;
}

export interface EjercicioMusculo extends Sincronizable {
  ejercicio_id: string;
  musculo_id: number;
  rol: 'principal' | 'secundario';
  factor: number;
  seccion_id: number | null;
}

export interface Rutina extends Sincronizable { id: string; codigo: string; nombre: string; orden: number }
/** series: cuántas series planificas; null = las mismas que la última vez. */
export interface RutinaEjercicio extends Sincronizable { id: string; rutina_id: string; ejercicio_id: string; orden: number; series?: number | null }

export interface EntrenoFila extends Sincronizable {
  id: string;
  rutina_id: string | null;
  nombre: string;
  fecha: string;
  inicio: string | null;
  fin: string | null;
  tipo: 'completo' | 'parcial';
  calidad: number | null;
  dificultad: number | null;
  /** Valoraciones del día, de 1 a 10 (opcionales). */
  sueno?: number | null;
  alimentacion?: number | null;
}

export interface EntrenoEjercicio extends Sincronizable { id: string; entreno_id: string; ejercicio_id: string; orden: number; cardio_tipo?: string | null; esfuerzo?: number | null }

/** Un tramo de cardio (duración y los datos del tipo). */
export interface TramoCardioFila extends Sincronizable {
  id: string;
  entreno_ejercicio_id: string;
  orden: number;
  duracion_seg: number;
  velocidad: number | null;
  inclinacion: number | null;
  nivel: number | null;
  ritmo: number | null;
  distancia_km: number | null;
  plantas: number | null;
}

export interface SerieFila extends Sincronizable {
  id: string;
  entreno_ejercicio_id: string;
  orden: number;
  kg: number;
  reps: number;
  rir: number | null;
  peso_corporal_kg: number | null;
  serie_padre_id: string | null;
}

export interface RegistroCorporal extends Sincronizable {
  id: string;
  fecha: string;
  tipo: string;
  valor: number;
  unidad: string;
}

/** Entreno en curso: vive solo en el móvil hasta que lo terminas. */
export interface Borrador {
  clave: 'actual';
  id: string;
  rutina_id: string | null;
  nombre: string;
  codigo: string;
  inicio: number;
  activo: number;
  usarSugerencia: Record<string, boolean>;
  fin_descanso: number | null;
  /** Unidad en la que se escriben los pesos de este entreno (si falta, kilos). */
  unidad?: 'kg' | 'lb';
  ejercicios: {
    ejercicio_id: string;
    series: { kg: string; reps: string; rir: string; drop: boolean; hecha: boolean }[];
    /** Solo en el cardio: tipo elegido, esfuerzo y tramos (lo escrito, en texto). */
    cardio?: BorradorCardio;
  }[];
}

/** Plan del calendario: la rutina (tuya o predefinida) que quieres hacer un día que aún no ha llegado. */
export interface Plan extends Sincronizable { id: string; fecha: string; rutina_id: string | null; predefinida: string | null }

export interface TramoBorrador { min: string; velocidad: string; inclinacion: string; nivel: string; ritmo: string; distancia: string; plantas: string }
export interface BorradorCardio { tipo: string | null; esfuerzo: number | null; tramos: TramoBorrador[] }
