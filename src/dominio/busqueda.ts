/**
 * Búsqueda de ejercicios tolerante: en español o en inglés, por músculo o grupo,
 * y aunque escribas la palabra mal o parecida ("sentadila", "jalon", "lat pulldown").
 */

const VACIAS = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'en', 'con', 'al', 'a', 'y', 'desde', 'sobre', 'the', 'with', 'on', 'of', 'and']);

export const normalizar = (t: string) =>
  t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

export const palabras = (t: string) => normalizar(t).split(' ').filter((p) => p && !VACIAS.has(p));

/** Palabra española → equivalentes en inglés y sinónimos de gimnasio. */
const TERMINOS: Record<string, string> = {
  press: 'press push', banca: 'bench', inclinado: 'incline', declinado: 'decline', convergente: 'converging',
  mancuernas: 'dumbbell dumbbells db', mancuerna: 'dumbbell dumbbells db', barra: 'barbell bar bb', multipower: 'smith',
  maquina: 'machine', polea: 'cable pulley', cruces: 'crossover cable fly flyes', aperturas: 'fly flyes flies',
  contractora: 'pec deck fly butterfly', elevaciones: 'raise raises', elevacion: 'raise raises', frontales: 'front',
  laterales: 'lateral side', fondos: 'dips dip', paralelas: 'parallel bars', pullover: 'pullover pull over',
  dominadas: 'pull ups pullups pullup chin ups chinups', jalon: 'pulldown pull down lat', pecho: 'chest', agarre: 'grip',
  neutro: 'neutral', prono: 'pronated overhand', supino: 'supinated underhand reverse', remo: 'row rows rowing',
  cerrado: 'close narrow seated', abierto: 'wide', gironda: 'seated cable', t: 'tbar', encogimientos: 'shrugs shrug',
  hiperextensiones: 'hyperextension hyperextensions back extension', posteriores: 'rear reverse', pajaros: 'reverse fly rear delt',
  militar: 'military overhead shoulder ohp', curl: 'curl curls', bayesiano: 'bayesian', z: 'ez', martillo: 'hammer',
  predicador: 'preacher', recostado: 'lying incline', supinaciones: 'supination supinations', inverso: 'reverse',
  extensiones: 'extension extensions', extension: 'extension extensions', cuerda: 'rope', muñequera: 'cuff',
  munequera: 'cuff', cabeza: 'overhead', copa: 'overhead dumbbell', flexion: 'flexion curl', muneca: 'wrist',
  prensa: 'leg press', horizontal: 'horizontal seated', sentadilla: 'squat squats', bulgara: 'bulgarian split',
  frontal: 'front', hack: 'hack', sissy: 'sissy', buenos: 'good', dias: 'morning mornings', femoral: 'hamstring leg curl',
  pie: 'standing', sentado: 'seated', tumbado: 'lying prone', peso: 'weight', muerto: 'deadlift dead lift',
  piernas: 'legs leg', rigidas: 'stiff straight', rumano: 'romanian rdl', abduccion: 'abduction abductor',
  aduccion: 'adduction adductor', cadera: 'hip', patada: 'kickback kick', gluteo: 'glute glutes', talones: 'calf calves raise',
  puntas: 'toe tibialis', crunch: 'crunch crunches abs', diagonal: 'oblique twist', rotacion: 'rotation twist woodchop',
  protracciones: 'protraction', escapulares: 'scapular', pierna: 'leg legs', cuello: 'neck', lastre: 'weighted weight',
  hip: 'hip', thrust: 'thrust', pendulum: 'pendulum', squat: 'squat', keenan: 'keenan', flaps: 'flaps', kelso: 'kelso',
  shrugs: 'shrugs', face: 'face', pull: 'pull', jm: 'jm', katana: 'katana', dragon: 'dragon', flag: 'flag', pallof: 'pallof',
  // ejercicios añadidos en diciembre
  una: 'one single', mano: 'arm hand', apoyado: 'supported chest seal', asistidas: 'assisted', supinas: 'chin ups chinups underhand',
  rack: 'rack', arnold: 'arnold', frances: 'skull crusher skullcrusher skullcrushers french lying', flexiones: 'push ups pushups pushup press',
  banco: 'bench', zancadas: 'lunges lunge split', caminando: 'walking', goblet: 'goblet', sumo: 'sumo', nordico: 'nordic hamstring',
  step: 'step up stepup stepups', hexagonal: 'trap hex bar', belt: 'belt', puente: 'bridge', rueda: 'wheel rollout ab',
  suelo: 'floor', arana: 'spider',
  // músculos y grupos
  pectoral: 'chest pecs pec pecho', deltoides: 'delts delt shoulder hombro', anterior: 'front anterior',
  lateral: 'side lateral', posterior: 'rear posterior', dorsal: 'lats lat back espalda', ancho: 'wide',
  redondo: 'teres', mayor: 'major', trapecio: 'traps trap trapezius', romboides: 'rhomboids',
  erectores: 'erectors lower back lumbar', espinales: 'spinal', biceps: 'biceps bicep', braquial: 'brachialis',
  braquiorradial: 'brachioradialis forearm', triceps: 'triceps tricep', flexores: 'flexors', extensores: 'extensors',
  recto: 'rectus', abdominal: 'abs abdominals core', oblicuos: 'obliques oblique', serrato: 'serratus',
  cuadriceps: 'quads quadriceps leg', isquios: 'hamstrings hamstring hams', isquiotibiales: 'hamstrings',
  gluteos: 'glutes glute', gemelos: 'calves calf', soleo: 'soleus calf', aductores: 'adductors', abductores: 'abductors',
  tibial: 'tibialis', espalda: 'back', hombros: 'shoulders shoulder', brazos: 'arms arm', antebrazos: 'forearms forearm',
  core: 'core abs', cuerpo: 'body',
  // tipo de carga
  peso_corporal: 'bodyweight calisthenics',
};

