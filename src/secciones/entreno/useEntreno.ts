import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { valorSerieValido, aUnidad, pesoEn, LB_POR_KG,
  diferencia, estaEstancado, sesionesDeEjercicio, ultimaVez,
  type Diferencia, type SugerenciaEjercicio, type UltimaVez,
} from '../../dominio/index.ts';
import { CATALOGO_CARDIO, cancelarAviso, programarAviso, useBiblioteca, useBorrador, useEjerciciosFilas, useEntrenos, usePerfil, usePesos, type Borrador, type BorradorCardio, type EjercicioFila } from '../../datos/index.ts';
import { cardioInicial, guardarBorrador, seriesIniciales, tramosValidos } from './acciones.ts';
export { cardioInicial, tramoVacio } from './acciones.ts';
import { pitar, prepararAudio } from './usePitido.ts';
import { vibrar, type ValoresSerie } from '../../ui/index.ts';

const idx = (b: Borrador) => Math.min(b.activo, Math.max(0, b.ejercicios.length - 1));
const formato = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 });
/** Qué campos de la serie se salen de los topes. */
const malosDe = (s: ValoresSerie & { drop?: boolean }, lb = false): Partial<Record<keyof ValoresSerie, boolean>> => ({
  kg: !valorSerieValido('kg', s.kg, lb ? 1 / LB_POR_KG : 1), reps: !valorSerieValido('reps', s.reps), rir: !s.drop && !valorSerieValido('rir', s.rir),
});
const num = (v: string) => { const n = parseFloat(v.replace(',', '.')); return Number.isFinite(n) ? n : null; };

export interface FilaVista {
  indice: number;
  etiqueta: 'SERIE' | 'DROP';
  numero: string;
  valores: ValoresSerie;
  pistas: Partial<ValoresSerie>;
  diferencias: { kg?: Diferencia; reps?: Diferencia; rir?: Diferencia };
  /** Campos con un valor fuera de los topes (no deja dar la serie por hecha). */
  malos: Partial<Record<keyof ValoresSerie, boolean>>;
  hecha: boolean;
}

export interface EjercicioVista {
  ficha: EjercicioFila | undefined;
  anterior: UltimaVez | null;
  sugerencia: SugerenciaEjercicio | null;
  estancado: boolean;
  usandoSugerencia: boolean;
  filas: FilaVista[];
  hecho: boolean;
  /** Solo en el cardio. */
  cardio: BorradorCardio | null;
}

