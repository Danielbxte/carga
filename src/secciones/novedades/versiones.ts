/**
 * Historial de versiones de Carga.
 * Cada lista de cambios sube la versión menor (1.1, 1.2…); los arreglos pequeños, el último número (1.1.1).
 * La primera de la lista es la actual.
 */
export type Icono = 'cardio' | 'compartir' | 'enlace' | 'campana' | 'balanza' | 'estrella' | 'grafica' | 'peso' | 'calendario' | 'lineas' | 'check';
export type Miniatura = 'cardio' | 'compartir' | 'resumen' | 'peso-corporal';

export interface Novedad {
  icono: Icono;
  titulo: string;
  texto: string;
  miniatura?: Miniatura;
}

export interface Version {
  version: string;
  /** «Diciembre 2026». */
  fecha: string;
  lema: string;
  nuevo: Novedad[];
  mejorado: Novedad[];
  arreglado: Novedad[];
}

export const VERSIONES: Version[] = [
  {
    version: '1.2.2',
    fecha: 'Diciembre 2026',
    lema: 'Arreglos y retoques en la pantalla del entreno.',
    nuevo: [],
    mejorado: [
      { icono: 'campana', titulo: 'Aviso de descanso más listo', texto: 'Nombra el ejercicio que te toca (el que tienes a medias o el siguiente sin empezar), y si ya lo has hecho todo pregunta si has terminado.' },
      { icono: 'lineas', titulo: 'Avisos más discretos', texto: '«Sin mejora» en rojo y «primera vez» en azul, en una línea bajo las reps y el RIR, sin recuadro.' },
      { icono: 'lineas', titulo: 'Contador de descanso centrado', texto: 'Queda en medio del hueco entre «descanso» y los botones.' },
      { icono: 'lineas', titulo: 'Sin barras de desplazamiento', texto: 'Ya no aparecen las barras grises al deslizar la tira de ejercicios ni las series.' },
    ],
    arreglado: [
      { icono: 'check', titulo: 'Deslizar para salir del entreno', texto: 'El gesto del iPhone para ir atrás o adelante ya no te lleva a Progreso u otra pestaña vieja: siempre vuelve a Inicio.' },
    ],
  },
  {
    version: '1.2.1',
    fecha: 'Diciembre 2026',
    lema: 'La pantalla del entreno deja fijos la cabecera y el pie.',
    nuevo: [],
    mejorado: [
      { icono: 'lineas', titulo: 'Cabecera y pie fijos al entrenar', texto: 'La barra con el reloj, el descanso y «anterior / siguiente» no se mueven; se desliza la tira de ejercicios con las series.' },
    ],
    arreglado: [],
  },
  {
    version: '1.2',
    fecha: 'Diciembre 2026',
    lema: 'Notificaciones que no se acumulan y una pantalla de entreno más clara.',
    nuevo: [],
    mejorado: [
      { icono: 'campana', titulo: 'Notificaciones sin acumularse', texto: 'Cada aviso de descanso sustituye al anterior, y al tocar uno o volver a la app se quitan todos.' },
      { icono: 'peso', titulo: 'Peso corporal en la cabecera', texto: 'En dominadas y fondos sale junto a «Lastre», sin ocupar una línea aparte.' },
      { icono: 'grafica', titulo: 'Aviso de progreso', texto: 'Ahora dice cuántas sesiones llevas sin mejora.' },
    ],
    arreglado: [],
  },
  {
    version: '1.1.1',
    fecha: 'Diciembre 2026',
    lema: 'Arreglos pequeños en la pantalla del entreno.',
    nuevo: [],
    mejorado: [],
    arreglado: [
      { icono: 'lineas', titulo: 'Sin hueco negro abajo', texto: 'La barra de anterior y siguiente queda pegada al borde, en el entreno y en las rutinas.' },
      { icono: 'check', titulo: 'Descanso más legible', texto: 'La palabra «descanso» se lee y queda centrada con el contador.' },
    ],
  },
  {
    version: '1.1',
    fecha: 'Diciembre 2026',
    lema: 'Llega el cardio, un resumen nuevo al terminar y puedes compartir tus entrenos.',
    nuevo: [
      { icono: 'cardio', titulo: 'Cardio', texto: 'Un solo ejercicio con tipos (cinta, elíptica, bici…) y tramos con velocidad e inclinación.', miniatura: 'cardio' },
      { icono: 'compartir', titulo: 'Comparte tu entreno como imagen', texto: 'Una imagen lista para historias, con tus músculos, ejercicios y mejoras.', miniatura: 'compartir' },
      { icono: 'enlace', titulo: 'Comparte rutinas', texto: 'Con un enlace y un código; tu amigo la copia en su app.' },
      { icono: 'campana', titulo: 'Aviso al acabar el descanso', texto: 'Aunque tengas el móvil bloqueado.' },
      { icono: 'balanza', titulo: 'Kilos o libras', texto: 'Elige la unidad en Ajustes.' },
      { icono: 'estrella', titulo: 'Novedades', texto: 'Esta hoja, y el historial de versiones en Más.' },
    ],
    mejorado: [
      { icono: 'grafica', titulo: 'Nuevo resumen al terminar', texto: 'Duración a la vista, qué has mejorado frente a la última sesión y todos tus ejercicios de un vistazo.', miniatura: 'resumen' },
      { icono: 'peso', titulo: 'Peso corporal a la vista', texto: 'En dominadas y fondos la casilla es el lastre y debajo ves tu peso.', miniatura: 'peso-corporal' },
      { icono: 'calendario', titulo: 'Toca un día de la semana', texto: 'Desde Inicio, te lleva a ese día en el calendario.' },
      { icono: 'lineas', titulo: 'Entreno más limpio', texto: 'Sin la fecha de la última vez; «primera vez» sigue saliendo.' },
    ],
    arreglado: [
      { icono: 'check', titulo: 'Sin cifras imposibles al escribir', texto: 'Peso hasta 4 cifras, repeticiones 3 y RIR 2.' },
    ],
  },
  {
    version: '1.0',
    fecha: 'Diciembre 2026',
    lema: 'Primera versión: entrenos, rutinas, progreso y calendario, con tus datos guardados en la nube.',
    nuevo: [
      { icono: 'lineas', titulo: 'Entrenos y rutinas', texto: 'Apunta series, dropsets y RIR; crea rutinas o usa las predefinidas.' },
      { icono: 'grafica', titulo: 'Progreso', texto: 'Series por músculo, 1RM estimado, peso corporal y medidas.' },
      { icono: 'calendario', titulo: 'Calendario', texto: 'Cada día entrenado, con su resumen.' },
      { icono: 'check', titulo: 'Sincronización', texto: 'Funciona sin conexión y se guarda en tu cuenta.' },
    ],
    mejorado: [],
    arreglado: [],
  },
];

export const VERSION_ACTUAL = VERSIONES[0].version;

/** Compara «1.1» con «1.0.3»: >0 si a es más nueva. */
export function compararVersiones(a: string, b: string): number {
  const x = a.split('.').map(Number), y = b.split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0);
    if (d) return d;
  }
  return 0;
}

const CLAVE = 'carga.novedades-vistas';

/** ¿Hay que enseñar la hoja de novedades? (una sola vez por versión, guardado en el móvil) */
export function hayNovedadesSinVer(): boolean {
  try {
    const vista = localStorage.getItem(CLAVE);
    // Los arreglos pequeños (1.1.1) no sacan la hoja: solo una versión nueva de verdad (1.2)
    const menor = (v: string) => v.split('.').slice(0, 2).join('.');
    return !vista || compararVersiones(menor(VERSION_ACTUAL), menor(vista)) > 0;
  } catch { return false; }
}

export function marcarNovedadesVistas(): void {
  try { localStorage.setItem(CLAVE, VERSION_ACTUAL); } catch { /* sin almacenamiento: se vuelve a enseñar */ }
}
