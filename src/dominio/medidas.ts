/**
 * Medidas del cuerpo: cuáles hay, cómo se miden y cómo se guardan.
 * Se guardan en registros_corporales con su tipo (p. ej. «cintura», «brazo_izq») y su unidad (cm o %).
 */

export interface DefMedida {
  id: string;
  nombre: string;
  unidad: 'cm' | '%';
  /** Se puede medir a cada lado (izquierda y derecha). */
  lados?: boolean;
  /** Cómo medirla, en una o dos frases. */
  guia: string;
  /** Dónde va la cinta en la silueta: altura (0 arriba, 1 abajo) y zona. */
  zona?: { y: number; parte: 'tronco' | 'brazo' | 'antebrazo' | 'muslo' | 'gemelo' | 'cuello' };
}

export const MEDIDAS_BASE: DefMedida[] = [
  { id: 'cintura', nombre: 'Cintura', unidad: 'cm', guia: 'A la altura del ombligo, de pie y relajado, al terminar de soltar el aire. Sin meter tripa.', zona: { y: 0.43, parte: 'tronco' } },
  { id: 'cadera', nombre: 'Cadera', unidad: 'cm', guia: 'Por la parte más ancha de los glúteos, con los pies juntos.', zona: { y: 0.52, parte: 'tronco' } },
  { id: 'pecho', nombre: 'Pecho', unidad: 'cm', guia: 'A la altura de los pezones, brazos relajados a los lados, al final de una respiración normal.', zona: { y: 0.29, parte: 'tronco' } },
  { id: 'hombros', nombre: 'Hombros', unidad: 'cm', guia: 'Por la parte más ancha de los hombros, pasando por los deltoides, de pie y relajado.', zona: { y: 0.23, parte: 'tronco' } },
  { id: 'cuello', nombre: 'Cuello', unidad: 'cm', guia: 'Justo por debajo de la nuez, con la cabeza recta y mirando al frente.', zona: { y: 0.15, parte: 'cuello' } },
  { id: 'brazo', nombre: 'Brazo', unidad: 'cm', lados: true, guia: 'Por la parte más ancha del bíceps, con el brazo relajado y colgando.', zona: { y: 0.32, parte: 'brazo' } },
  { id: 'antebrazo', nombre: 'Antebrazo', unidad: 'cm', lados: true, guia: 'Por la parte más ancha, cerca del codo, con la mano abierta y el brazo relajado.', zona: { y: 0.44, parte: 'antebrazo' } },
  { id: 'muslo', nombre: 'Muslo', unidad: 'cm', lados: true, guia: 'Por la parte más ancha, justo debajo del glúteo, de pie con el peso repartido.', zona: { y: 0.62, parte: 'muslo' } },
  { id: 'gemelo', nombre: 'Gemelo', unidad: 'cm', lados: true, guia: 'Por la parte más ancha de la pantorrilla, de pie y relajado.', zona: { y: 0.8, parte: 'gemelo' } },
  { id: 'grasa', nombre: 'Grasa corporal', unidad: '%', guia: 'El porcentaje que te dé tu báscula o tu medición. Mídelo siempre igual: misma báscula, por la mañana y en ayunas.' },
];

export const CONSEJOS_MEDIR = [
  'Mídete por la mañana, en ayunas y antes de entrenar.',
  'Cinta pegada a la piel pero sin apretar ni hundirla.',
  'Músculo relajado, salvo que se diga lo contrario.',
  'Siempre en el mismo sitio y en las mismas condiciones: si no, la comparación no vale.',
];

/** Configuración de las medidas en el perfil. */
export interface ConfigMedidas {
  /** Ids de las medidas que usas, en orden. */
  activas: string[];
  /** Medidas tuyas (siempre en cm). */
  propias: { id: string; nombre: string }[];
  /** Medir brazo, antebrazo, muslo y gemelo a los dos lados. */
  dosLados: boolean;
}

export const CONFIG_MEDIDAS_INICIAL: ConfigMedidas = { activas: MEDIDAS_BASE.map((m) => m.id), propias: [], dosLados: false };

/** Un campo que se rellena al medirse: el tipo con el que se guarda y su nombre. */
export interface CampoMedida { tipo: string; nombre: string; unidad: 'cm' | '%'; def: DefMedida | null }

/** Campos a rellenar, en orden, según la configuración. */
export function camposDe(config: ConfigMedidas): CampoMedida[] {
  const campos: CampoMedida[] = [];
  for (const id of config.activas) {
    const def = MEDIDAS_BASE.find((m) => m.id === id);
    if (def) {
      if (def.lados && config.dosLados) {
        campos.push({ tipo: `${id}_izq`, nombre: `${def.nombre} izquierdo`, unidad: def.unidad, def });
        campos.push({ tipo: `${id}_der`, nombre: `${def.nombre} derecho`, unidad: def.unidad, def });
      } else campos.push({ tipo: id, nombre: def.nombre, unidad: def.unidad, def });
      continue;
    }
    const propia = config.propias.find((p) => p.id === id);
    if (propia) campos.push({ tipo: propia.id, nombre: propia.nombre, unidad: 'cm', def: null });
  }
  return campos;
}

/** Nombre legible de un tipo guardado (también de los que ya no están activos). */
export function nombreDeTipo(tipo: string, config: ConfigMedidas): string {
  const base = tipo.replace(/_(izq|der)$/, '');
  const lado = tipo.endsWith('_izq') ? ' izquierdo' : tipo.endsWith('_der') ? ' derecho' : '';
  const def = MEDIDAS_BASE.find((m) => m.id === base);
  if (def) return def.nombre + lado;
  return config.propias.find((p) => p.id === tipo)?.nombre ?? tipo;
}

export const idPropia = (nombre: string) =>
  'p_' + nombre.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 30);