/** Toda la lógica de la pantalla del entreno; la pantalla solo pinta lo que devuelve. */
export function useEntreno() {
  const guardado = useBorrador();
  // Copia en memoria para escribir sin esperas; se guarda en el móvil tras cada cambio (agrupando los seguidos).
  const [borrador, setBorrador] = useState<Borrador | null | undefined>(undefined);
  useEffect(() => {
    if (guardado === undefined) return;
    setBorrador((actual) => (actual && guardado && actual.id === guardado.id ? actual : guardado ?? null));
  }, [guardado]);
  const pendiente = useRef<Borrador | null>(null);
  useEffect(() => {
    if (!borrador) return;
    pendiente.current = borrador;
    const t = setTimeout(() => { pendiente.current = null; void guardarBorrador(borrador); }, 300);
    return () => clearTimeout(t);
  }, [borrador]);
  // Al salir de la pantalla se guarda lo último aunque no hayan pasado los 300 ms
  useEffect(() => () => { if (pendiente.current) void guardarBorrador(pendiente.current); }, []);
  const biblioteca = useBiblioteca();
  const entrenos = useEntrenos();
  const perfil = usePerfil();
  const fichas = useEjerciciosFilas();
  const pesos = usePesos();
  const [ahora, setAhora] = useState(Date.now());
  const pitado = useRef<number | null>(null);

  useEffect(() => {
    const t = setInterval(() => setAhora(Date.now()), 250);
    return () => clearInterval(t);
  }, []);

  const fichaPorId = useMemo(() => new Map<string, EjercicioFila>(fichas.map((f) => [f.id, f])), [fichas]);
  const pesoCorporal = pesos.length ? Number(pesos[pesos.length - 1].valor) : null;

  const cambiar = useCallback((f: (b: Borrador) => Borrador) => {
    setBorrador((b) => (b ? f(structuredClone(b)) : b));
  }, []);

  // Descanso
  const finDescanso = borrador?.fin_descanso ?? null;
  const restante = finDescanso ? Math.max(0, (finDescanso - ahora) / 1000) : perfil.descanso_seg;
  const descansoTerminado = finDescanso !== null && restante <= 0;
  useEffect(() => {
    if (descansoTerminado && pitado.current !== finDescanso) { pitado.current = finDescanso; pitar(); vibrar(); }
  }, [descansoTerminado, finDescanso]);
  // Aviso con el móvil bloqueado: se apunta en el servidor cuándo acaba el descanso (agrupando los ±15 s seguidos)
  const avisoProgramado = useRef(false);
  // El aviso nombra el ejercicio que toca, no el que estés mirando: el que tenga series a medias o, si no hay,
  // el primero sin ninguna serie hecha. Con todo hecho, pregunta si has terminado (marca __fin__).
  const nombreActivo = (() => {
    if (!borrador) return null;
    const hechoCardio = (e: Borrador['ejercicios'][number]) => !!e.cardio && tramosValidos(e.cardio).length > 0;
    const estado = borrador.ejercicios.map((e) => {
      if (e.cardio) return hechoCardio(e) ? 'hecho' : 'nada';
      const hechas = e.series.filter((s) => s.hecha).length;
      return hechas === 0 ? 'nada' : hechas < e.series.length ? 'medias' : 'hecho';
    });
    const i = estado.indexOf('medias') >= 0 ? estado.indexOf('medias') : estado.indexOf('nada');
    if (i < 0) return '__fin__';
    return fichaPorId.get(borrador.ejercicios[i].ejercicio_id)?.nombre ?? null;
  })();
  useEffect(() => {
    const t = setTimeout(() => {
      if (finDescanso && finDescanso > Date.now() + 3000) { avisoProgramado.current = true; void programarAviso(finDescanso, nombreActivo).catch(() => undefined); }
      else if (avisoProgramado.current && !finDescanso) { avisoProgramado.current = false; void cancelarAviso().catch(() => undefined); }
    }, 700);
    return () => clearTimeout(t);
  }, [finDescanso, nombreActivo]);

  const vista = useMemo((): EjercicioVista[] => {
    if (!borrador || !biblioteca || !entrenos) return [];
    const u = borrador.unidad ?? 'kg';
    const lb = u === 'lb';
    return borrador.ejercicios.map((e) => {
      const ficha = fichaPorId.get(e.ejercicio_id);
      if (ficha?.catalogo_id === CATALOGO_CARDIO) {
        const cardio = e.cardio ?? cardioInicial(entrenos);
        return { ficha, anterior: null, sugerencia: null, estancado: false, usandoSugerencia: false, filas: [], hecho: tramosValidos(cardio).length > 0, cardio };
      }
      const anterior = ultimaVez(entrenos, e.ejercicio_id);
      // La sugerencia de pesos se quitó: las pistas en gris son siempre lo de la última vez
      const sugerencia = null as SugerenciaEjercicio | null;
      const valores = sesionesDeEjercicio(entrenos, biblioteca, e.ejercicio_id)
        .map((x) => (perfil.estanc_metrica === 'carga' ? x.cargaMaxima : perfil.estanc_metrica === 'tonelaje' ? x.tonelaje : x.mejorRm))
        .filter((r): r is number => r !== null);
      const estancado = perfil.aviso_estancamiento && estaEstancado(valores, perfil.estanc_sesiones, Number(perfil.estanc_minimo));
      const usandoSugerencia = Boolean(borrador.usarSugerencia[e.ejercicio_id] && sugerencia);
      const previasNormales = anterior?.series.filter((s) => !s.esDropset) ?? [];
      let n = 0;
      const filas = e.series.map((s, indice): FilaVista => {
        if (s.drop) {
          return { indice, etiqueta: 'DROP', numero: '↓', valores: { kg: s.kg, reps: s.reps, rir: '' }, pistas: { kg: 'kg', reps: 'reps' }, diferencias: {}, malos: malosDe(s, lb), hecha: s.hecha };
        }
        const j = n++;
        const previa = previasNormales[j];
        const sug = usandoSugerencia ? sugerencia?.series[j] : undefined;
        const pistas: Partial<ValoresSerie> = sug
          ? { kg: sug.kg === null ? `↑${formato.format(sug.kgAnterior)}` : formato.format(sug.kg), reps: String(sug.reps), rir: String(sug.rir) }
          : previa ? { kg: pesoEn(previa.kg, u), reps: String(previa.reps), rir: previa.rir === null ? '' : String(previa.rir) } : {};
        const kg = num(s.kg), reps = num(s.reps), rir = num(s.rir);
        return {
          indice, etiqueta: 'SERIE', numero: String(j + 1).padStart(2, '0'),
          valores: { kg: s.kg, reps: s.reps, rir: s.rir }, pistas, hecha: s.hecha, malos: malosDe(s, lb),
          diferencias: {
            kg: kg === null ? undefined : diferencia('kg', kg, previa ? aUnidad(previa.kg, u) : undefined, lb ? 'LB' : 'KG'),
            reps: reps === null ? undefined : diferencia('reps', reps, previa?.reps),
            rir: rir === null ? undefined : diferencia('rir', rir, previa?.rir),
          },
        };
      });
      return { ficha, anterior, sugerencia, estancado, usandoSugerencia, filas, hecho: e.series.length > 0 && e.series.every((s) => s.hecha), cardio: null };
    });
  }, [borrador, biblioteca, entrenos, fichaPorId, perfil]);

  const activo = borrador ? Math.min(borrador.activo, Math.max(0, borrador.ejercicios.length - 1)) : 0;


  return {
    cargando: borrador === undefined || !biblioteca || !entrenos,
    /** Guarda ya el borrador (antes de terminar o salir). */
    guardarYa: async () => { pendiente.current = null; if (borrador) await guardarBorrador(borrador); },
    /** Para descartar: que no se vuelva a guardar al salir. */
    olvidar: () => { pendiente.current = null; },
    borrador,
    vista,
    activo,
    pesoCorporal,
    pantallaEncendida: perfil.pantalla_encendida,
    cronometro: borrador ? Math.floor((ahora - borrador.inicio) / 1000) : 0,
    descanso: { restante, terminado: descansoTerminado },

    irA: (i: number) => cambiar((b) => ({ ...b, activo: i })),
    escribir: (serie: number, campo: keyof ValoresSerie, valor: string) => {
      prepararAudio();
      cambiar((b) => {
        const e = b.ejercicios[idx(b)];
        const s = e.series[serie];
        s[campo] = valor;
        const llena = s.kg !== '' && s.reps !== '' && (s.drop || s.rir !== '') && !Object.values(malosDe(s, b.unidad === 'lb')).some(Boolean);
        const recienHecha = llena && !s.hecha && (campo === 'rir' || s.drop);
        s.hecha = llena;
        if (recienHecha) {
          vibrar();
          const segundos = fichaPorId.get(e.ejercicio_id)?.descanso_seg ?? perfil.descanso_seg;
          b.fin_descanso = Date.now() + segundos * 1000;
        }
        return b;
      });
    },
    añadirSerie: () => cambiar((b) => {
      const series = b.ejercicios[idx(b)].series;
      const ultima = [...series].reverse().find((s) => !s.drop);
      series.push({ kg: ultima?.kg ?? '', reps: '', rir: '', drop: false, hecha: false });
      return b;
    }),
    quitarSerie: (serie: number) => cambiar((b) => { b.ejercicios[idx(b)].series.splice(serie, 1); return b; }),
    /** Añade un dropset justo debajo de la serie (después de los dropsets que ya tuviera). */
    añadirDropDebajo: (serie: number) => cambiar((b) => {
      const series = b.ejercicios[idx(b)].series;
      let i = serie + 1;
      while (i < series.length && series[i].drop) i++;
      series.splice(i, 0, { kg: '', reps: '', rir: '', drop: true, hecha: false });
      return b;
    }),
    duplicarSerie: (serie: number) => cambiar((b) => {
      const s = b.ejercicios[idx(b)].series[serie];
      b.ejercicios[idx(b)].series.splice(serie + 1, 0, { ...s, hecha: false });
      return b;
    }),
    alternarSugerencia: () => cambiar((b) => {
      const id = b.ejercicios[idx(b)].ejercicio_id;
      b.usarSugerencia = { ...b.usarSugerencia, [id]: !b.usarSugerencia[id] };
      return b;
    }),
    /** Añade uno o varios ejercicios al final, en el orden elegido, y salta al primero de ellos. */
    añadirEjercicios: (ids: string[], cardioTipo?: string | null) => cambiar((b) => {
      if (!ids.length) return b;
      const primero = b.ejercicios.length;
      for (const id of ids) {
        const esCardio = fichaPorId.get(id)?.catalogo_id === CATALOGO_CARDIO;
        b.ejercicios.push(esCardio ? { ejercicio_id: id, series: [], cardio: cardioInicial(entrenos ?? [], cardioTipo) } : { ejercicio_id: id, series: seriesIniciales(entrenos ?? [], id) });
      }
      b.activo = primero;
      return b;
    }),
    /** Mueve un ejercicio a otra posición (con sus series); el que estabas viendo sigue siendo el activo. */
    moverEjercicio: (desde: number, hasta: number) => cambiar((b) => {
      const activo = b.ejercicios[idx(b)];
      const [e] = b.ejercicios.splice(desde, 1);
      b.ejercicios.splice(hasta, 0, e);
      b.activo = Math.max(0, b.ejercicios.indexOf(activo));
      return b;
    }),
    cambiarEjercicio: (ejercicioId: string, cardioTipo?: string | null) => cambiar((b) => {
      const e = b.ejercicios[idx(b)];
      e.ejercicio_id = ejercicioId;
      if (fichaPorId.get(ejercicioId)?.catalogo_id === CATALOGO_CARDIO) e.cardio = cardioInicial(entrenos ?? [], cardioTipo);
      else delete e.cardio;
      return b;
    }),
    quitarEjercicio: () => cambiar((b) => { b.ejercicios.splice(idx(b), 1); b.activo = Math.max(0, idx(b) - 1); return b; }),
    restarDescanso: () => cambiar((b) => ({ ...b, fin_descanso: b.fin_descanso ? Math.max(Date.now(), b.fin_descanso - 15000) : null })),
    sumarDescanso: () => cambiar((b) => ({ ...b, fin_descanso: Math.max(Date.now(), b.fin_descanso ?? Date.now()) + 15000 })),
    saltarDescanso: () => cambiar((b) => ({ ...b, fin_descanso: null })),

    /** Cardio del ejercicio activo (se crea al primer cambio). */
    cambiarCardio: (f: (c: BorradorCardio) => void) => cambiar((b) => {
      const e = b.ejercicios[idx(b)];
      const c = e.cardio ?? cardioInicial(entrenos ?? []);
      f(c);
      e.cardio = { ...c, tramos: [...c.tramos] };
      return b;
    }),
  };
}