export interface Indice { nombre: string[]; traduccion: string[]; extra: string[] }

/** Prepara las palabras por las que se puede encontrar un ejercicio. */
export function indexar(nombre: string, extras: string[]): Indice {
  const n = palabras(nombre);
  const traduccion = new Set<string>();
  for (const p of n) for (const t of palabras(TERMINOS[p] ?? '')) traduccion.add(t);
  const resto = new Set<string>();
  for (const e of extras) {
    for (const p of palabras(e)) {
      resto.add(p);
      for (const t of palabras(TERMINOS[p] ?? '')) resto.add(t);
    }
  }
  const tr = [...traduccion].filter((p) => !n.includes(p));
  return { nombre: n, traduccion: tr, extra: [...resto].filter((p) => !n.includes(p) && !traduccion.has(p)) };
}

/** Distancia de edición (Levenshtein) con corte temprano. */
function distancia(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let mejor = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      mejor = Math.min(mejor, cur[j]);
    }
    if (mejor > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

/** Lo bien que encaja una palabra buscada con una del ejercicio (0 = nada). */
function encaje(q: string, p: string): number {
  if (q === p) return 3;
  if (p.startsWith(q)) return q.length >= 2 ? 2.5 : 1.5;
  if (q.length >= 4 && p.includes(q)) return 2;
  if (q.length >= 4 && q.startsWith(p) && p.length >= 4) return 1.8;
  // Parecidas por errata: cuentan poco, para que «tríceps» saque primero los de tríceps y debajo los de bíceps
  const tolerancia = q.length >= 6 ? 2 : q.length >= 4 ? 1 : 0;
  if (tolerancia && distancia(q, p.slice(0, Math.max(q.length, Math.min(p.length, q.length + 1))), tolerancia) <= tolerancia) return 0.5;
  if (tolerancia && distancia(q, p, tolerancia) <= tolerancia) return 0.4;
  return 0;
}

/**
 * Puntuación de un ejercicio para lo buscado; 0 si no encaja.
 * Cada palabra buscada tiene que encajar con algo (con 3 o más palabras se perdona una).
 * Pesa más lo que encaja con el nombre, luego su traducción y por último músculos y grupo.
 */
export function puntuar(busqueda: string, indice: Indice, parcial = false): number {
  const qs = palabras(busqueda);
  if (qs.length === 0) return 1;
  let total = 0, fallos = 0;
  for (const q of qs) {
    let mejor = 0;
    for (const p of indice.nombre) mejor = Math.max(mejor, encaje(q, p));
    for (const p of indice.traduccion) mejor = Math.max(mejor, encaje(q, p) * 0.9);
    for (const p of indice.extra) mejor = Math.max(mejor, encaje(q, p) * 0.6);
    if (mejor === 0) fallos++;
    total += mejor;
  }
  // En modo parcial (cuando no sale nada) basta con que encaje una palabra
  if (parcial ? fallos === qs.length : fallos > (qs.length >= 3 ? 1 : 0)) return 0;
  return total / qs.length;
}
